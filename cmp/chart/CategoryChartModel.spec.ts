/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {
    type ChartFormatFn,
    type CategoryChartConfig,
    CategoryChartModel,
    type CategoryChartPersistOptions
} from '@xh/hoist/cmp/chart';
import {
    type CategoryChartSpec,
    validateCategoryChartSpec
} from '@xh/hoist/cmp/chart/impl/CategoryChartSpec';
import {type PlainObject, XH} from '@xh/hoist/core';
import {Store} from '@xh/hoist/data';
import {runInAction} from '@xh/hoist/mobx';
import {installHighcharts} from '@xh/hoist/kit/highcharts';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {wait} from '@xh/hoist/promise';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

// CategoryChartModel keeps its config and a user's state apart. These tests pin how rows become
// categories and series, and the rules that keep config and state apart, since apps persist the
// state, and series methods and setSpec() change the config.
describe('CategoryChartModel', () => {
    beforeAll(() => initTestAppAsync());

    describe('store', () => {
        it('gives rows a generated id when a StoreConfig has no idSpec', () => {
            const model = create();
            model.store.loadData(ROWS);
            const ids = model.store.records.map(it => it.id);
            expect(new Set(ids).size).toBe(ROWS.length);
        });

        it('uses a Store instance as given', () => {
            const store = new Store({fields: ['sector', 'fund', 'pnl', 'ret']});
            onTestFinished(() => store.destroy());
            expect(create({store}).store).toBe(store);
        });

        it('rejects unknown config keys', () => {
            expect(() => create({inverted: true} as any)).toThrow(/inverted/);
        });

        it('passes emptyText to its chart once the store has loaded', () => {
            const model = create({emptyText: 'No data'});
            expect(model.chartModel.emptyText).toBeNull();

            model.store.loadData([]);
            expect(model.chartModel.emptyText).toBe('No data');

            model.emptyText = 'Nothing';
            expect(model.chartModel.emptyText).toBe('Nothing');
        });

        it('passes emptyText before a load with hideEmptyTextBeforeLoad false', () => {
            const model = create({emptyText: 'No data', hideEmptyTextBeforeLoad: false});
            expect(model.chartModel.emptyText).toBe('No data');
        });
    });

    describe('categories and series', () => {
        it('shows categories in store order and one series per split value', () => {
            const model = create();
            model.store.loadData(ROWS);
            const opts = model.chartModel.highchartsConfig,
                series = model.chartModel.series;
            expect(opts.xAxis[0].categories).toEqual(['Tech', 'Energy', 'Health']);
            expect(series.map(it => [it.id, it.name, it.data])).toEqual([
                ['pnl|Alpha', 'Alpha', [10, -4, null]],
                ['pnl|Beta', 'Beta', [7, null, 3]],
                ['ret', 'Return', [0.1, 0.02, 0.05]]
            ]);
        });

        it('labels date categories with categoryFormat, and merges dates that share a label', () => {
            const warn = vi.spyOn(CategoryChartModel.prototype, 'logWarn'),
                model = new CategoryChartModel({
                    store: {
                        fields: [
                            {name: 'day', type: 'date'},
                            {name: 'pnl', type: 'number'}
                        ],
                        data: [
                            {id: 1, day: new Date(2026, 0, 2), pnl: 1},
                            {id: 2, day: new Date(2026, 1, 3), pnl: 2},
                            {id: 3, day: new Date(2026, 0, 30), pnl: 3}
                        ]
                    },
                    categoryField: 'day',
                    categoryFormat: {name: 'date', fmt: 'MMM YYYY'},
                    series: [{id: 'pnl', field: 'pnl'}]
                });
            onTestFinished(() => {
                warn.mockRestore();
                model.destroy();
            });
            expect(model.chartModel.highchartsConfig.xAxis[0].categories).toEqual([
                'Jan 2026',
                'Feb 2026'
            ]);
            expect(model.chartModel.series[0].data).toEqual([3, 2]);
            expect(warn).toHaveBeenCalledWith(expect.stringMatching(/'pnl' has 1 row\(s\)/));

            model.setSpec({...model.getSpec(), categoryFormat: null});
            expect(model.chartModel.highchartsConfig.xAxis[0].categories).toEqual([
                '2026-01-02',
                '2026-02-03',
                '2026-01-30'
            ]);
        });

        it('takes the last row where two rows of a series share a category, and warns', () => {
            const warn = vi.spyOn(CategoryChartModel.prototype, 'logWarn'),
                model = create({series: [{id: 'pnl', field: 'pnl'}]});
            onTestFinished(() => warn.mockRestore());
            model.store.loadData([
                {sector: 'Tech', pnl: 1},
                {sector: 'Energy', pnl: 2},
                {sector: 'Tech', pnl: 3}
            ]);
            expect(model.chartModel.series[0].data).toEqual([3, 2]);
            expect(warn).toHaveBeenCalledWith(expect.stringMatching(/'pnl' has 1 row\(s\)/));
        });

        it('does not warn where a series repeats the same value for a category', () => {
            const warn = vi.spyOn(CategoryChartModel.prototype, 'logWarn'),
                model = create();
            onTestFinished(() => warn.mockRestore());
            // 'ret' is per sector, so it repeats on each fund's row.
            model.store.loadData(ROWS);
            expect(model.chartModel.series[2].data).toEqual([0.1, 0.02, 0.05]);
            expect(warn).not.toHaveBeenCalled();
        });

        it('skips values at or below zero on a log axis, with a warning', () => {
            const warn = vi.spyOn(CategoryChartModel.prototype, 'logWarn'),
                model = create({
                    axes: [{id: 'pnl', type: 'logarithmic'}, {id: 'ret'}],
                    series: [
                        {id: 'pnl', field: 'pnl', axis: 'pnl'},
                        {id: 'ret', field: 'ret', axis: 'ret'}
                    ]
                });
            onTestFinished(() => warn.mockRestore());
            model.store.loadData([
                {sector: 'Tech', pnl: 10, ret: -0.1},
                {sector: 'Energy', pnl: 0, ret: 0},
                {sector: 'Cash', pnl: -5, ret: 0.02}
            ]);
            const [pnl, ret] = model.chartModel.series;
            expect(pnl.data).toEqual([10, null, null]);
            expect(ret.data).toEqual([-0.1, 0, 0.02]);
            expect(warn).toHaveBeenCalledOnce();
            expect(warn).toHaveBeenCalledWith(
                expect.stringMatching(/'pnl' has 2 point\(s\) at or below zero/)
            );
        });

        it('draws a log axis as linear where it holds a waterfall or a percent stack', () => {
            const axisTypes = (config: Partial<CategoryChartConfig>) => {
                const model = create({
                    axes: [{id: 'pnl', type: 'logarithmic'}],
                    series: [{id: 'pnl', field: 'pnl'}],
                    ...config
                });
                model.store.loadData([{sector: 'Tech', pnl: -5}]);
                return [
                    model.chartModel.highchartsConfig.yAxis[0].type,
                    model.chartModel.series[0].data[0]
                ];
            };
            expect(axisTypes({})).toEqual(['logarithmic', null]);
            expect(axisTypes({stacking: 'normal'})).toEqual(['logarithmic', null]);
            expect(axisTypes({stacking: 'percent'})).toEqual(['linear', -5]);
            expect(axisTypes({type: 'waterfall'})).toEqual([
                'linear',
                expect.objectContaining({y: -5})
            ]);
        });

        it('draws a log axis as linear for a percent stack whose split series has no rows yet', () => {
            const model = create({
                axes: [{id: 'pnl', type: 'logarithmic'}],
                stacking: 'percent',
                series: [
                    {id: 'pnl', field: 'pnl', splitBy: 'fund'},
                    {id: 'ret', field: 'ret', type: 'line'}
                ]
            });
            model.store.loadData([{sector: 'Tech', ret: -0.1}]);
            const {highchartsConfig, series} = model.chartModel;
            expect(highchartsConfig.yAxis[0].type).toBe('linear');
            expect(series.map(it => [it.id, it.data])).toEqual([['ret', [-0.1]]]);
        });

        it('drops a bound at or below zero from a log axis, with a warning', () => {
            const warn = vi.spyOn(CategoryChartModel.prototype, 'logWarn'),
                yAxis = (config: Partial<CategoryChartConfig>) =>
                    create({
                        axes: [{id: 'pnl', type: 'logarithmic', min: 0, max: 100}],
                        series: [{id: 'pnl', field: 'pnl'}],
                        ...config
                    }).chartModel.highchartsConfig.yAxis[0];
            onTestFinished(() => warn.mockRestore());
            expect(yAxis({})).toMatchObject({type: 'logarithmic', min: null, max: 100});
            expect(warn).toHaveBeenCalledWith('Problems in chart config:', [
                'axes[0].min: must be greater than 0'
            ]);
            // Drawn as linear, the axis keeps its bound.
            expect(yAxis({stacking: 'percent'})).toMatchObject({type: 'linear', min: 0});
        });

        it('skips rows with no category: null, undefined or blank', () => {
            const model = create({series: [{id: 'pnl', field: 'pnl'}]}),
                chart = fakeChart(['pnl'], []);
            runInAction(() => (model.chartModel.highchart = chart));
            model.store.loadData([
                {sector: null, pnl: 1},
                {sector: '', pnl: 3},
                {pnl: 4},
                {sector: 'Tech', pnl: 2}
            ]);
            expect(chart.xAxis[0].categories).toEqual(['Tech']);
            expect(model.chartModel.series[0].data).toEqual([2]);
        });

        it('skips rows with no value for a series, so one store can feed several series', () => {
            const model = create({
                series: [
                    {id: 'pnl', field: 'pnl'},
                    {id: 'ret', field: 'ret', splitBy: 'fund'}
                ]
            });
            model.store.loadData([
                {sector: 'Tech', pnl: 10},
                {sector: 'Tech', pnl: NaN},
                {sector: 'Energy', pnl: 4},
                {sector: 'Tech', fund: 'Alpha', ret: 0.1},
                {sector: 'Energy', fund: 'Beta', ret: null}
            ]);
            expect(model.chartModel.series.map(it => [it.id, it.data])).toEqual([
                ['pnl', [10, 4]],
                ['ret|Alpha', [0.1, null]]
            ]);
        });

        it('defaults the category title to the field displayName', () => {
            const model = create();
            expect(model.chartModel.highchartsConfig.xAxis[0].title.text).toBe('Sector');
        });

        it('marks waterfall sums from the row flags', () => {
            const model = create({
                type: 'waterfall',
                series: [{id: 'pnl', field: 'pnl', sumField: 'isTotal'}]
            });
            model.store.loadData([
                {sector: 'Tech', pnl: 10},
                {sector: 'Energy', pnl: -4},
                {sector: 'Total', pnl: null, isTotal: true}
            ]);
            expect(model.chartModel.series[0].data).toEqual([step(10), step(-4), TOTAL]);
        });

        it('applies a sum row with no split value to every series of a split waterfall', () => {
            const model = create({
                type: 'waterfall',
                series: [{id: 'pnl', field: 'pnl', splitBy: 'fund', sumField: 'isTotal'}]
            });
            model.store.loadData([
                {sector: 'Tech', fund: 'Alpha', pnl: 10},
                {sector: 'Tech', fund: 'Beta', pnl: 7},
                {sector: 'Energy', fund: 'Alpha', pnl: -4},
                {sector: 'Total', isTotal: true}
            ]);
            expect(model.chartModel.series.map(it => [it.id, it.data])).toEqual([
                ['pnl|Alpha', [step(10), step(-4), TOTAL]],
                ['pnl|Beta', [step(7), step(null), TOTAL]]
            ]);
        });

        it('counts a shared sum row as no split value', () => {
            const model = create({
                type: 'waterfall',
                series: [
                    {id: 'pnl', field: 'pnl', splitBy: 'fund', sumField: 'isTotal', splitLimit: 1}
                ]
            });
            model.store.loadData([
                {sector: 'Tech', fund: 'Alpha', pnl: 10},
                {sector: 'Tech', fund: 'Beta', pnl: 7},
                {sector: 'Total', isTotal: true}
            ]);
            expect(model.splitCounts).toEqual({pnl: {valueCount: 2, seriesCount: 1}});
        });

        it('applies a sum row with a split value to that series only', () => {
            const model = create({
                type: 'waterfall',
                series: [{id: 'pnl', field: 'pnl', splitBy: 'fund', sumField: 'isTotal'}]
            });
            model.store.loadData([
                {sector: 'Tech', fund: 'Alpha', pnl: 10},
                {sector: 'Tech', fund: 'Beta', pnl: 7},
                {sector: 'Total', fund: 'Alpha', isTotal: true},
                {sector: 'Total', isTotal: true},
                {sector: 'Total', fund: 'Beta', pnl: 1}
            ]);
            // Beta's own row for 'Total' wins over the shared sum row.
            expect(model.chartModel.series.map(it => [it.id, it.data])).toEqual([
                ['pnl|Alpha', [step(10), TOTAL]],
                ['pnl|Beta', [step(7), step(1)]]
            ]);
        });

        it('sends a waterfall to the chart only once its Highcharts module is loaded', () => {
            installHighcharts({version: '12.4.0', setOptions: () => {}, seriesTypes: {}});
            onTestFinished(() =>
                installHighcharts({
                    version: '12.4.0',
                    setOptions: () => {},
                    seriesTypes: {waterfall: {}}
                })
            );
            const model = create();
            model.store.loadData(ROWS);
            const config = model.chartModel.highchartsConfig;
            model.setSpec(definition({type: 'waterfall'}));
            expect(model.missingSeriesType).toBe('waterfall');
            expect(model.chartModel.highchartsConfig).toBe(config);
        });

        it('draws a pie from the categories that have a row', () => {
            const model = create({type: 'pie', series: [{id: 'pnl', field: 'pnl', name: 'P&L'}]});
            model.store.loadData([
                {sector: 'Tech', pnl: 10},
                {sector: 'Health', ret: 0.05},
                {sector: 'Energy', pnl: 4}
            ]);
            // Health is a category with no 'pnl' value, so it gets no slice.
            expect(model.chartModel.series[0]).toMatchObject({
                type: 'pie',
                name: 'P&amp;L',
                data: [
                    {name: 'Tech', y: 10},
                    {name: 'Energy', y: 4}
                ]
            });
        });

        it('keeps the color of a split value across data loads', () => {
            const model = create(),
                colorOf = (id: string) => model.resolvedSeries.find(it => it.id === id)?.color;
            model.store.loadData(ROWS);
            const beta = colorOf('pnl|Beta');
            // Beta now comes first, so only a kept slot gives it its old color.
            model.store.loadData([
                {sector: 'Tech', fund: 'Beta', pnl: 1},
                {sector: 'Tech', fund: 'Gamma', pnl: 1}
            ]);
            expect(colorOf('pnl|Beta')).toBe(beta);
            expect(colorOf('pnl|Gamma')).not.toBe(beta);
        });

        it('keeps the color of a split value when its store was loaded before the model', () => {
            const store = new Store({
                fields: ['sector', 'fund', 'pnl', 'ret', 'isTotal'],
                data: ROWS,
                idSpec: () => XH.genId()
            });
            onTestFinished(() => store.destroy());
            const model = create({store}),
                colorOf = (id: string) => model.resolvedSeries.find(it => it.id === id)?.color;
            const beta = colorOf('pnl|Beta');
            store.loadData([
                {sector: 'Tech', fund: 'Beta', pnl: 1},
                {sector: 'Tech', fund: 'Gamma', pnl: 1}
            ]);
            expect(colorOf('pnl|Beta')).toBe(beta);
        });

        it('gives a split value the same color in every template split by its field', () => {
            const model = create({
                series: [
                    {id: 'pnl', field: 'pnl', splitBy: 'fund'},
                    {id: 'ret', field: 'ret', type: 'line', splitBy: 'fund'}
                ]
            });
            model.store.loadData(ROWS);
            const colors = Object.fromEntries(model.resolvedSeries.map(it => [it.id, it.color]));
            expect(colors['ret|Alpha']).toBe(colors['pnl|Alpha']);
            expect(colors['ret|Beta']).toBe(colors['pnl|Beta']);
            expect(colors['pnl|Beta']).not.toBe(colors['pnl|Alpha']);
        });

        it('colors a split value by splitColors, ahead of the template color', () => {
            const model = create({
                series: [
                    {
                        id: 'pnl',
                        field: 'pnl',
                        splitBy: 'fund',
                        color: 'series5',
                        splitColors: {Beta: '#123456'}
                    }
                ]
            });
            model.store.loadData(ROWS);
            const colors = Object.fromEntries(model.resolvedSeries.map(it => [it.id, it.color]));
            expect(colors).toEqual({
                'pnl|Alpha': 'var(--xh-chart-color-5)',
                'pnl|Beta': '#123456'
            });
        });

        it('takes no palette color for a split value that splitColors colors', () => {
            const model = create({
                series: [
                    {id: 'pnl', field: 'pnl', splitBy: 'fund', splitColors: {Alpha: 'series1'}}
                ]
            });
            model.store.loadData(ROWS);
            const colors = model.resolvedSeries.map(it => it.color);
            expect(colors).toEqual(['var(--xh-chart-color-1)', 'var(--xh-chart-color-2)']);
        });

        it('keeps the color of each pie slice by category when a load drops a category', () => {
            const model = create({type: 'pie', series: [{id: 'pnl', field: 'pnl'}]}),
                colors = () =>
                    Object.fromEntries(
                        model.chartModel.series[0].data.map(it => [it.name, it.color])
                    );
            model.store.loadData([
                {sector: 'Tech', pnl: 10},
                {sector: 'Health', pnl: 5},
                {sector: 'Energy', pnl: 4}
            ]);
            const before = colors();
            expect(before).toEqual({
                Tech: 'var(--xh-chart-color-1)',
                Health: 'var(--xh-chart-color-2)',
                Energy: 'var(--xh-chart-color-3)'
            });
            model.store.loadData([
                {sector: 'Health', pnl: 5},
                {sector: 'Energy', pnl: 4},
                {sector: 'Retail', pnl: 2}
            ]);
            expect(colors()).toEqual({
                Health: before.Health,
                Energy: before.Energy,
                Retail: 'var(--xh-chart-color-4)'
            });
        });

        it('colors pie slices by categoryColors, and the others from the palette', () => {
            const model = create({
                type: 'pie',
                series: [{id: 'pnl', field: 'pnl'}],
                categoryColors: {Tech: 'neutral', Energy: 'series1'}
            });
            model.store.loadData([
                {sector: 'Tech', pnl: 10},
                {sector: 'Health', pnl: 5},
                {sector: 'Energy', pnl: 4}
            ]);
            expect(model.chartModel.series[0].data.map(it => it.color)).toEqual([
                'var(--xh-gray)',
                'var(--xh-chart-color-2)',
                'var(--xh-chart-color-1)'
            ]);
        });

        it('colors the columns of one series by categoryColors, and the others in its color', () => {
            const model = create({
                series: [{id: 'pnl', field: 'pnl', color: 'series3'}],
                categoryColors: {Cash: 'neutral', Tech: 'series1', Energy: 'auto'}
            });
            model.store.loadData([
                {sector: 'Tech', pnl: 110},
                {sector: 'Energy', pnl: 65},
                {sector: 'Cash', pnl: 50},
                {sector: 'constructor', pnl: 5}
            ]);
            const [series] = model.chartModel.series;
            expect(series.color).toBe('var(--xh-chart-color-3)');
            expect(series.data).toEqual([
                {y: 110, color: 'var(--xh-chart-color-1)'},
                {y: 65, color: null},
                {y: 50, color: 'var(--xh-gray)'},
                {y: 5, color: null}
            ]);

            // Each point sets its color, so a category that moves leaves no color behind.
            model.store.loadData([
                {sector: 'Energy', pnl: 65},
                {sector: 'Tech', pnl: 110}
            ]);
            expect(model.chartModel.series[0].data).toEqual([
                {y: 65, color: null},
                {y: 110, color: 'var(--xh-chart-color-1)'}
            ]);
        });

        it('applies series defaults, and leaves a column with an invalid color in the series color', () => {
            const model = create({
                type: 'line',
                seriesDefaults: {type: 'column'},
                series: [{id: 'pnl', field: 'pnl', color: 'series3'}],
                categoryColors: {Tech: 'series11', Cash: 'neutral'}
            });
            model.store.loadData([
                {sector: 'Tech', pnl: 10},
                {sector: 'Cash', pnl: 5}
            ]);
            expect(model.chartModel.series[0].data).toEqual([
                {y: 10, color: null},
                {y: 5, color: 'var(--xh-gray)'}
            ]);
        });

        it('colors the bars of a bar chart, but not the columns of a chart with more series', () => {
            const rows = [
                    {sector: 'Tech', fund: 'Alpha', pnl: 10, ret: 0.1},
                    {sector: 'Cash', fund: 'Alpha', pnl: 5, ret: 0.01}
                ],
                bar = create({
                    type: 'bar',
                    series: [{id: 'pnl', field: 'pnl'}],
                    categoryColors: {Cash: 'neutral'}
                }),
                split = create({
                    series: [{id: 'pnl', field: 'pnl', splitBy: 'fund'}],
                    categoryColors: {Cash: 'neutral'}
                }),
                two = create({categoryColors: {Cash: 'neutral'}});
            [bar, split, two].forEach(it => it.store.loadData(rows));
            expect(bar.chartModel.series[0].data).toEqual([
                {y: 10, color: null},
                {y: 5, color: 'var(--xh-gray)'}
            ]);
            expect(split.chartModel.series[0].data).toEqual([10, 5]);
            expect(two.chartModel.series[0].data).toEqual([10, 5]);
        });

        it('reads only the own keys of a color map, never inherited ones', () => {
            const model = create({
                type: 'pie',
                series: [{id: 'pnl', field: 'pnl'}],
                categoryColors: {Tech: 'series5'}
            });
            model.store.loadData([
                {sector: 'Tech', pnl: 10},
                {sector: 'constructor', pnl: 5},
                {sector: 'toString', pnl: 4}
            ]);
            expect(model.chartModel.series[0].data.map(it => it.color)).toEqual([
                'var(--xh-chart-color-5)',
                'var(--xh-chart-color-1)',
                'var(--xh-chart-color-2)'
            ]);
        });

        it('starts series and pie slices each at the first palette color when the type changes', () => {
            const model = create({type: 'pie', series: [{id: 'pnl', field: 'pnl'}]});
            model.store.loadData([
                {sector: 'Tech', pnl: 10},
                {sector: 'Health', pnl: 5},
                {sector: 'Energy', pnl: 4}
            ]);
            model.setSpec(
                definition({type: 'column', axes: null, series: [{id: 'pnl', field: 'pnl'}]})
            );
            expect(model.chartModel.series[0].color).toBe('var(--xh-chart-color-1)');
            model.setSpec(
                definition({type: 'pie', axes: null, series: [{id: 'pnl', field: 'pnl'}]})
            );
            expect(model.chartModel.series[0].data.map(it => it.color)).toEqual([
                'var(--xh-chart-color-1)',
                'var(--xh-chart-color-2)',
                'var(--xh-chart-color-3)'
            ]);
        });

        it('takes splitColors from seriesDefaults for every split series, and ignores it elsewhere', () => {
            const model = create({
                seriesDefaults: {splitColors: {Beta: '#123456'}},
                series: [
                    {id: 'pnl', field: 'pnl', splitBy: 'fund'},
                    {
                        id: 'ret',
                        field: 'ret',
                        type: 'line',
                        splitBy: 'fund',
                        splitColors: {Alpha: 'neutral'}
                    },
                    {id: 'avg', field: 'ret', type: 'line'}
                ]
            });
            model.store.loadData(ROWS);
            const colors = Object.fromEntries(model.resolvedSeries.map(it => [it.id, it.color]));
            expect(colors).toMatchObject({
                'pnl|Beta': '#123456',
                'ret|Beta': '#123456',
                'ret|Alpha': 'var(--xh-gray)'
            });
            expect(colors.avg).toMatch(/^var\(--xh-chart-color-/);
            expect(model.getSpec().series.some(it => it.splitColors?.Beta)).toBe(false);
        });

        it('shows and hides a linked series with the series it follows', () => {
            const model = create({
                series: [
                    {id: 'pnl', field: 'pnl', splitBy: 'fund'},
                    {id: 'ret', field: 'ret', type: 'line', splitBy: 'fund', linkedTo: 'pnl'},
                    {id: 'avg', field: 'ret', type: 'line', linkedTo: 'ret'}
                ]
            });
            model.store.loadData(ROWS);
            model.hideSeries('pnl|Beta');
            const hidden = Object.fromEntries(model.resolvedSeries.map(it => [it.id, it.hidden]));
            expect(hidden).toMatchObject({'ret|Beta': true, 'ret|Alpha': false});
            // A link to a series that is itself linked is ignored, and validation reports it.
            expect(model.resolvedSeries.find(it => it.id === 'avg').linkedTo).toBeNull();
        });

        it('layers app defaults, instance defaults and the series spec, deep', () => {
            const appDefaults = CategoryChartModel.defaults.seriesDefaults;
            CategoryChartModel.defaults.seriesDefaults = {
                dashStyle: 'dot',
                highchartsConfig: {borderWidth: 2, zIndex: 1}
            };
            onTestFinished(() => {
                CategoryChartModel.defaults.seriesDefaults = appDefaults;
            });

            const model = create({
                seriesDefaults: {highchartsConfig: {zIndex: 5}},
                series: [{id: 'pnl', field: 'pnl', highchartsConfig: {borderRadius: 3}}]
            });
            expect(model.resolvedSeries[0].spec).toEqual({
                id: 'pnl',
                field: 'pnl',
                dashStyle: 'dot',
                highchartsConfig: {borderRadius: 3, zIndex: 5, borderWidth: 2}
            });
            expect(model.series[0]).toEqual({
                id: 'pnl',
                field: 'pnl',
                highchartsConfig: {borderRadius: 3}
            });
        });
    });

    describe('definition', () => {
        // Framework code may store a definition as JSON and load it back with setSpec().
        it('takes a definition as JSON through setSpec, keeping the user state', () => {
            const spec: CategoryChartSpec = {
                categoryField: 'sector',
                axes: AXES,
                title: 'P&L <by sector>',
                type: 'waterfall',
                categoryTitle: 'Sector',
                series: [
                    {
                        id: 'pnl',
                        field: 'pnl',
                        axis: 'pnl',
                        splitBy: 'fund',
                        colorBy: 'sign',
                        format: {name: 'millions', precision: 1},
                        sumField: 'isTotal'
                    },
                    {id: 'ret', field: 'ret', axis: 'ret', type: 'line', lineWidth: 2}
                ],
                valueLines: [{axis: 'pnl', value: 5, label: 'Target'}],
                highchartsConfig: {plotOptions: {series: {borderWidth: 0}}}
            };
            const model = create();
            model.setSpec(spec);
            model.store.loadData(ROWS);
            model.hideSeries('pnl|Beta');

            const json = JSON.parse(JSON.stringify(spec));
            expect(json).toEqual(spec);
            expect(validateCategoryChartSpec(json)).toEqual([]);
            model.setSpec(json);

            expect(model.title).toBe(spec.title);
            expect(model.type).toBe('waterfall');
            expect(model.series).toEqual(spec.series);
            expect(model.valueLines).toEqual(spec.valueLines);
            expect(model.highchartsConfig).toEqual(spec.highchartsConfig);
            expect(model.seriesState).toEqual([{id: 'pnl|Beta', hidden: true}]);
        });

        it('adds, updates and removes series', () => {
            const model = create();
            model.addSeries({id: 'pnl2', field: 'pnl', axis: 'pnl'}, 0);
            model.updateSeries('pnl2', {dashStyle: 'dot', axis: null});
            expect(model.series[0]).toEqual({id: 'pnl2', field: 'pnl', dashStyle: 'dot'});
            model.removeSeries('pnl2');
            expect(model.series).toEqual(SERIES);
            expect(() => model.addSeries({id: 'ret', field: 'ret'})).toThrow(/ret/);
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
                        id: 'pnl',
                        field: 'pnl',
                        highchartsConfig: {marker: {enabled: false, radius: 2}, zones: [{value: 0}]}
                    }
                ]
            });
            model.updateSeries('pnl', {
                highchartsConfig: {marker: {radius: 4}, zones: [{value: 5}, {value: 10}]}
            });
            expect(model.series[0].highchartsConfig).toEqual({
                marker: {enabled: false, radius: 4},
                zones: [{value: 5}, {value: 10}]
            });
        });

        it('takes back the definition it gives, keeping the user state', () => {
            const spec = definition({title: 'P&L', type: 'area', stacking: 'normal'}),
                model = create();
            model.setSpec(spec);
            model.store.loadData(ROWS);
            model.hideSeries('ret');

            expect(model.getSpec()).toEqual(spec);
            model.setSpec(model.getSpec());
            expect(model.getSpec()).toEqual(spec);
            expect(model.seriesState).toEqual([{id: 'ret', hidden: true}]);
        });

        it('logs config problems and still builds', () => {
            const warn = vi.spyOn(CategoryChartModel.prototype, 'logWarn'),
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
            model.hideSeries('ret');
            model.hideSeries('pnl|Alpha');

            model.setSeries([...SERIES].reverse());
            model.updateSeries('pnl', {colorBy: 'sign'});
            model.setSpec({
                categoryField: 'sector',
                axes: AXES,
                series: model.series,
                title: 'New',
                type: 'area'
            });

            expect(model.seriesState).toEqual([
                {id: 'ret', hidden: true},
                {id: 'pnl|Alpha', hidden: true}
            ]);
        });

        it('clears series state where the definition changed hidden, for split series too', () => {
            const model = create();
            model.store.loadData(ROWS);
            model.hideSeries('ret');
            model.hideSeries('pnl|Alpha');

            model.updateSeries('pnl', {hidden: true});
            expect(model.seriesState).toEqual([{id: 'ret', hidden: true}]);
            expect(model.resolvedSeries.find(it => it.id === 'pnl|Beta').hidden).toBe(true);

            model.removeSeries('ret');
            expect(model.seriesState).toEqual([]);
        });

        it('drops a state entry that matches the definition, and ignores unknown series', () => {
            const model = create();
            model.hideSeries('ret');
            model.showSeries('ret');
            model.hideSeries('nope');
            model.hideSeries('ret|x');
            expect(model.seriesState).toEqual([]);
        });

        it('ignores an invalid series state, with a warning', () => {
            const warn = vi.spyOn(CategoryChartModel.prototype, 'logWarn'),
                model = create();
            onTestFinished(() => warn.mockRestore());
            model.hideSeries('ret');
            model.setSeriesState({id: 'ret'} as any);
            model.setSeriesState([{id: 'ret', hidden: 'yes'}] as any);
            expect(model.seriesState).toEqual([{id: 'ret', hidden: true}]);
            expect(warn).toHaveBeenCalledTimes(2);
        });
    });

    describe('live chart', () => {
        it('applies series visibility in place, without new chart options', async () => {
            const model = create({series: [{id: 'ret', field: 'ret'}]}),
                chart = fakeChart(['ret']);
            model.store.loadData(ROWS);
            runInAction(() => (model.chartModel.highchart = chart));
            await wait(0);
            const config = model.chartModel.highchartsConfig,
                series = model.chartModel.series;

            model.hideSeries('ret');
            await wait(0);

            expect(chart.series[0].setVisible).toHaveBeenCalledWith(false, false);
            expect(chart.redraw).toHaveBeenCalled();
            expect(model.chartModel.highchartsConfig).toBe(config);
            expect(model.chartModel.series).toBe(series);
        });

        // A theme switch or a remount rebuilds the chart from the options of its last build.
        it('applies current visibility to a new chart in the task that builds it', () => {
            const model = create({series: [{id: 'ret', field: 'ret'}]}),
                chart = fakeChart(['ret']);
            model.store.loadData(ROWS);
            model.hideSeries('ret');

            runInAction(() => (model.chartModel.highchart = chart));

            expect(chart.series[0].setVisible).toHaveBeenCalledWith(false, false);
            expect(chart.redraw).toHaveBeenCalledTimes(1);
        });

        it('builds new options for a definition change, and none for a state change', () => {
            const model = create();
            model.store.loadData(ROWS);
            const {chartModel} = model,
                config = chartModel.highchartsConfig,
                series = chartModel.series;

            model.hideSeries('ret');
            model.setSeriesState([{id: 'pnl|Beta', hidden: true}]);
            model.restoreDefaults();
            expect(chartModel.highchartsConfig).toBe(config);
            expect(chartModel.series).toBe(series);

            model.setSpec(definition({stacking: 'percent'}));
            expect(chartModel.highchartsConfig).not.toBe(config);
            expect(chartModel.series).not.toBe(series);
            expect(chartModel.series[0].stacking).toBe('percent');
        });

        it('applies a load that re-sorts, adds or removes categories in place', () => {
            const model = create({series: [{id: 'ret', field: 'ret'}]}),
                chart = fakeChart(['ret'], ['Tech', 'Energy', 'Health']),
                {chartModel} = model,
                [axis] = chart.xAxis,
                load = (rows: PlainObject[]) => {
                    model.store.loadData(rows);
                    return [axis.categories, chartModel.series[0].data];
                };
            model.store.loadData(ROWS);
            runInAction(() => (chartModel.highchart = chart));
            const config = chartModel.highchartsConfig;

            expect(load([...ROWS].reverse())).toEqual([
                ['Health', 'Energy', 'Tech'],
                [0.05, 0.02, 0.1]
            ]);
            expect(load([...ROWS, {sector: 'R&D', ret: 0.3}])).toEqual([
                ['Tech', 'Energy', 'Health', 'R&amp;D'],
                [0.1, 0.02, 0.05, 0.3]
            ]);
            expect(load(ROWS.filter(it => it.sector !== 'Energy'))).toEqual([
                ['Tech', 'Health'],
                [0.1, 0.05]
            ]);
            expect(load([])).toEqual([[], []]);
            expect(load([{sector: 'Other', ret: 1}])).toEqual([['Other'], [1]]);

            expect(chartModel.highchartsConfig).toBe(config);
            expect(chart.redraw).not.toHaveBeenCalled();
        });

        it('builds new options when a load changes the split series', () => {
            const model = create();
            model.store.loadData(ROWS);
            const config = model.chartModel.highchartsConfig;

            model.store.loadData([...ROWS].sort((a, b) => a.sector.localeCompare(b.sector)));
            expect(model.chartModel.highchartsConfig).toBe(config);

            model.store.loadData(ROWS.filter(it => it.fund !== 'Beta'));
            expect(model.chartModel.highchartsConfig).not.toBe(config);
        });

        // Options keep the categories of their build, while loads change them in place.
        it('applies the current categories to a new chart in the task that builds it', () => {
            const model = create({series: [{id: 'ret', field: 'ret'}]});
            model.store.loadData(ROWS);
            model.store.loadData([...ROWS].reverse());
            const chart = fakeChart(['ret'], ['Tech', 'Energy', 'Health']);

            runInAction(() => (model.chartModel.highchart = chart));

            expect(chart.xAxis[0].setCategories).toHaveBeenCalledWith(
                ['Health', 'Energy', 'Tech'],
                false
            );
            expect(chart.redraw).toHaveBeenCalledTimes(1);
        });

        it('keeps a hidden pie slice hidden by name when a load re-sorts the slices', () => {
            const model = create({type: 'pie', series: [{id: 'ret', field: 'ret'}]}),
                slice = (name: string, visible: boolean) => ({
                    name,
                    visible,
                    setVisible: vi.fn(function (visible) {
                        this.visible = visible;
                    })
                }),
                chart = fakeChart(['ret']);
            model.store.loadData(ROWS);
            chart.series[0].points = [
                slice('Tech', true),
                slice('Energy', false),
                slice('Health', true)
            ];
            runInAction(() => (model.chartModel.highchart = chart));

            // New data updates the slices by index, after this, so Energy moves to the first.
            model.store.loadData([ROWS[2], ROWS[0], ROWS[3]]);
            expect(chart.series[0].points.map(it => it.visible)).toEqual([false, true, true]);
            expect(chart.series[0].points[0].setVisible).toHaveBeenCalledWith(false, false);
        });

        it('writes legend clicks to series state', () => {
            const model = create();
            model.store.loadData(ROWS);
            model.chartModel.highchartsConfig.legend.events.itemClick({
                legendItem: {options: {id: 'pnl|Beta'}}
            });
            expect(model.seriesState).toEqual([{id: 'pnl|Beta', hidden: true}]);
        });

        it('reports the raw record value on a point click, not a stacked or summed one', () => {
            const onPointClick = vi.fn(),
                model = create({
                    onPointClick,
                    type: 'waterfall',
                    series: [{id: 'pnl', field: 'pnl', sumField: 'isTotal'}]
                }),
                click = (index: number, y: number) =>
                    model.chartModel.highchartsConfig.plotOptions.series.point.events.click.call({
                        series: {options: {id: 'pnl'}},
                        index,
                        y
                    });
            model.store.loadData([
                {sector: 'Tech', pnl: 10},
                {sector: 'Energy', pnl: -4},
                {sector: 'Total', isTotal: true}
            ]);
            // Highcharts reports y as drawn: 6 for the computed total.
            click(1, -4);
            click(2, 6);
            expect(onPointClick.mock.calls.map(([e]) => [e.category, e.value])).toEqual([
                ['Energy', -4],
                ['Total', null]
            ]);
            expect(onPointClick.mock.calls[1][0].record.data.isTotal).toBe(true);
        });

        it('sends a point click with its record, category and split value', () => {
            const onPointClick = vi.fn(),
                model = create({onPointClick});
            model.store.loadData(ROWS);
            model.chartModel.highchartsConfig.plotOptions.series.point.events.click.call({
                series: {options: {id: 'pnl|Beta'}},
                index: 2,
                y: 3
            });
            const [e] = onPointClick.mock.calls[0];
            expect(e).toMatchObject({
                seriesId: 'pnl|Beta',
                splitValue: 'Beta',
                value: 3,
                category: 'Health'
            });
            expect(e.record.data).toMatchObject({sector: 'Health', fund: 'Beta', pnl: 3});
        });

        it('passes the record behind a point to a tooltip format, or null where it has none', () => {
            const format = vi.fn<ChartFormatFn>(v => String(v)),
                model = create({series: [{...SERIES[0], format}, SERIES[1]]});
            model.store.loadData(ROWS);
            const {formatter} = model.chartModel.highchartsConfig.tooltip,
                hover = (index: number) =>
                    formatter.call({
                        points: [{y: 3, index, category: 'x', series: {options: {id: 'pnl|Beta'}}}]
                    });
            hover(2);
            hover(1);
            const [health, energy] = format.mock.calls.map(([, ctx]) => ctx.record);
            expect(health.data).toMatchObject({sector: 'Health', fund: 'Beta', pnl: 3});
            expect(energy).toBeNull();
        });

        it('passes the chart model to context menu functions and items', () => {
            const actionFn = vi.fn((e: any, ctx: any) => ctx),
                spec = vi.fn(
                    (e: any, ctx: any) => ['restoreDefaults', {text: 'Mine', actionFn}] as any[]
                ),
                model = create({contextMenu: spec});
            runInAction(() => (model.chartModel.highchart = fakeChart([])));
            model.hideSeries('ret');

            const items = (model.chartModel.contextMenu as any)(new MouseEvent('contextmenu'));
            expect(spec.mock.calls[0][1]).toMatchObject({model, point: null, points: []});
            items[0].actionFn();
            expect(model.seriesState).toEqual([]);
            items[1].actionFn();
            expect(actionFn.mock.calls[0][1].model).toBe(model);
        });
    });

    describe('persistence', () => {
        it('saves and restores series state', () => {
            const persistWith: CategoryChartPersistOptions = {
                    localStorageKey: 'catChartRoundTrip',
                    debounce: 0
                },
                first = create({persistWith});
            first.hideSeries('ret');
            first.hideSeries('pnl|Alpha');

            expect(XH.localStorageService.get('catChartRoundTrip')).toEqual({
                chart: {
                    series: [
                        {id: 'ret', hidden: true},
                        {id: 'pnl|Alpha', hidden: true}
                    ]
                }
            });

            const second = create({persistWith});
            expect(second.seriesState).toEqual(first.seriesState);

            second.restoreDefaults();
            expect(XH.localStorageService.get('catChartRoundTrip')).toEqual({});
        });

        it('persists under a custom path, and not at all when turned off', () => {
            const model = create({
                persistWith: {localStorageKey: 'catChartPath', debounce: 0, path: 'pnl'}
            });
            model.hideSeries('ret');
            expect(XH.localStorageService.get('catChartPath')).toEqual({
                pnl: {series: [{id: 'ret', hidden: true}]}
            });

            const off = create({
                persistWith: {localStorageKey: 'catChartOff', debounce: 0, persistSeries: false}
            });
            off.hideSeries('ret');
            expect(XH.localStorageService.get('catChartOff', null)).toBeNull();
        });
    });
});

//------------------
// Test support
//------------------
const AXES = [{id: 'pnl'}, {id: 'ret', side: 'right' as const}];

const SERIES = [
    {id: 'pnl', field: 'pnl', axis: 'pnl', splitBy: 'fund'},
    {id: 'ret', field: 'ret', axis: 'ret', type: 'line' as const}
];

const ROWS = [
    {sector: 'Tech', fund: 'Alpha', pnl: 10, ret: 0.1},
    {sector: 'Tech', fund: 'Beta', pnl: 7, ret: 0.1},
    {sector: 'Energy', fund: 'Alpha', pnl: -4, ret: 0.02},
    {sector: 'Health', fund: 'Beta', pnl: 3, ret: 0.05}
];

// A full definition for setSpec(): the one create() builds, with overrides.
function definition(overrides: Partial<CategoryChartSpec> = {}): CategoryChartSpec {
    return {categoryField: 'sector', axes: AXES, series: SERIES, ...overrides};
}

function create(config: Partial<CategoryChartConfig> = {}): CategoryChartModel {
    const model = new CategoryChartModel({
        store: {
            fields: [
                {name: 'sector', type: 'string', displayName: 'Sector'},
                'fund',
                {name: 'pnl', type: 'number'},
                {name: 'ret', type: 'number', displayName: 'Return'},
                {name: 'isTotal', type: 'bool'}
            ]
        },
        categoryField: 'sector',
        axes: AXES,
        series: SERIES,
        ...config
    });
    onTestFinished(() => model.destroy());
    return model;
}

// Waterfall points, as the model sends them.
const TOTAL = {isSum: true, isIntermediateSum: false};

function step(y: number) {
    return {y, isSum: false, isIntermediateSum: false};
}

// A stand-in for a Highcharts chart, recording the in-place calls the model makes.
function fakeChart(seriesIds: string[], categories: string[] = null): any {
    return {
        options: {},
        xAxis: categories
            ? [
                  {
                      categories,
                      setCategories: vi.fn(function (categories) {
                          this.categories = categories;
                      })
                  }
              ]
            : [],
        series: seriesIds.map(id => ({
            visible: true,
            options: {id},
            setVisible: vi.fn(function (visible) {
                this.visible = visible;
            }),
            update: vi.fn()
        })),
        update: vi.fn(),
        redraw: vi.fn(),
        destroy: vi.fn(),
        fullscreen: {isOpen: false}
    };
}
