/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {
    type ChartFormatFn,
    type TimeSeriesChartConfig,
    TimeSeriesChartModel,
    type TimeSeriesChartPersistOptions,
    type TimeSeriesRebase
} from '@xh/hoist/cmp/chart';
import {
    type TimeSeriesChartSpec,
    validateTimeSeriesChartSpec
} from '@xh/hoist/cmp/chart/impl/TimeSeriesChartSpec';
import {XH} from '@xh/hoist/core';
import {Store} from '@xh/hoist/data';
import {runInAction} from '@xh/hoist/mobx';
import {MAX_KEPT_COLOR_SLOTS} from '@xh/hoist/cmp/chart/impl/ChartSeriesSupport';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {wait} from '@xh/hoist/promise';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

// TimeSeriesChartModel keeps its config and a user's state apart. These tests pin the rules that
// keep them apart, since apps persist the state, and series methods and setSpec() change the
// config: a config change must not wipe a user's state unless it changes what that state
// overlays.
describe('TimeSeriesChartModel', () => {
    beforeAll(() => initTestAppAsync());

    describe('store', () => {
        it('gives rows a generated id when a StoreConfig has no idSpec', () => {
            const model = create();
            model.store.loadData(ROWS);
            const ids = model.store.records.map(it => it.id);
            expect(ids).toHaveLength(ROWS.length);
            expect(new Set(ids).size).toBe(ROWS.length);
        });

        it('uses a Store instance as given', () => {
            const store = new Store({fields: ['date', 'nav', 'symbol']});
            onTestFinished(() => store.destroy());
            const model = create({store});
            expect(model.store).toBe(store);
        });

        it('rejects unknown config keys', () => {
            expect(() => create({zoomType: 'x'} as any)).toThrow(/zoomType/);
        });
    });

    describe('series', () => {
        it('counts the values and series of each split, and follows a change to splitLimit', () => {
            const model = create();
            model.store.loadData(ROWS);
            expect(model.splitCounts).toEqual({peers: {valueCount: 2, seriesCount: 2}});

            model.setSpec(definition({series: [SERIES[0], {...SERIES[1], splitLimit: 1}]}));
            expect(model.resolvedSeries.map(it => it.id)).toEqual(['fund', 'peers|SPX']);
            expect(model.splitCounts).toEqual({peers: {valueCount: 2, seriesCount: 1}});
        });

        it('shows and hides a linked series with the series it follows, split value by value', () => {
            const model = create({
                    series: [
                        {id: 'px', field: 'nav', splitBy: 'symbol'},
                        {id: 'vol', field: 'nav', splitBy: 'symbol', linkedTo: 'px'}
                    ]
                }),
                warn = vi.spyOn(model, 'logWarn'),
                hidden = () =>
                    Object.fromEntries(model.resolvedSeries.map(it => [it.id, it.hidden]));
            model.store.loadData(ROWS);

            model.hideSeries('px|SPX');
            model.hideSeries('vol|NDX');

            expect(hidden()).toEqual({
                'px|SPX': true,
                'px|NDX': false,
                'vol|SPX': true,
                'vol|NDX': false
            });
            expect(model.resolvedSeries.find(it => it.id === 'vol|SPX').linkedTo).toBe('px|SPX');
            expect(warn).toHaveBeenCalledTimes(1);
            const legendFlags = model.chartModel.series.map(it => it.showInLegend);
            expect(legendFlags).toEqual([undefined, undefined, false, false]);
        });

        it('generates one series per split value, with <id>|<value> ids', () => {
            const model = create();
            model.store.loadData(ROWS);
            expect(model.resolvedSeries.map(it => [it.id, it.name, it.splitValue])).toEqual([
                ['fund', 'Fund NAV', null],
                ['peers|SPX', 'SPX', 'SPX'],
                ['peers|NDX', 'NDX', 'NDX']
            ]);
        });

        it('keeps the color of a split value across data loads', () => {
            const model = create(),
                colorOf = (id: string) => model.resolvedSeries.find(it => it.id === id)?.color;
            model.store.loadData(ROWS);
            const ndx = colorOf('peers|NDX');
            // NDX now comes first, so only a kept slot gives it its old color.
            model.store.loadData([
                {date: '2026-01-05', fund: 1, symbol: 'NDX', nav: 1},
                {date: '2026-01-05', fund: 1, symbol: 'RUT', nav: 1}
            ]);
            expect(colorOf('peers|NDX')).toBe(ndx);
            expect(colorOf('peers|RUT')).not.toBe(ndx);
        });

        it('keeps the color of a split value when its store was loaded before the model', () => {
            const store = new Store({
                fields: [{name: 'date', type: 'localDate'}, 'fund', 'nav', 'symbol'],
                data: ROWS,
                idSpec: () => XH.genId()
            });
            onTestFinished(() => store.destroy());
            const model = create({store}),
                colorOf = (id: string) => model.resolvedSeries.find(it => it.id === id)?.color;
            const ndx = colorOf('peers|NDX');
            store.loadData([
                {date: '2026-01-05', fund: 1, symbol: 'NDX', nav: 1},
                {date: '2026-01-05', fund: 1, symbol: 'RUT', nav: 1}
            ]);
            expect(colorOf('peers|NDX')).toBe(ndx);
        });

        it('bounds the colors it keeps for split values that have left the data', () => {
            const model = create();
            for (let i = 0; i < 30; i++) {
                model.store.loadData(
                    ['A', 'B', 'C', 'D', 'E'].map(it => ({
                        date: '2026-01-05',
                        symbol: `${it}${i}`,
                        nav: 1
                    }))
                );
            }
            // The kept colors are internal: 150 values have come and gone, and a model must not
            // keep a color for each one. The live series keep theirs.
            const kept = (model as any).keptColorSlots as Map<string, number>,
                live = model.resolvedSeries.length;
            expect(kept.size).toBe(MAX_KEPT_COLOR_SLOTS + live);
        });

        it('layers series defaults under app defaults, as GridModel does colDefaults', () => {
            const appDefaults = TimeSeriesChartModel.defaults.seriesDefaults;
            TimeSeriesChartModel.defaults.seriesDefaults = {
                lineWidth: 1,
                highchartsConfig: {marker: {radius: 2}}
            };
            onTestFinished(() => {
                TimeSeriesChartModel.defaults.seriesDefaults = appDefaults;
            });
            const model = create({
                seriesDefaults: {type: 'area', highchartsConfig: {stacking: 'normal'}},
                series: [{id: 'fund', field: 'fund', highchartsConfig: {marker: {enabled: true}}}]
            });
            expect(model.resolvedSeries[0].spec).toEqual({
                id: 'fund',
                field: 'fund',
                type: 'area',
                lineWidth: 1,
                highchartsConfig: {stacking: 'normal', marker: {enabled: true, radius: 2}}
            });
            expect(model.series[0]).toEqual({
                id: 'fund',
                field: 'fund',
                highchartsConfig: {marker: {enabled: true}}
            });
        });

        it('gives a split value the same color in every template split by its field', () => {
            const model = create({
                series: [
                    {id: 'peers', field: 'nav', splitBy: 'symbol'},
                    {id: 'vol', field: 'fund', splitBy: 'symbol'}
                ]
            });
            model.store.loadData(ROWS);
            const colors = Object.fromEntries(model.resolvedSeries.map(it => [it.id, it.color]));
            expect(colors['vol|SPX']).toBe(colors['peers|SPX']);
            expect(colors['vol|NDX']).toBe(colors['peers|NDX']);
            expect(colors['peers|NDX']).not.toBe(colors['peers|SPX']);
        });

        it('draws a split value in its splitColors color, and others from the palette', () => {
            const model = create({
                series: [
                    {id: 'fund', field: 'fund'},
                    {id: 'peers', field: 'nav', splitBy: 'symbol', splitColors: {SPX: 'positive'}}
                ]
            });
            model.store.loadData(ROWS);
            const colors = Object.fromEntries(model.chartModel.series.map(it => [it.id, it.color]));
            expect(colors).toEqual({
                fund: 'var(--xh-chart-color-1)',
                'peers|SPX': 'var(--xh-pos-val-color)',
                'peers|NDX': 'var(--xh-chart-color-2)'
            });
        });
    });

    describe('data', () => {
        const points = (model: TimeSeriesChartModel, id: string) =>
            model.chartModel.series.find(it => it.id === id)?.data;

        it('reads rows sorted by time, leaving out rows with no value or no time', () => {
            const model = create({series: [{id: 'fund', field: 'fund'}]});
            model.store.loadData([
                {date: '2026-01-03', fund: 3},
                {date: '2026-01-01', fund: 1},
                {date: '2026-01-02', fund: null},
                {date: '2026-01-04', fund: NaN},
                {date: null, fund: 5}
            ]);
            expect(points(model, 'fund')).toEqual([
                [new Date(2026, 0, 1).getTime(), 1],
                [new Date(2026, 0, 3).getTime(), 3]
            ]);
        });

        it('skips values at or below zero on a log axis, with a warning', () => {
            const warn = vi.spyOn(TimeSeriesChartModel.prototype, 'logWarn'),
                model = create({
                    axes: [{id: 'fund', type: 'logarithmic'}, {id: 'nav'}],
                    series: [
                        {id: 'fund', field: 'fund', axis: 'fund'},
                        {id: 'nav', field: 'nav', axis: 'nav'}
                    ]
                });
            onTestFinished(() => warn.mockRestore());
            model.store.loadData([
                {date: '2026-01-01', fund: 10, nav: -1},
                {date: '2026-01-02', fund: 0, nav: 0},
                {date: '2026-01-03', fund: -5, nav: 2}
            ]);
            const day = (d: number) => new Date(2026, 0, d).getTime();
            expect(points(model, 'fund')).toEqual([[day(1), 10]]);
            expect(points(model, 'nav')).toEqual([
                [day(1), -1],
                [day(2), 0],
                [day(3), 2]
            ]);
            expect(warn).toHaveBeenCalledOnce();
            expect(warn).toHaveBeenCalledWith(
                expect.stringMatching(/'fund' has 2 point\(s\) at or below zero/)
            );
        });

        it('warns once per series when rows share a time', () => {
            const model = create({series: [{id: 'fund', field: 'fund'}]}),
                warn = vi.spyOn(model, 'logWarn');
            model.store.loadData(ROWS);
            model.store.loadData([...ROWS]);
            expect(warn.mock.calls.filter(it => /same time/.test(String(it[0])))).toHaveLength(1);
        });

        it('detects intraday data from the times in the store', () => {
            const model = create({
                store: {
                    fields: [
                        {name: 'date', type: 'date'},
                        {name: 'fund', type: 'number'}
                    ]
                },
                series: [{id: 'fund', field: 'fund'}]
            });
            model.store.loadData([
                {date: new Date(2026, 0, 2), fund: 1},
                {date: new Date(2026, 0, 2, 10, 30), fund: 2}
            ]);
            model.setRange(null);
            const {afterSetExtremes} = model.chartModel.highchartsConfig.xAxis[0].events;
            afterSetExtremes({
                min: new Date(2026, 0, 2, 9).getTime(),
                max: new Date(2026, 0, 2, 10).getTime(),
                trigger: 'zoom'
            });
            expect(model.range).toMatchObject({kind: 'window'});
        });
    });

    describe('definition', () => {
        // Framework code may store a definition as JSON and load it back with setSpec().
        it('takes a definition as JSON through setSpec, keeping the user state', () => {
            const spec: TimeSeriesChartSpec = {
                timeField: 'date',
                title: 'Perf & risk',
                panes: [
                    {id: 'main', size: 3},
                    {id: 'vol', title: 'Volume'}
                ],
                axes: [{id: 'px', format: {name: 'percent', precision: 1}, side: 'left'}],
                series: [
                    {id: 'fund', field: 'fund', axis: 'px', lineWidth: 2},
                    {id: 'peers', field: 'nav', splitBy: 'symbol', linkedTo: 'fund', hidden: true}
                ],
                range: 'ytd',
                rangePresets: ['mtd', {kind: 'relative', count: 3, unit: 'years'}],
                rebase: 'percent',
                rebaseFrom: '2026-01-01',
                timeMarkers: [{date: '2026-01-02', label: 'Launch'}],
                valueLines: [{axis: 'px', value: 0, color: 'negative'}],
                highchartsConfig: {chart: {spacingTop: 4}}
            };
            const model = create();
            model.setSpec(spec);
            model.store.loadData(ROWS);
            model.hideSeries('fund');
            model.setRange('mtd');

            const json = JSON.parse(JSON.stringify(spec));
            expect(json).toEqual(spec);
            expect(validateTimeSeriesChartSpec(json)).toEqual([]);
            model.setSpec(json);

            expect(model.panes).toEqual(spec.panes);
            expect(model.axes).toEqual(spec.axes);
            expect(model.series).toEqual(spec.series);
            expect(model.highchartsConfig).toEqual(spec.highchartsConfig);
            expect(model.seriesState).toEqual([{id: 'fund', hidden: true}]);
            expect(model.range).toBe('mtd');
            expect(model.rebase).toBe('percent');
        });

        it('adds, updates and removes series', () => {
            const model = create();
            model.addSeries({id: 'spread', field: 'nav', pane: 'main'}, 0);
            model.updateSeries('spread', {dashStyle: 'dot', pane: null});
            expect(model.series[0]).toEqual({id: 'spread', field: 'nav', dashStyle: 'dot'});
            model.removeSeries('spread');
            expect(model.series).toEqual(SERIES);
            expect(() => model.addSeries({id: 'fund', field: 'fund'})).toThrow(/fund/);
        });

        it('changes nothing when it updates a series id that it does not have', () => {
            const model = create();
            model.updateSeries('missing', {dashStyle: 'dot'});
            expect(model.series).toEqual(SERIES);
        });

        it('merges series updates key by key, and replaces arrays whole', () => {
            const model = create({
                series: [
                    {
                        id: 'fund',
                        field: 'fund',
                        highchartsConfig: {marker: {enabled: false, radius: 2}, zones: [{value: 0}]}
                    }
                ]
            });
            model.updateSeries('fund', {
                highchartsConfig: {marker: {radius: 4}, zones: [{value: 5}, {value: 10}]}
            });
            expect(model.series[0].highchartsConfig).toEqual({
                marker: {enabled: false, radius: 4},
                zones: [{value: 5}, {value: 10}]
            });
        });

        it('takes back the definition it gives, keeping the user state', () => {
            const spec = definition({title: 'Perf', rebase: 'percent', range: 'ytd'}),
                model = create();
            model.setSpec(spec);
            model.store.loadData(ROWS);
            model.hideSeries('fund');
            model.setRange('mtd');
            model.setRebase(null);

            expect(model.getSpec()).toEqual(spec);
            model.setSpec(model.getSpec());
            expect(model.getSpec()).toEqual(spec);
            expect(model.seriesState).toEqual([{id: 'fund', hidden: true}]);
            expect(model.range).toBe('mtd');
            expect(model.rebase).toBeNull();
        });

        it('logs config problems and still builds', () => {
            const warn = vi.spyOn(TimeSeriesChartModel.prototype, 'logWarn'),
                model = create({series: [{id: 'a', field: 'missing'}]});
            onTestFinished(() => warn.mockRestore());
            expect(model.resolvedSeries).toHaveLength(1);
            expect(warn).toHaveBeenCalledWith('Problems in chart config:', [
                "series[0].field: unknown field 'missing'"
            ]);
        });
    });

    describe('definition and state', () => {
        it('keeps series state when a definition write leaves hidden unchanged', () => {
            const model = create();
            model.store.loadData(ROWS);
            model.hideSeries('fund');
            model.hideSeries('peers|SPX');

            model.setSeries([...SERIES].reverse());
            model.updateSeries('peers', {dashStyle: 'dot'});
            model.setSpec({timeField: 'date', series: model.series, title: 'New'});

            expect(model.seriesState).toEqual([
                {id: 'fund', hidden: true},
                {id: 'peers|SPX', hidden: true}
            ]);
        });

        it('clears series state where the definition changed hidden, for split series too', () => {
            const model = create();
            model.store.loadData(ROWS);
            model.hideSeries('fund');
            model.hideSeries('peers|SPX');

            model.updateSeries('peers', {hidden: true});
            expect(model.seriesState).toEqual([{id: 'fund', hidden: true}]);
            expect(model.resolvedSeries.find(it => it.id === 'peers|NDX').hidden).toBe(true);

            model.removeSeries('fund');
            expect(model.seriesState).toEqual([]);
        });

        it('keeps rebase, range and navigator state unless the definition value changes', () => {
            const model = create({rebase: 'percent', range: 'ytd'});
            model.setRebase('index100');
            model.setRange('mtd');
            model.setShowNavigator(true);

            model.setSpec(definition({title: 'Same values', rebase: 'percent', range: 'ytd'}));
            expect([model.rebase, model.range, model.showNavigator]).toEqual([
                'index100',
                'mtd',
                true
            ]);

            const oneYear = {kind: 'relative', count: 1, unit: 'years'} as const;
            model.setSpec(definition({range: oneYear}));
            expect([model.rebase, model.range, model.showNavigator]).toEqual([null, oneYear, true]);

            model.setSpec(definition({range: oneYear, showNavigator: false}));
            expect(model.showNavigator).toBe(false);

            // The new definition values are the ones restoreDefaults() returns to.
            model.setRange('mtd');
            model.restoreDefaults();
            expect(model.range).toEqual(oneYear);
        });

        it('drops a state entry that matches the definition', () => {
            const model = create();
            model.hideSeries('fund');
            model.showSeries('fund');
            expect(model.seriesState).toEqual([]);
        });

        it('keeps state for split series not yet loaded, up to twice the splitLimit', () => {
            const model = create({
                series: [{id: 'peers', field: 'nav', splitBy: 'symbol', splitLimit: 2}]
            });
            model.setSeriesState(
                ['A', 'B', 'C', 'D', 'E'].map(v => ({id: `peers|${v}`, hidden: true}))
            );
            expect(model.seriesState.map(it => it.id)).toEqual([
                'peers|B',
                'peers|C',
                'peers|D',
                'peers|E'
            ]);
        });

        it('ignores an invalid series state, with a warning', () => {
            const model = create(),
                warn = vi.spyOn(model, 'logWarn');
            model.hideSeries('fund');
            model.setSeriesState({id: 'fund'} as any);
            model.setSeriesState([{id: 'fund', hidden: 'yes'}] as any);
            expect(model.seriesState).toEqual([{id: 'fund', hidden: true}]);
            expect(warn).toHaveBeenCalledTimes(2);
        });

        it('restores defaults by clearing state', () => {
            const model = create({rebase: 'percent', range: 'ytd'});
            model.hideSeries('fund');
            model.setRebase(null);
            model.setRange('all');
            model.restoreDefaults();
            expect([model.seriesState, model.rebase, model.range]).toEqual([[], 'percent', 'ytd']);
        });

        it('resolves the visible range against the last date in the data', () => {
            const model = create({range: {kind: 'relative', count: 1, unit: 'days'}});
            model.store.loadData(ROWS);
            expect(model.visibleRange).toEqual({
                min: new Date(2026, 0, 2).getTime(),
                max: new Date(2026, 0, 2).getTime()
            });
        });
    });

    describe('live chart', () => {
        it('applies state in place, without new chart options', async () => {
            const model = create(),
                chart = fakeChart(['fund']);
            model.store.loadData(ROWS);
            runInAction(() => (model.chartModel.highchart = chart));
            await wait(0);
            const config = model.chartModel.highchartsConfig;

            model.hideSeries('fund');
            model.setRebase('percent');
            model.setShowNavigator(true);
            await wait(0);

            const fund = chart.series[0];
            expect(fund.setVisible).toHaveBeenCalledWith(false, false);
            expect(fund.update).toHaveBeenCalledWith(
                expect.objectContaining({compare: 'percent', compareBase: 0}),
                false
            );
            expect(chart.update).toHaveBeenCalledWith({navigator: {enabled: true}}, false);
            expect(model.chartModel.highchartsConfig).toBe(config);
        });

        it('switches a log axis to linear while a percent rebase is on, in place', async () => {
            const model = create({
                    axes: [{id: 'main', type: 'logarithmic', min: 0}],
                    series: [{id: 'fund', field: 'fund'}]
                }),
                chart = fakeChart(['fund']),
                axis = fakeAxis('main', 'logarithmic');
            chart.yAxis = [axis];
            model.store.loadData(ROWS);
            runInAction(() => (model.chartModel.highchart = chart));
            await wait(0);
            const config = model.chartModel.highchartsConfig;
            expect(config.yAxis[0]).toMatchObject({type: 'logarithmic', min: null});
            expect(axis.update).not.toHaveBeenCalled();

            const toggle = async (rebase: TimeSeriesRebase) => {
                chart.redraw.mockClear();
                model.setRebase(rebase);
                await wait(0);
                expect(chart.redraw).toHaveBeenCalledOnce();
            };
            await toggle('index100');
            expect(axis.update).not.toHaveBeenCalled();

            // A linear axis takes its min. A log axis cannot draw a min of 0, so it gets none.
            await toggle('percent');
            expect(axis.update).toHaveBeenLastCalledWith(
                {type: 'linear', min: 0, max: null},
                false
            );
            await toggle(null);
            expect(axis.update).toHaveBeenLastCalledWith(
                {type: 'logarithmic', min: null, max: null},
                false
            );
            expect(axis.update).toHaveBeenCalledTimes(2);
            expect(model.chartModel.highchartsConfig).toBe(config);
        });

        it('switches the log axis of a new chart built before a percent rebase', async () => {
            const model = create({
                    axes: [{id: 'main', type: 'logarithmic'}],
                    series: [{id: 'fund', field: 'fund'}]
                }),
                chart = fakeChart(['fund']),
                axis = fakeAxis('main', 'logarithmic');
            chart.yAxis = [axis];
            model.store.loadData(ROWS);
            expect(model.chartModel.highchartsConfig.yAxis[0].type).toBe('logarithmic');

            model.setRebase('percent');
            runInAction(() => (model.chartModel.highchart = chart));
            await wait(0);
            expect(axis.update).toHaveBeenCalledExactlyOnceWith(
                {type: 'linear', min: null, max: null},
                false
            );
        });

        it('applies the range to a new chart with the state, in one redraw', async () => {
            const model = create({range: 'ytd'}),
                chart = fakeChart(['fund']);
            chart.xAxis[0].extremes = {
                min: new Date(2025, 0, 1).getTime(),
                max: new Date(2026, 0, 2).getTime(),
                dataMin: new Date(2025, 0, 1).getTime(),
                dataMax: new Date(2026, 0, 2).getTime()
            };
            model.store.loadData([{date: '2025-01-01', fund: 1}, ...ROWS]);
            model.hideSeries('fund');
            runInAction(() => (model.chartModel.highchart = chart));
            await wait(0);

            expect(chart.xAxis[0].setExtremes).toHaveBeenCalledWith(
                new Date(2026, 0, 1).getTime(),
                new Date(2026, 0, 2).getTime(),
                false,
                false,
                {trigger: 'xhChartModel'}
            );
            expect(chart.redraw).toHaveBeenCalledTimes(1);
            expect(model.range).toBe('ytd');
        });

        // A theme switch or a remount rebuilds the chart from the options of its last build.
        it('applies current state to a new chart in the task that builds it', () => {
            const model = create(),
                chart = fakeChart(['fund']);
            model.store.loadData(ROWS);
            model.hideSeries('fund');
            model.setShowNavigator(true);

            runInAction(() => (model.chartModel.highchart = chart));

            expect(chart.series[0].setVisible).toHaveBeenCalledWith(false, false);
            expect(chart.update).toHaveBeenCalledWith({navigator: {enabled: true}}, false);
            expect(chart.redraw).toHaveBeenCalledTimes(1);
        });

        it('builds the chart at its range and current state, then holds the range itself', async () => {
            const model = create({range: 'ytd', rebase: 'percent'}),
                ytdMin = new Date(2026, 0, 1).getTime(),
                ytdMax = new Date(2026, 0, 2).getTime();
            model.store.loadData([{date: '2025-01-01', fund: 1}, ...ROWS]);
            model.hideSeries('fund');
            model.setSpec(definition({title: 'Rebuilt', range: 'ytd', rebase: 'percent'}));

            const {chartModel} = model;
            expect(chartModel.highchartsConfig.xAxis[0]).toMatchObject({min: ytdMin, max: ytdMax});
            expect(chartModel.series.find(it => it.id === 'fund')).toMatchObject({
                visible: false,
                compare: 'percent'
            });

            const chart = fakeChart(['fund']),
                axis = chart.xAxis[0];
            axis.userOptions = {min: ytdMin, max: ytdMax};
            axis.extremes = {min: ytdMin, max: ytdMax, dataMin: 0, dataMax: ytdMax};
            runInAction(() => (chartModel.highchart = chart));
            await wait(0);

            expect(axis.update).toHaveBeenCalledWith({min: null, max: null}, false);
            expect(axis.userOptions).toEqual({min: null, max: null});
            expect(axis.setExtremes).toHaveBeenCalledWith(ytdMin, ytdMax, false, false, {
                trigger: 'xhChartModel'
            });
        });

        it('lists range presets as buttons, selecting the one that matches the range', () => {
            const model = create({rangePresets: ['mtd', 'ytd', 'all'], range: 'ytd'}),
                selected = () =>
                    model.rangePresetButtons.filter(it => it.selected).map(it => it.label);
            model.store.loadData(ROWS);
            expect(model.rangePresetButtons.map(it => it.label)).toEqual(['MTD', 'YTD', 'All']);
            expect(selected()).toEqual(['YTD']);
            model.setRange(model.rangePresetButtons[0].preset);
            expect(selected()).toEqual(['MTD']);
            model.setRange({kind: 'custom', start: '2026-01-01', end: '2026-01-01'});
            expect(selected()).toEqual([]);
            model.setRange(null);
            expect(selected()).toEqual(['All']);
        });

        it('passes the record and its raw value to onPointClick, even when rebased', () => {
            const onPointClick = vi.fn(),
                model = create({onPointClick, rebase: 'percent', rebaseFrom: '2026-01-01'});
            model.store.loadData(ROWS);
            const {click} = model.chartModel.highchartsConfig.plotOptions.series.point.events;
            click.call({series: {options: {id: 'peers|NDX'}}, index: 1, x: 5, y: -1.43});
            expect(onPointClick).toHaveBeenCalledWith({
                seriesId: 'peers|NDX',
                splitValue: 'NDX',
                record: model.store.records[3],
                value: 69,
                time: 5
            });
        });

        it('finds the record of a point after a row skipped on a log axis', () => {
            const onPointClick = vi.fn(),
                model = create({
                    onPointClick,
                    axes: [{id: 'main', type: 'logarithmic'}],
                    series: [{id: 'fund', field: 'fund'}]
                });
            model.store.loadData([
                {date: '2026-01-01', fund: 0},
                {date: '2026-01-02', fund: 2},
                {date: '2026-01-03', fund: 3}
            ]);
            const {click} = model.chartModel.highchartsConfig.plotOptions.series.point.events;
            click.call({series: {options: {id: 'fund'}}, index: 0, x: 0, y: 2});
            expect(onPointClick.mock.lastCall[0].record.data.fund).toBe(2);
        });

        // Highcharts matches the points of new data to live points by time, and keeps each at its
        // old index. A load that keeps time order - a rolling window - leaves indexes in step.
        it('finds the record of a point by time order after a rolling window load', () => {
            const onPointClick = vi.fn(),
                model = create({onPointClick, series: [SERIES[0]]}),
                {click} = model.chartModel.highchartsConfig.plotOptions.series.point.events,
                clicked = (index: number) => {
                    click.call({series: {options: {id: 'fund'}}, index, x: 0, y: 0});
                    return onPointClick.mock.lastCall[0].record.data.fund;
                };
            model.store.loadData([
                {date: '2026-01-01', fund: 1},
                {date: '2026-01-02', fund: 2},
                {date: '2026-01-03', fund: 3}
            ]);
            // Drop the oldest day and add a newer one, with the new row first in the store.
            model.store.loadData([
                {date: '2026-01-04', fund: 4},
                {date: '2026-01-02', fund: 2},
                {date: '2026-01-03', fund: 3}
            ]);
            expect([0, 1, 2].map(clicked)).toEqual([2, 3, 4]);
        });

        it('passes the record behind a point to a tooltip format', () => {
            const format = vi.fn<ChartFormatFn>(v => String(v)),
                model = create({series: [SERIES[0], {...SERIES[1], format}]});
            model.store.loadData(ROWS);
            const {formatter} = model.chartModel.highchartsConfig.tooltip;
            formatter.call({
                x: 5,
                points: [{y: 69, index: 1, series: {name: 'NDX', options: {id: 'peers|NDX'}}}]
            });
            expect(format).toHaveBeenCalledWith(69, {
                target: 'tooltip',
                dimension: 'y',
                seriesId: 'peers|NDX',
                axisId: undefined,
                record: model.store.records[3]
            });
        });

        it('rejects invalid state values with a warning, leaving the state as it was', () => {
            const model = create({rebase: 'percent', range: 'ytd'}),
                warn = vi.spyOn(model, 'logWarn');
            model.setRebase('bogus' as any);
            model.setRange('notAPreset');
            model.setShowNavigator('yes' as any);
            expect([model.rebase, model.range, model.showNavigator]).toEqual([
                'percent',
                'ytd',
                false
            ]);
            expect(warn).toHaveBeenCalledTimes(3);
        });

        it('writes state through its setters when an input binds to it', () => {
            const model = create();
            model.setBindable('rebase', 'index100');
            model.setBindable('showNavigator', true);
            expect([model.rebase, model.showNavigator]).toEqual(['index100', true]);
        });

        it('toggles a series from a legend click, as an action', () => {
            const model = create();
            model.store.loadData(ROWS);
            const {itemClick} = model.chartModel.highchartsConfig.legend.events,
                click = (id: string) => itemClick({legendItem: {options: {id}}});
            expect(click('peers|SPX')).toBe(false);
            expect(model.seriesState).toEqual([{id: 'peers|SPX', hidden: true}]);
            click('peers|SPX');
            expect(model.seriesState).toEqual([]);
        });

        it('builds new chart options when the definition changes', () => {
            const model = create(),
                config = model.chartModel.highchartsConfig;
            model.setSpec(definition({title: 'New'}));
            expect(model.chartModel.highchartsConfig).not.toBe(config);
            expect(model.chartModel.highchartsConfig.title.text).toBe('New');
        });

        it('writes a zoom on the chart to range state', () => {
            const model = create();
            model.store.loadData(ROWS);
            const {afterSetExtremes} = model.chartModel.highchartsConfig.xAxis[0].events;
            afterSetExtremes({
                min: new Date(2026, 0, 2).getTime(),
                max: new Date(2026, 0, 2).getTime(),
                trigger: 'zoom'
            });
            expect(model.range).toEqual({kind: 'custom', start: '2026-01-02', end: '2026-01-02'});
        });

        it('keeps the range when Highcharts reports extremes without a user gesture', () => {
            const model = create({range: 'ytd'});
            model.store.loadData(ROWS);
            const {afterSetExtremes} = model.chartModel.highchartsConfig.xAxis[0].events,
                extremes = {
                    min: new Date(2026, 0, 1).getTime(),
                    max: new Date(2026, 0, 2).getTime()
                };
            // A new chart's first redraw, and a data update, report the full data with no trigger.
            afterSetExtremes({...extremes, trigger: undefined});
            afterSetExtremes({...extremes, trigger: 'updatedData'});
            afterSetExtremes({...extremes, trigger: 'rangeSelectorButton'});
            expect(model.range).toBe('ytd');

            afterSetExtremes({...extremes, trigger: 'navigator'});
            expect(model.range).toBeNull();
        });

        it('passes the chart model to context menu functions and items', () => {
            const actionFn = vi.fn((e: any, ctx: any) => ctx),
                spec = vi.fn(
                    (e: any, ctx: any) => ['resetZoom', {text: 'Mine', actionFn}] as any[]
                ),
                model = create({range: 'ytd', contextMenu: spec});
            runInAction(() => (model.chartModel.highchart = fakeChart([])));
            model.setRange('all');

            const items = (model.chartModel.contextMenu as any)(new MouseEvent('contextmenu'));
            expect(spec.mock.calls[0][1]).toMatchObject({model, point: null, points: []});
            items[0].actionFn();
            expect(model.range).toBe('ytd');
            items[1].actionFn();
            expect(actionFn.mock.calls[0][1].model).toBe(model);
        });
    });

    describe('persistence', () => {
        it('saves and restores series, range and rebase state', () => {
            const persistWith: TimeSeriesChartPersistOptions = {
                    localStorageKey: 'tsChartRoundTrip',
                    debounce: 0
                },
                first = create({persistWith});
            first.hideSeries('fund');
            first.hideSeries('peers|SPX');
            first.setRange({kind: 'relative', count: 3, unit: 'months'});
            first.setRebase('index100');

            expect(XH.localStorageService.get('tsChartRoundTrip')).toEqual({
                chart: {
                    series: [
                        {id: 'fund', hidden: true},
                        {id: 'peers|SPX', hidden: true}
                    ],
                    range: {kind: 'relative', count: 3, unit: 'months'},
                    rebase: 'index100'
                }
            });

            const second = create({persistWith});
            expect(second.seriesState).toEqual(first.seriesState);
            expect(second.range).toEqual(first.range);
            expect(second.rebase).toBe('index100');

            second.restoreDefaults();
            expect(XH.localStorageService.get('tsChartRoundTrip')).toEqual({});
        });

        it('saves a relative range, but holds a zoomed window for the session only', () => {
            const persistWith: TimeSeriesChartPersistOptions = {
                    localStorageKey: 'tsChartZoom',
                    debounce: 0,
                    persistSeries: false,
                    persistRebase: false
                },
                first = create({persistWith});
            first.setRange('mtd');
            first.setRange({kind: 'custom', start: '2026-01-02', end: '2026-01-05'});
            expect(first.range).toEqual({kind: 'custom', start: '2026-01-02', end: '2026-01-05'});
            first.setRange({
                kind: 'window',
                start: '2026-01-02T10:00:00Z',
                end: '2026-01-02T11:00:00Z'
            });
            expect(XH.localStorageService.get('tsChartZoom')).toEqual({chart: {range: 'mtd'}});

            expect(create({persistWith}).range).toBe('mtd');

            // All data is this chart's definition range, so its saved entry clears.
            first.setRange(null);
            expect(XH.localStorageService.get('tsChartZoom')).toEqual({});
        });

        it('ignores a saved absolute window, and returns to the definition range', () => {
            XH.localStorageService.set('tsChartStale', {
                chart: {range: {kind: 'custom', start: '2020-01-01', end: '2020-02-01'}}
            });
            const model = create({
                range: 'ytd',
                persistWith: {localStorageKey: 'tsChartStale', debounce: 0}
            });
            expect(model.range).toBe('ytd');
        });

        it('persists only the keys asked for, under a custom path', () => {
            const model = create({
                persistWith: {
                    localStorageKey: 'tsChartPartial',
                    debounce: 0,
                    path: 'perf',
                    persistSeries: false,
                    persistRebase: false
                }
            });
            model.hideSeries('fund');
            model.setRebase('percent');
            model.setRange('ytd');
            expect(XH.localStorageService.get('tsChartPartial')).toEqual({perf: {range: 'ytd'}});
        });
    });
});

//------------------
// Test support
//------------------
const SERIES = [
    {id: 'fund', field: 'fund'},
    {id: 'peers', field: 'nav', splitBy: 'symbol', dashStyle: 'dot' as const}
];

const ROWS = [
    {date: '2026-01-01', fund: 100, symbol: 'SPX', nav: 50},
    {date: '2026-01-01', fund: 100, symbol: 'NDX', nav: 70},
    {date: '2026-01-02', fund: 101, symbol: 'SPX', nav: 51},
    {date: '2026-01-02', fund: 101, symbol: 'NDX', nav: 69}
];

// A full definition for setSpec(): the one create() builds, with overrides.
function definition(overrides: Partial<TimeSeriesChartSpec> = {}): TimeSeriesChartSpec {
    return {timeField: 'date', series: SERIES, ...overrides};
}

function create(config: Partial<TimeSeriesChartConfig> = {}): TimeSeriesChartModel {
    const model = new TimeSeriesChartModel({
        store: {
            fields: [
                {name: 'date', type: 'localDate'},
                {name: 'fund', type: 'number', displayName: 'Fund NAV'},
                {name: 'nav', type: 'number'},
                'symbol'
            ]
        },
        timeField: 'date',
        series: SERIES,
        ...config
    });
    onTestFinished(() => model.destroy());
    return model;
}

// A stand-in for a live value axis, keeping the options the model sets.
function fakeAxis(id: string, type: string): any {
    return {
        options: {id, type},
        update: vi.fn(function (opts) {
            Object.assign(this.options, opts);
        })
    };
}

// A stand-in for a Highcharts Stock chart, recording the in-place calls the model makes.
// It keeps the state the model sets, as a live chart does, so a repeated sync is a no-op.
function fakeChart(seriesIds: string[]): any {
    const chart = {
        options: {navigator: {enabled: false}},
        series: seriesIds.map(id => ({
            visible: true,
            options: {id, custom: {}},
            setVisible: vi.fn(function (visible) {
                this.visible = visible;
            }),
            update: vi.fn(function (opts) {
                Object.assign(this.options, opts);
            })
        })),
        xAxis: [
            {
                extremes: {min: 0, max: 0, dataMin: 0, dataMax: 0},
                userOptions: {},
                update: vi.fn(function (opts) {
                    Object.assign(this.userOptions, opts);
                }),
                getExtremes() {
                    return {...this.extremes};
                },
                setExtremes: vi.fn(function (min, max) {
                    const {dataMin, dataMax} = this.extremes;
                    this.extremes = {min: min ?? dataMin, max: max ?? dataMax, dataMin, dataMax};
                })
            }
        ],
        update: vi.fn(opts => Object.assign(chart.options, opts)),
        redraw: vi.fn(),
        destroy: vi.fn(),
        fullscreen: {isOpen: false}
    };
    return chart;
}
