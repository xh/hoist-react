/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {CategorySeriesSpec, ResolvedCategorySeries} from '@xh/hoist/cmp/chart';
import type {CategoryChartSpec} from '@xh/hoist/cmp/chart/impl/CategoryChartSpec';
import {LocalDate} from '@xh/hoist/utils/datetime';
import {describe, expect, it} from 'vitest';
import {
    buildCategoryOptions,
    buildCategorySeries,
    type CategoryBuildInput,
    type CategoryPoint,
    resolveCategoryAxes,
    resolveCategorySeriesLayout
} from './CategoryOptions';

// The spec-to-options translation is pure, so these tests pin the Highcharts options a category
// spec produces without a browser. They do not test Highcharts itself.
describe('CategoryOptions', () => {
    describe('layout', () => {
        it('gives a spec with no axes one main axis, on the left', () => {
            expect(resolveCategoryAxes({})).toEqual([{id: 'main'}]);
            expect(build({}).yAxis.map(it => [it.id, it.opposite])).toEqual([['main', false]]);
        });

        it('places a series on its axis, else on the first axis', () => {
            const axes = [{id: 'pnl'}, {id: 'ret', side: 'right' as const}];
            expect(resolveCategorySeriesLayout({axis: 'ret'}, {}, axes).axis).toBe('ret');
            expect(resolveCategorySeriesLayout({axis: 'nope'}, {}, axes).axis).toBe('pnl');
            expect(resolveCategorySeriesLayout({}, {}, axes).axis).toBe('pnl');
        });

        it('defaults every series to the chart type, and the chart type to column', () => {
            const layout = (s: Partial<CategorySeriesSpec>, spec: Partial<CategoryChartSpec>) =>
                resolveCategorySeriesLayout(s, spec, [{id: 'main'}]).type;
            expect(layout({}, {})).toBe('column');
            expect(layout({}, {type: 'area'})).toBe('area');
            expect(layout({type: 'line'}, {type: 'column'})).toBe('line');
        });

        it('falls back to the chart type for a series type of bar or pie, and in a pie', () => {
            const layout = (s: any, spec: Partial<CategoryChartSpec>) =>
                resolveCategorySeriesLayout(s, spec, [{id: 'main'}]).type;
            expect(layout({type: 'bar'}, {type: 'line'})).toBe('line');
            expect(layout({type: 'pie'}, {})).toBe('column');
            expect(layout({type: 'line'}, {type: 'pie'})).toBe('pie');
        });

        it('stacks only the series of the chart type', () => {
            const layout = (s: Partial<CategorySeriesSpec>, spec: Partial<CategoryChartSpec>) =>
                resolveCategorySeriesLayout(s, spec, [{id: 'main'}]).stacked;
            expect(layout({}, {stacking: 'normal'})).toBe(true);
            expect(layout({type: 'line'}, {stacking: 'normal'})).toBe(false);
            expect(layout({}, {})).toBe(false);
            expect(layout({}, {type: 'waterfall', stacking: 'normal'})).toBe(false);
        });
    });

    describe('chart types', () => {
        it.each([
            ['column', 'column'],
            ['line', 'line'],
            ['spline', 'spline'],
            ['area', 'area'],
            ['areaspline', 'areaspline'],
            ['waterfall', 'waterfall']
        ] as const)('draws a %s chart with %s series', (chartType, seriesType) => {
            const spec = {type: chartType},
                series = buildCategorySeries(input({spec, series: [resolved({id: 'a'}, spec)]}));
            expect(series[0].type).toBe(seriesType);
            expect(build({spec}).chart.inverted).toBe(false);
        });

        it('draws a bar chart as inverted columns', () => {
            const spec: Partial<CategoryChartSpec> = {type: 'bar'},
                [s] = buildCategorySeries(input({spec, series: [resolved({id: 'a'}, spec)]}));
            expect(s.type).toBe('column');
            expect(build({spec}).chart.inverted).toBe(true);
        });

        it('draws a pie from one series, with one point per category and no axes', () => {
            const spec: Partial<CategoryChartSpec> = {type: 'pie'},
                opts = build({spec, series: [resolved({id: 'a'}, spec)]}),
                [s] = buildCategorySeries(
                    input({
                        spec,
                        series: [resolved({id: 'a', color: 'red'}, spec)],
                        points: {a: [pt('Tech', 10), pt('<b>Energy</b>', 5)]}
                    })
                );
            expect(s).toMatchObject({
                type: 'pie',
                colorByPoint: true,
                data: [
                    {name: 'Tech', y: 10},
                    {name: '&lt;b&gt;Energy&lt;/b&gt;', y: 5}
                ]
            });
            expect(s).not.toHaveProperty('yAxis');
            expect(s).not.toHaveProperty('color');
            expect(opts.xAxis).toBeUndefined();
            expect(opts.yAxis).toBeUndefined();
            expect(opts.legend.enabled).toBe(false);
            expect(opts.tooltip.shared).toBe(false);
        });

        it('draws a combo of columns and a line on a second axis', () => {
            const spec: Partial<CategoryChartSpec> = {
                    axes: [{id: 'pnl'}, {id: 'ret', side: 'right'}]
                },
                series = [
                    resolved({id: 'pnl', axis: 'pnl'}, spec),
                    resolved(
                        {id: 'ret', type: 'line', axis: 'ret', dashStyle: 'dash', lineWidth: 3},
                        spec
                    )
                ],
                opts = build({spec, series}),
                built = buildCategorySeries(input({spec, series}));
            expect(built.map(it => [it.type, it.yAxis])).toEqual([
                ['column', 'pnl'],
                ['line', 'ret']
            ]);
            expect(built[1].dashStyle).toBe('Dash');
            expect(built[1].lineWidth).toBe(3);
            expect(built[0].lineWidth).toBeUndefined();
            expect(opts.yAxis.map(it => [it.id, it.opposite])).toEqual([
                ['pnl', false],
                ['ret', true]
            ]);
        });
    });

    describe('categories', () => {
        it('puts categories on the x axis in order, escaped, with a default title', () => {
            const opts = build({
                categories: ['Tech', 'R&D', new Date(2026, 0, 2)],
                defaultCategoryTitle: 'Sector'
            });
            expect(opts.xAxis[0].categories).toEqual(['Tech', 'R&amp;D', '2026-01-02']);
            expect(opts.xAxis[0].title.text).toBe('Sector');
            expect(build({spec: {categoryTitle: 'By <i>'}}).xAxis[0].title.text).toBe(
                'By &lt;i&gt;'
            );
        });

        it('formats Date and LocalDate categories with categoryFormat, and leaves others', () => {
            const spec: Partial<CategoryChartSpec> = {
                    categoryFormat: {name: 'date', fmt: 'MMM [<b>]YYYY'}
                },
                categories = [new Date(2026, 0, 2), LocalDate.get('2026-02-03'), 'Tech', 2026];
            expect(build({spec, categories}).xAxis[0].categories).toEqual([
                'Jan &lt;b&gt;2026',
                'Feb &lt;b&gt;2026',
                'Tech',
                '2026'
            ]);
            // Without a format, a LocalDate shows as its ISO date.
            expect(build({categories}).xAxis[0].categories).toEqual([
                '2026-01-02',
                '2026-02-03',
                'Tech',
                '2026'
            ]);
        });

        it('names pie slices with categoryFormat', () => {
            const spec: Partial<CategoryChartSpec> = {
                    type: 'pie',
                    categoryFormat: {name: 'date', fmt: 'MMM YYYY'}
                },
                [s] = buildCategorySeries(
                    input({
                        spec,
                        series: [resolved({id: 'a'}, spec)],
                        points: {a: [pt(new Date(2026, 0, 2), 10)]}
                    })
                );
            expect(s.data).toEqual([{name: 'Jan 2026', y: 10}]);
        });

        it('passes values aligned with the categories, with null where a series has no row', () => {
            const [s] = buildCategorySeries(
                input({series: [resolved({id: 'a'})], points: {a: [pt('A', 1), pt('B', null)]}})
            );
            expect(s.data).toEqual([1, null]);
        });
    });

    describe('series', () => {
        it('passes axis, color, visibility and name', () => {
            const [s] = buildCategorySeries(
                input({series: [resolved({id: 'a'}, {}, {hidden: true, name: '<img src=x>'})]})
            );
            expect(s).toMatchObject({
                id: 'a',
                yAxis: 'main',
                color: 'var(--xh-chart-color-1)',
                visible: false,
                name: '&lt;img src=x&gt;'
            });
        });

        it('stacks the chart type series, normal or percent, and not a line over them', () => {
            const spec: Partial<CategoryChartSpec> = {stacking: 'percent'},
                built = buildCategorySeries(
                    input({
                        spec,
                        series: [
                            resolved({id: 'a'}, spec),
                            resolved({id: 'b'}, spec),
                            resolved({id: 'c', type: 'line'}, spec)
                        ]
                    })
                );
            expect(built.map(it => it.stacking ?? null)).toEqual(['percent', 'percent', null]);
        });

        it('fills stacked areas more than unstacked ones', () => {
            const stacked: Partial<CategoryChartSpec> = {type: 'area', stacking: 'normal'},
                [a] = buildCategorySeries(
                    input({spec: stacked, series: [resolved({id: 'a'}, stacked)]})
                ),
                [b] = buildCategorySeries(
                    input({spec: {type: 'area'}, series: [resolved({id: 'b'}, {type: 'area'})]})
                );
            expect([a.fillOpacity, b.fillOpacity]).toEqual([0.5, 0.2]);
        });

        it('colors by sign with the positive and negative theme colors', () => {
            const [s] = buildCategorySeries(
                input({series: [resolved({id: 'a', colorBy: 'sign'})]})
            );
            expect(s).toMatchObject({
                color: 'var(--xh-pos-val-color)',
                negativeColor: 'var(--xh-neg-val-color)',
                threshold: 0
            });
        });

        it('merges a series highchartsConfig last', () => {
            const [s] = buildCategorySeries(
                input({
                    series: [resolved({id: 'a', highchartsConfig: {color: 'red', borderWidth: 2}})]
                })
            );
            expect(s).toMatchObject({color: 'red', borderWidth: 2});
        });
    });

    describe('waterfall', () => {
        const spec: Partial<CategoryChartSpec> = {type: 'waterfall'};

        it('marks total and intermediate sum points, without a value', () => {
            const [s] = buildCategorySeries(
                input({
                    spec,
                    series: [resolved({id: 'a'}, spec)],
                    points: {
                        a: [
                            pt('Start', 100),
                            pt('Rev', 50),
                            pt('Gross', 999, 'intermediate'),
                            pt('Costs', -30),
                            pt('Net', 999, 'total')
                        ]
                    }
                })
            );
            // Each point sets both flags, since an in-place update merges point options by index.
            const step = (y: number) => ({y, isSum: false, isIntermediateSum: false});
            expect(s.data).toEqual([
                step(100),
                step(50),
                {isSum: false, isIntermediateSum: true},
                step(-30),
                {isSum: true, isIntermediateSum: false}
            ]);
        });

        it('colors rises, falls and sums by sign', () => {
            const [s] = buildCategorySeries(
                input({
                    spec,
                    series: [resolved({id: 'a', colorBy: 'sign'}, spec)],
                    points: {a: [pt('Rev', 50), pt('Net', null, 'total')]}
                })
            );
            expect(s).toMatchObject({
                upColor: 'var(--xh-pos-val-color)',
                color: 'var(--xh-neg-val-color)',
                data: [
                    {y: 50, isSum: false, isIntermediateSum: false, color: null},
                    {isSum: true, isIntermediateSum: false, color: 'var(--xh-gray)'}
                ]
            });
            expect(s).not.toHaveProperty('negativeColor');
        });
    });

    describe('formats', () => {
        it('formats axis labels with the axis format, else its first series format', () => {
            const spec: Partial<CategoryChartSpec> = {
                    axes: [{id: 'a', format: {name: 'percent', precision: 1}}, {id: 'b'}]
                },
                opts = build({
                    spec,
                    series: [resolved({id: 's', axis: 'b', format: 'millions'}, spec)]
                });
            expect(axisLabel(opts.yAxis[0], 0.1234)).toBe('12.3%');
            expect(axisLabel(opts.yAxis[1], 2500000)).toBe('2.5');
        });

        it('formats a percent-stacked axis as a percent, whatever its format', () => {
            const spec: Partial<CategoryChartSpec> = {
                    stacking: 'percent',
                    axes: [{id: 'main', format: 'millions'}]
                },
                opts = build({spec, series: [resolved({id: 'a'}, spec)]});
            expect(axisLabel(opts.yAxis[0], 50)).toBe('50%');
        });

        it('shows the category and each series value in the tooltip', () => {
            const opts = build({
                    spec: {axes: [{id: 'main', format: 'thousands'}]},
                    series: [resolved({id: 'a', format: v => `${v} bps`}), resolved({id: 'b'})],
                    categories: ['Tech', '<Energy>']
                }),
                html = tooltip(opts, [point('a', 12, 1), point('b', 1500, 1)]);
            expect(html).toContain('<span>&lt;Energy&gt;</span>');
            expect(html).toContain('A: <b>12 bps</b>');
            expect(html).toContain('B: <b>1.5</b>');
        });

        it('adds the share of the total to tooltips of a pie and a percent stack', () => {
            const spec: Partial<CategoryChartSpec> = {stacking: 'percent'},
                opts = build({spec, series: [resolved({id: 'a'}, spec)], categories: ['X']}),
                p = point('a', 5, 0);
            p.percentage = 25;
            expect(tooltip(opts, [p])).toContain('A: <b>5 (25.0%)</b>');
        });
    });

    describe('chart options', () => {
        it('draws value lines on their axis, or the first axis', () => {
            const opts = build({
                spec: {
                    axes: [{id: 'pnl'}, {id: 'ret'}],
                    valueLines: [
                        {value: 1, label: 'Target'},
                        {axis: 'ret', value: -0.1, color: 'negative', dashStyle: 'solid'}
                    ]
                }
            });
            expect(opts.yAxis[0].plotLines).toMatchObject([
                {value: 1, color: 'var(--xh-gray)', dashStyle: 'Dash', label: {text: 'Target'}}
            ]);
            expect(opts.yAxis[1].plotLines).toMatchObject([
                {value: -0.1, color: 'var(--xh-neg-val-color)', dashStyle: 'Solid'}
            ]);
        });

        it('names downloads from the title as written, not as escaped for Highcharts', () => {
            const opts = build({spec: {title: 'P&L by desk / region'}});
            expect(opts.title.text).toBe('P&amp;L by desk / region');
            expect(opts.exporting).toEqual({filename: 'P&L by desk - region'});
            expect(build({}).exporting).toEqual({});
        });

        it('alternates value line labels between the ends of the axis', () => {
            const opts = build({spec: {valueLines: [{value: 1}, {value: 2}, {value: 3}]}});
            expect(opts.yAxis[0].plotLines.map(it => it.label.align)).toEqual([
                'left',
                'right',
                'left'
            ]);
        });

        it('shows the legend by default only with more than one series', () => {
            expect(build({series: [resolved({id: 'a'})]}).legend.enabled).toBe(false);
            expect(build({series: [resolved({id: 'a'}), resolved({id: 'b'})]}).legend.enabled).toBe(
                true
            );
            expect(
                build({spec: {legend: {enabled: true, position: 'right'}}}).legend
            ).toMatchObject({enabled: true, align: 'right', layout: 'vertical'});
        });

        it('sends legend clicks and point clicks to the handlers', () => {
            const calls = [],
                opts = build({
                    handlers: {
                        onLegendItemClick: id => void calls.push(['legend', id]),
                        onPointClick: (id, idx) => void calls.push(['point', id, idx])
                    }
                });
            expect(opts.legend.events.itemClick({legendItem: {options: {id: 'a'}}})).toBe(false);
            opts.plotOptions.series.point.events.click.call({
                series: {options: {id: 'b'}},
                index: 2,
                y: 7
            });
            expect(calls).toEqual([
                ['legend', 'a'],
                ['point', 'b', 2]
            ]);
        });

        it('escapes the title and subtitle', () => {
            const opts = build({spec: {title: 'P&L', subtitle: '<script>'}});
            expect(opts.title.text).toBe('P&amp;L');
            expect(opts.subtitle.text).toBe('&lt;script&gt;');
        });

        it('merges a highchartsConfig axis array by index', () => {
            const opts = build({
                spec: {
                    axes: [{id: 'a'}, {id: 'b'}],
                    highchartsConfig: {
                        xAxis: [{labels: {rotation: -45}}],
                        yAxis: [{}, {gridLineWidth: 0}]
                    }
                },
                categories: ['X']
            });
            expect(opts.xAxis[0]).toMatchObject({categories: ['X'], labels: {rotation: -45}});
            expect(opts.yAxis.map(it => [it.id, it.gridLineWidth])).toEqual([
                ['a', undefined],
                ['b', 0]
            ]);
        });

        it('merges highchartsConfig last, with an axis object applied to every axis', () => {
            const opts = build({
                spec: {
                    type: 'bar',
                    axes: [{id: 'a'}, {id: 'b'}],
                    highchartsConfig: {
                        chart: {inverted: false},
                        yAxis: {gridLineWidth: 0},
                        xAxis: {labels: {rotation: -45}}
                    }
                }
            });
            expect(opts.chart.inverted).toBe(false);
            expect(opts.yAxis.map(it => it.gridLineWidth)).toEqual([0, 0]);
            expect(opts.yAxis[1].id).toBe('b');
            expect(opts.xAxis[0].labels.rotation).toBe(-45);
        });
    });
});

//------------------
// Test support
//------------------
function resolved(
    spec: Partial<CategorySeriesSpec> & {id: string},
    chartSpec: Partial<CategoryChartSpec> = {},
    over: Partial<ResolvedCategorySeries> = {}
): ResolvedCategorySeries {
    const fullSpec = {field: spec.id, ...spec} as CategorySeriesSpec,
        layout = resolveCategorySeriesLayout(fullSpec, chartSpec, resolveCategoryAxes(chartSpec));
    return {
        id: spec.id,
        templateId: spec.id,
        splitValue: null,
        name: spec.id.toUpperCase(),
        spec: fullSpec,
        ...layout,
        color: 'var(--xh-chart-color-1)',
        linkedTo: null,
        hidden: false,
        ...over
    };
}

function pt(category: any, value: number, sum: CategoryPoint['sum'] = null): CategoryPoint {
    return {category, value, recordId: category, sum};
}

function input(over: Partial<CategoryBuildInput> = {}): CategoryBuildInput {
    return {
        spec: {categoryField: 'sector', series: []} as Partial<CategoryChartSpec>,
        series: [],
        logAxes: new Set(),
        categories: [],
        points: {},
        ...over
    };
}

function build(over: Partial<CategoryBuildInput>) {
    return buildCategoryOptions(input(over)) as any;
}

function axisLabel(axis: any, value: number) {
    return axis.labels.formatter.call({value});
}

// A point as Highcharts passes it to the tooltip, with its category label from the axis.
function point(seriesId: string, y: number, x: number): any {
    const categories = ['Tech', '&lt;Energy&gt;'];
    return {
        x,
        y,
        category: categories[x] ?? x,
        color: 'blue',
        series: {name: seriesId.toUpperCase(), options: {id: seriesId}}
    };
}

function tooltip(opts: any, points: any[]): string {
    return opts.tooltip.formatter.call({points});
}
