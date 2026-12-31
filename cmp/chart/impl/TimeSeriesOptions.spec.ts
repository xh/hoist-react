/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {ResolvedTimeSeries, TimeSeriesRebase, TimeSeriesSpec} from '@xh/hoist/cmp/chart';
import type {TimeSeriesChartSpec} from '@xh/hoist/cmp/chart/impl/TimeSeriesChartSpec';
import {describe, expect, it} from 'vitest';
import {
    buildTimeSeriesOptions,
    buildTimeSeriesSeries,
    rebasePoints,
    resolveSeriesAxis,
    resolveTimeSeriesLayout,
    type TimeSeriesBuildInput
} from './TimeSeriesOptions';

// The spec-to-options translation is pure, so these tests pin the Highcharts Stock options a
// spec produces without a browser. They do not test Highcharts itself.
describe('TimeSeriesOptions', () => {
    describe('layout', () => {
        it('gives a spec with no panes one main pane and axis', () => {
            const layout = resolveTimeSeriesLayout({});
            expect(layout.panes).toEqual([{id: 'main'}]);
            expect(layout.axes).toEqual([{id: 'main', pane: 'main'}]);
        });

        it('adds an axis for each pane that declares none', () => {
            const layout = resolveTimeSeriesLayout({
                panes: [{id: 'main'}, {id: 'vol'}],
                axes: [{id: 'perf'}]
            });
            expect(layout.axes).toEqual([
                {id: 'perf', pane: 'main'},
                {id: 'vol', pane: 'vol'}
            ]);
        });

        it('puts an axis with an unknown pane in the first pane', () => {
            const layout = resolveTimeSeriesLayout({axes: [{id: 'a', pane: 'nope'}]});
            expect(layout.axes).toEqual([{id: 'a', pane: 'main'}]);
        });

        it('places a series by axis, then by pane, then on the first pane', () => {
            const layout = resolveTimeSeriesLayout({
                panes: [{id: 'main'}, {id: 'low'}],
                axes: [{id: 'a1'}, {id: 'a2', pane: 'low'}, {id: 'a3', pane: 'low'}]
            });
            expect(resolveSeriesAxis({axis: 'a3'}, layout)).toEqual({pane: 'low', axis: 'a3'});
            expect(resolveSeriesAxis({pane: 'low'}, layout)).toEqual({pane: 'low', axis: 'a2'});
            expect(resolveSeriesAxis({}, layout)).toEqual({pane: 'main', axis: 'a1'});
        });

        it('stacks panes as yAxis top and height, scaled by size', () => {
            const opts = build({
                spec: {
                    panes: [
                        {id: 'main', size: 3},
                        {id: 'dd', size: 1}
                    ],
                    axes: [
                        {id: 'perf', side: 'left'},
                        {id: 'risk', pane: 'main'}
                    ]
                }
            });
            expect(opts.yAxis.map(it => [it.id, it.top, it.height, it.opposite])).toEqual([
                ['perf', '0%', '75%', false],
                ['risk', '0%', '75%', true],
                ['dd', '78%', '22%', true]
            ]);
        });

        it('shows a pane title on the first axis of the pane', () => {
            const opts = build({
                spec: {panes: [{id: 'main', title: 'NAV <b>'}], axes: [{id: 'a'}, {id: 'b'}]}
            });
            expect(opts.yAxis[0].title.text).toBe('NAV &lt;b&gt;');
            expect(opts.yAxis[1].title.text).toBeNull();
        });
    });

    describe('series', () => {
        it('maps each series type, and step to a stepped line', () => {
            const types = ['line', 'spline', 'step', 'area', 'areaspline', 'column'] as const,
                series = buildTimeSeriesSeries(
                    input({series: types.map(type => resolved({id: type, type}))})
                );
            expect(series.map(it => [it.type, it.step ?? null])).toEqual([
                ['line', null],
                ['spline', null],
                ['line', 'left'],
                ['area', null],
                ['areaspline', null],
                ['column', null]
            ]);
        });

        it('passes axis, color, visibility, style and data', () => {
            const [s] = buildTimeSeriesSeries(
                input({
                    series: [resolved({id: 'a', lineWidth: 2.5, dashStyle: 'dot'}, {hidden: true})],
                    points: {a: [[1, 10]]}
                })
            );
            expect(s).toMatchObject({
                id: 'a',
                yAxis: 'main',
                color: 'var(--xh-chart-color-1)',
                visible: false,
                lineWidth: 2.5,
                dashStyle: 'Dot',
                data: [[1, 10]]
            });
        });

        it('escapes series names', () => {
            const [s] = buildTimeSeriesSeries(
                input({series: [resolved({id: 'a'}, {name: '<img src=x>'})]})
            );
            expect(s.name).toBe('&lt;img src=x&gt;');
        });

        it('colors by sign with the positive and negative theme colors', () => {
            const [s] = buildTimeSeriesSeries(
                input({series: [resolved({id: 'a', colorBy: 'sign'})]})
            );
            expect(s).toMatchObject({
                color: 'var(--xh-pos-val-color)',
                negativeColor: 'var(--xh-neg-val-color)',
                threshold: 0
            });
        });

        it('merges a series highchartsConfig last', () => {
            const [s] = buildTimeSeriesSeries(
                input({
                    series: [resolved({id: 'a', highchartsConfig: {color: 'red', zIndex: 5}})]
                })
            );
            expect(s).toMatchObject({color: 'red', zIndex: 5});
        });
    });

    describe('rebase', () => {
        it('uses native percent compare from the first visible point', () => {
            const [s] = buildTimeSeriesSeries(
                input({series: [resolved({id: 'a'})], rebase: 'percent'})
            );
            expect(s).toMatchObject({
                compare: 'percent',
                compareBase: 0,
                compareStart: true,
                custom: {xhRebase: 'percent'}
            });
        });

        it('uses native compare with base 100 for index100', () => {
            const [s] = buildTimeSeriesSeries(
                input({series: [resolved({id: 'a'})], rebase: 'index100'})
            );
            expect(s).toMatchObject({compare: 'percent', compareBase: 100});
        });

        it('leaves a series excluded from rebase unchanged', () => {
            const [s] = buildTimeSeriesSeries(
                input({series: [resolved({id: 'a', excludeFromRebase: true})], rebase: 'percent'})
            );
            expect(s).toMatchObject({compare: null, custom: {xhRebase: null}});
        });

        it('draws a log axis as linear while a percent rebase is on and it holds a rebased series', () => {
            const axisTypes = (rebase: TimeSeriesRebase, excludeFromRebase = false) =>
                build({
                    spec: {
                        timeField: 'date',
                        axes: [{id: 'log', type: 'logarithmic'}, {id: 'lin'}],
                        series: []
                    },
                    series: [
                        resolved({id: 'a', axis: 'log', excludeFromRebase}),
                        resolved({id: 'b', axis: 'lin'})
                    ],
                    rebase
                }).yAxis.map(it => it.type);
            expect(axisTypes(null)).toEqual(['logarithmic', 'linear']);
            expect(axisTypes('index100')).toEqual(['logarithmic', 'linear']);
            expect(axisTypes('percent')).toEqual(['linear', 'linear']);
            expect(axisTypes('percent', true)).toEqual(['logarithmic', 'linear']);
        });

        it('rebases values itself for a fixed rebaseFrom date', () => {
            const day = (d: number) => new Date(2026, 0, d).getTime(),
                points: [number, number][] = [
                    [day(1), 50],
                    [day(2), 100],
                    [day(3), 110]
                ],
                [s] = buildTimeSeriesSeries(
                    input({
                        spec: {rebaseFrom: '2026-01-02'},
                        series: [resolved({id: 'a'})],
                        points: {a: points},
                        rebase: 'percent'
                    })
                );
            expect(s.compare).toBeNull();
            expect(s.custom).toEqual({xhRebase: 'percent', xhRebaseFrom: '2026-01-02'});
            expect(s.data).toEqual([
                [day(1), -50],
                [day(2), 0],
                [day(3), 10]
            ]);
            expect(rebasePoints(points, 'index100', day(2)).map(it => it[1])).toEqual([
                50, 100, 110
            ]);
        });

        it('skips a rounding remainder as the base, but rebases a series of tiny values', () => {
            const rebase = (vals: number[]) =>
                rebasePoints(
                    vals.map((it, i) => [i, it]),
                    'percent',
                    0
                ).map(it => it[1]);

            expect(rebase([0.1 + 0.2 - 0.3, 50, 60]).slice(1)).toEqual([0, 20]);
            expect(rebase([2e-8, 3e-8])).toEqual([0, expect.closeTo(50)]);
        });
    });

    describe('formats', () => {
        it('formats axis labels with the axis format ref', () => {
            const opts = build({
                spec: {axes: [{id: 'a', format: {name: 'percent', precision: 1}}]}
            });
            expect(axisLabel(opts.yAxis[0], 0.1234)).toBe('12.3%');
        });

        it('formats an axis without a format with its first series format', () => {
            const opts = build({
                series: [resolved({id: 'a', format: 'millions'})]
            });
            expect(axisLabel(opts.yAxis[0], 2500000)).toBe('2.5');
        });

        it('formats axis labels in the rebase format while a series on the axis is rebased', () => {
            const opts = build({
                    spec: {axes: [{id: 'main', format: 'millions'}]}
                }),
                axis = {series: [{visible: true, options: {custom: {xhRebase: 'percent'}}}]};
            expect(axisLabel(opts.yAxis[0], 5, axis)).toBe('+5.0%');
            axis.series[0].options.custom.xhRebase = 'index100';
            expect(axisLabel(opts.yAxis[0], 105, axis)).toBe('105.0');
        });

        it('formats tooltip values with the series format, then the axis format', () => {
            const opts = build({
                    spec: {axes: [{id: 'main', format: 'thousands'}]},
                    series: [resolved({id: 'a', format: v => `${v} bps`}), resolved({id: 'b'})]
                }),
                html = tooltip(opts, [point('a', 12), point('b', 1500)]);
            expect(html).toContain('A: <b>12 bps</b>');
            expect(html).toContain('B: <b>1.5</b>');
        });

        it('heads the tooltip with a long date, and the time of day for intraday data', () => {
            const series = [resolved({id: 'a'})];
            expect(tooltip(build({series}), [point('a', 1)])).toMatch(
                /^<span>Fri 2 Jan 2026<\/span>/
            );
            expect(tooltip(build({series, intraday: true}), [point('a', 1)])).toMatch(
                /^<span>Fri 2 Jan 2026 00:00<\/span>/
            );
        });

        it('heads the tooltip with timeFormat, whether the data is intraday or not', () => {
            const series = [resolved({id: 'a'})],
                head = (timeFormat: TimeSeriesChartSpec['timeFormat'], intraday = false) =>
                    tooltip(build({spec: {timeFormat}, series, intraday}), [point('a', 1)]).split(
                        '<br/>'
                    )[0];
            expect(head('date')).toBe('<span>2026-01-02</span>');
            expect(head('date', true)).toBe('<span>2026-01-02</span>');
            expect(head({name: 'date', fmt: 'D MMM [<b>]YYYY'})).toBe(
                '<span>2 Jan &lt;b&gt;2026</span>'
            );
            expect(
                head((v, ctx) => `${ctx.target} ${ctx.dimension} ${new Date(v).getFullYear()}`)
            ).toBe('<span>tooltip x 2026</span>');
        });

        it('leaves time axis labels to Highcharts unless timeAxisFormat is set', () => {
            const time = new Date(2026, 0, 2).getTime();
            expect(build({}).xAxis[0].labels).toBeUndefined();
            expect(
                axisLabel(
                    build({spec: {timeAxisFormat: {name: 'date', fmt: 'MMM YY'}}}).xAxis[0],
                    time
                )
            ).toBe('Jan 26');
            expect(
                axisLabel(
                    build({spec: {timeAxisFormat: (v, ctx) => `${ctx.target} ${ctx.dimension}`}})
                        .xAxis[0],
                    time
                )
            ).toBe('axis x');
        });

        it('puts the first axis on each side of a pane on the plot edge', () => {
            const opts = build({
                spec: {
                    panes: [{id: 'main'}, {id: 'vol'}],
                    axes: [{id: 'a'}, {id: 'b'}, {id: 'c', side: 'left'}, {id: 'v', pane: 'vol'}]
                }
            });
            expect(opts.yAxis.map(it => [it.id, it.offset])).toEqual([
                ['a', 0],
                ['b', undefined],
                ['c', 0],
                ['v', 0]
            ]);
        });

        it('heads the rows of a later pane with its title in a shared tooltip', () => {
            const opts = build({
                    spec: {
                        panes: [
                            {id: 'main', title: 'Price'},
                            {id: 'vol', title: 'Volume'}
                        ]
                    },
                    series: [resolved({id: 'a'}), resolved({id: 'b'}, {pane: 'vol', axis: 'vol'})]
                }),
                rows = tooltip(opts, [point('a', 1), point('b', 2)]).split('<br/>');
            expect(rows.slice(1)).toEqual([
                expect.stringContaining('A: <b>1</b>'),
                expect.stringContaining('Volume'),
                expect.stringContaining('B: <b>2</b>')
            ]);
        });

        it('formats rebased tooltip values from the compare change', () => {
            const opts = build({series: [resolved({id: 'a'})]}),
                p = point('a', 120, {custom: {xhRebase: 'percent'}});
            p.change = 20;
            expect(tooltip(opts, [p])).toContain('A: <b>+20.00%</b>');
        });

        it('formats values as plain text for an unknown format name', () => {
            const opts = build({spec: {axes: [{id: 'main', format: 'bps'}]}});
            expect(axisLabel(opts.yAxis[0], 1234.5)).toBe('1234.5');
        });
    });

    describe('annotations', () => {
        it('draws value lines on their axis, or the first axis', () => {
            const opts = build({
                spec: {
                    panes: [{id: 'main'}, {id: 'dd'}],
                    valueLines: [
                        {value: 1, label: 'Target'},
                        {axis: 'dd', value: -0.1, color: 'negative', dashStyle: 'solid'}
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

        it('draws time bands and time markers on the time axis', () => {
            const opts = build({
                spec: {
                    timeBands: [{from: '2026-03-01', to: '2026-03-31', label: 'Q1 close'}],
                    timeMarkers: [{date: '2026-02-14', label: 'Rebalance', color: 'series2'}]
                }
            });
            expect(opts.xAxis[0].plotBands).toMatchObject([
                {
                    from: new Date(2026, 2, 1).getTime(),
                    to: new Date(2026, 2, 31).getTime(),
                    zIndex: 1,
                    label: {text: 'Q1 close'}
                }
            ]);
            expect(opts.xAxis[0].plotBands[0].color).toContain('var(--xh-gray)');
            expect(opts.xAxis[0].plotLines).toMatchObject([
                {
                    value: new Date(2026, 1, 14).getTime(),
                    color: 'var(--xh-chart-color-2)',
                    label: {text: 'Rebalance'}
                }
            ]);
        });
    });

    describe('chart options', () => {
        it('maps collapseGaps, crosshair and navigator, and leaves range buttons to Hoist', () => {
            const opts = build({
                spec: {
                    collapseGaps: false,
                    crosshair: {enabled: false},
                    rangePresets: ['ytd', {kind: 'relative', count: 3, unit: 'years'}]
                },
                showNavigator: true
            });
            expect(opts.xAxis[0].ordinal).toBe(false);
            expect(opts.xAxis[0].crosshair).toBe(false);
            expect(opts.navigator.enabled).toBe(true);
            expect(opts.rangeSelector).toEqual({enabled: false});
        });

        it('shows the legend by default only with more than one series', () => {
            expect(build({series: [resolved({id: 'a'})]}).legend.enabled).toBe(false);
            expect(build({series: [resolved({id: 'a'}), resolved({id: 'b'})]}).legend.enabled).toBe(
                true
            );
        });

        it('escapes the title and subtitle', () => {
            const opts = build({spec: {title: 'P&L', subtitle: '<script>'}});
            expect(opts.title.text).toBe('P&amp;L');
            expect(opts.subtitle.text).toBe('&lt;script&gt;');
        });

        it('merges highchartsConfig last, with axis objects applied to every axis', () => {
            const opts = build({
                spec: {
                    panes: [{id: 'main'}, {id: 'vol'}],
                    highchartsConfig: {
                        chart: {zooming: {type: 'xy'}},
                        yAxis: {gridLineWidth: 0},
                        navigator: {height: 20}
                    }
                }
            });
            expect(opts.chart.zooming.type).toBe('xy');
            expect(opts.yAxis.map(it => it.gridLineWidth)).toEqual([0, 0]);
            expect(opts.yAxis[1].id).toBe('vol');
            expect(opts.navigator).toMatchObject({enabled: false, height: 20});
        });

        it('merges an xAxis array by index, keeping the built time axis', () => {
            const opts = build({
                spec: {
                    timeMarkers: [{date: '2026-02-14'}],
                    highchartsConfig: {xAxis: [{tickPixelInterval: 200}]}
                }
            });
            expect(opts.xAxis).toHaveLength(1);
            expect(opts.xAxis[0]).toMatchObject({ordinal: true, tickPixelInterval: 200});
            expect(opts.xAxis[0].plotLines).toHaveLength(1);
        });
    });
});

//------------------
// Test support
//------------------
function resolved(
    spec: Partial<TimeSeriesSpec> & {id: string},
    over: Partial<ResolvedTimeSeries> = {}
): ResolvedTimeSeries {
    return {
        id: spec.id,
        templateId: spec.id,
        splitValue: null,
        name: spec.id.toUpperCase(),
        spec: {field: spec.id, ...spec} as TimeSeriesSpec,
        pane: 'main',
        axis: spec.axis ?? 'main',
        color: 'var(--xh-chart-color-1)',
        linkedTo: null,
        hidden: false,
        ...over
    };
}

function input(over: Partial<TimeSeriesBuildInput> = {}): TimeSeriesBuildInput {
    return {
        spec: {timeField: 'date', series: []} as Partial<TimeSeriesChartSpec>,
        series: [],
        points: {},
        extent: null,
        intraday: false,
        rebase: null,
        showNavigator: false,
        ...over
    };
}

function build(over: Partial<TimeSeriesBuildInput>) {
    return buildTimeSeriesOptions(input(over)) as any;
}

function axisLabel(axis: any, value: number, liveAxis: any = {series: []}) {
    return axis.labels.formatter.call({value, axis: liveAxis});
}

function point(seriesId: string, y: number, options: any = {}): any {
    return {
        y,
        color: 'blue',
        series: {name: seriesId.toUpperCase(), options: {id: seriesId, ...options}}
    };
}

function tooltip(opts: any, points: any[]): string {
    return opts.tooltip.formatter.call({x: new Date(2026, 0, 2).getTime(), points});
}
