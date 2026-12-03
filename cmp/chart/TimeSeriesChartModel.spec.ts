/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {
    type TimeSeriesChartConfig,
    TimeSeriesChartModel,
    type TimeSeriesChartPersistOptions
} from '@xh/hoist/cmp/chart';
import {XH} from '@xh/hoist/core';
import {Store} from '@xh/hoist/data';
import {runInAction} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {wait} from '@xh/hoist/promise';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

// TimeSeriesChartModel keeps a JSON definition and a user's state in two layers. These tests pin
// the rules that keep the layers apart, since apps persist the state and hosts rewrite the
// definition: a definition write must not wipe a user's state unless it changes what that state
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
            model.store.loadData([
                {date: '2026-01-05', fund: 1, symbol: 'RUT', nav: 1},
                {date: '2026-01-05', fund: 1, symbol: 'NDX', nav: 1}
            ]);
            expect(colorOf('peers|NDX')).toBe(ndx);
            expect(colorOf('peers|RUT')).not.toBe(ndx);
        });

        it('applies seriesDefaults under each series spec', () => {
            const model = create({seriesDefaults: {type: 'area', lineWidth: 3}});
            expect(model.resolvedSeries[0].spec).toMatchObject({type: 'area', lineWidth: 3});
            expect(model.getSpec().series[0]).not.toHaveProperty('lineWidth');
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
        it('returns the spec as authored, without defaults', () => {
            const model = create({title: 'Perf', rangePresets: ['ytd']});
            expect(model.getSpec()).toEqual({
                title: 'Perf',
                timeField: 'date',
                series: SERIES,
                rangePresets: ['ytd']
            });
        });

        it('merges updateSpec as a JSON Merge Patch: objects merge, arrays replace, null deletes', () => {
            const model = create({title: 'Perf', legend: {enabled: true}});
            model.updateSpec({
                title: null,
                legend: {position: 'top'},
                series: [{id: 'fund', field: 'fund'}]
            });
            expect(model.getSpec()).toEqual({
                timeField: 'date',
                legend: {enabled: true, position: 'top'},
                series: [{id: 'fund', field: 'fund'}]
            });
            expect(model.title).toBeNull();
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

        it('logs spec problems and still builds', () => {
            const warn = vi.spyOn(TimeSeriesChartModel.prototype, 'logWarn'),
                model = create({series: [{id: 'a', field: 'missing'}]});
            onTestFinished(() => warn.mockRestore());
            expect(model.resolvedSeries).toHaveLength(1);
            expect(warn).toHaveBeenCalledWith('Problems in chart spec:', [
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
            model.updateSpec({title: 'New'});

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
            model.rebase = 'index100';
            model.setRange('mtd');
            model.showNavigator = true;

            model.updateSpec({title: 'Same values', rebase: 'percent', range: 'ytd'});
            expect([model.rebase, model.range, model.showNavigator]).toEqual([
                'index100',
                'mtd',
                true
            ]);

            model.updateSpec({rebase: null, range: {kind: 'relative', count: 1, unit: 'years'}});
            expect([model.rebase, model.range, model.showNavigator]).toEqual([
                null,
                {kind: 'relative', count: 1, unit: 'years'},
                true
            ]);
            expect(model.getSpec().range).toEqual({kind: 'relative', count: 1, unit: 'years'});

            model.updateSpec({showNavigator: false});
            expect(model.showNavigator).toBe(false);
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

        it('restores defaults by clearing state', () => {
            const model = create({rebase: 'percent', range: 'ytd'});
            model.hideSeries('fund');
            model.rebase = null;
            model.setRange('all');
            model.restoreDefaults();
            expect([model.seriesState, model.rebase, model.range]).toEqual([[], 'percent', 'ytd']);
        });

        it('ignores an invalid range', () => {
            const model = create({range: 'ytd'});
            model.setRange('lastFortnight');
            expect(model.range).toBe('ytd');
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
            model.rebase = 'percent';
            model.showNavigator = true;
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
            first.rebase = 'index100';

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
            model.rebase = 'percent';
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

// A stand-in for a Highcharts Stock chart, recording the in-place calls the model makes.
function fakeChart(seriesIds: string[]): any {
    return {
        options: {navigator: {enabled: false}},
        series: seriesIds.map(id => ({
            visible: true,
            options: {id, custom: {}},
            setVisible: vi.fn(),
            update: vi.fn()
        })),
        xAxis: [
            {
                getExtremes: () => ({min: 0, max: 0, dataMin: 0, dataMax: 0}),
                setExtremes: vi.fn()
            }
        ],
        update: vi.fn(),
        redraw: vi.fn(),
        destroy: vi.fn(),
        fullscreen: {isOpen: false}
    };
}
