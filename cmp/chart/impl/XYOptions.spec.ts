/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {ResolvedXYSeries, XYSeriesSpec} from '@xh/hoist/cmp/chart';
import {describe, expect, it} from 'vitest';
import type {XYChartSpec} from './XYChartSpec';
import {
    buildXYOptions,
    buildXYSeries,
    resolveXYSeriesLayout,
    type XYBuildInput,
    type XYPoint
} from './XYOptions';

// The spec-to-options translation is pure, so these tests pin the Highcharts options an XY spec
// produces without a browser. They do not test Highcharts itself.
describe('XYOptions', () => {
    describe('series', () => {
        it('sends points as plain arrays, with the size third for a bubble', () => {
            const [scatter, bubble] = buildXYSeries(
                input({
                    series: [resolved({id: 'a'}), resolved({id: 'b', type: 'bubble'})],
                    points: {
                        a: [pt(1, 2), pt(3, 4)],
                        b: [{x: 1, y: 2, size: 30, recordId: 1}]
                    }
                })
            );
            expect(scatter).toMatchObject({
                type: 'scatter',
                opacity: 0.8,
                data: [
                    [1, 2],
                    [3, 4]
                ]
            });
            expect(bubble).toMatchObject({type: 'bubble', data: [[1, 2, 30]]});
        });

        it('draws circles by default, and takes a symbol and radius', () => {
            const [a, b, c] = buildXYSeries(
                input({
                    series: [
                        resolved({id: 'a'}),
                        resolved({id: 'b', marker: {symbol: 'diamond', radius: 6}}),
                        resolved({id: 'c', type: 'bubble', marker: {radius: 6}})
                    ]
                })
            );
            expect(a.marker).toEqual({symbol: 'circle'});
            expect(b.marker).toEqual({symbol: 'diamond', radius: 6});
            // A bubble sizes its points by field.
            expect(c.marker).toEqual({symbol: 'circle'});
        });

        it('passes line width and dash style to lines only', () => {
            const [line, scatter] = buildXYSeries(
                input({
                    series: [
                        resolved({id: 'a', type: 'spline', lineWidth: 3, dashStyle: 'dash'}),
                        resolved({id: 'b', lineWidth: 3, dashStyle: 'dash'})
                    ]
                })
            );
            expect(line).toMatchObject({lineWidth: 3, dashStyle: 'Dash'});
            expect(scatter).not.toHaveProperty('lineWidth');
            expect(scatter).not.toHaveProperty('dashStyle');
        });

        it('labels points from the label field of their record, escaped', () => {
            const records = {a: [{data: {name: 'R&D <b>'}}]},
                [s] = buildXYSeries(
                    input({
                        spec: {labelField: 'name'},
                        series: [resolved({id: 'a', showLabels: true})],
                        handlers: {getRecord: (id, idx) => records[id][idx] as any}
                    })
                );
            const label = s.dataLabels.formatter.call({series: {options: {id: 'a'}}, index: 0});
            expect(label).toBe('R&amp;D &lt;b&gt;');
        });

        it('falls back to scatter for an unknown type, on the first axis', () => {
            expect(resolveXYSeriesLayout({type: 'pie' as any}, [{id: 'm'}])).toEqual({
                type: 'scatter',
                axis: 'm'
            });
        });
    });

    describe('axes', () => {
        it('zooms on both axes', () => {
            expect(build({}).chart.zooming).toEqual({type: 'xy'});
        });

        it('titles the axes from their fields by default', () => {
            const opts = build({
                spec: {xField: 'vol'},
                series: [resolved({id: 'a', field: 'ret'}), resolved({id: 'b', field: 'ret'})],
                fieldName: f => f.toUpperCase()
            });
            expect(opts.xAxis[0].title.text).toBe('VOL');
            expect(opts.yAxis[0].title.text).toBe('RET');
            expect(build({spec: {xAxis: {title: 'A & B'}}}).xAxis[0].title.text).toBe('A &amp; B');
        });

        it('reads ISO dates as epoch ms on a datetime axis', () => {
            const opts = build({
                xType: 'datetime',
                spec: {
                    xAxis: {min: '2026-01-02'},
                    xLines: [{value: '2026-03-31', label: 'Q1'}]
                }
            });
            expect(opts.xAxis[0]).toMatchObject({
                type: 'datetime',
                min: new Date(2026, 0, 2).getTime()
            });
            expect(opts.xAxis[0].plotLines[0]).toMatchObject({
                value: new Date(2026, 2, 31).getTime(),
                label: {text: 'Q1'}
            });
        });

        it('drops a bound at or below zero from a log axis, which Highcharts cannot draw', () => {
            const opts = build({
                xType: 'logarithmic',
                spec: {
                    xAxis: {type: 'logarithmic', min: 0, max: 10},
                    axes: [
                        {id: 'log', type: 'logarithmic', min: -1, max: 5},
                        {id: 'lin', min: -1}
                    ]
                }
            });
            expect(opts.xAxis[0]).toMatchObject({min: null, max: 10});
            expect(opts.yAxis.map(it => [it.min, it.max])).toEqual([
                [null, 5],
                [-1, null]
            ]);
        });

        it('formats x labels with the x format, and leaves them to Highcharts without one', () => {
            expect(build({}).xAxis[0].labels).toBeUndefined();
            const fmt = build({spec: {xAxis: {format: (v, ctx) => `${v} ${ctx.dimension}`}}})
                .xAxis[0].labels.formatter;
            expect(fmt.call({value: 5})).toBe('5 x');
        });
    });

    describe('tooltip', () => {
        const record = {data: {name: 'Fund <A>'}};

        it('heads a point with its label, then rows for x, y and size', () => {
            const opts = build({
                spec: {
                    xField: 'vol',
                    labelField: 'name',
                    xAxis: {format: {name: 'percent', precision: 0}}
                },
                series: [resolved({id: 'a', type: 'bubble', field: 'ret', sizeField: 'aum'})],
                fieldName: f => ({vol: 'Volatility', ret: 'Return', aum: 'AUM'})[f],
                handlers: {getRecord: () => record as any}
            });
            expect(tooltip(opts, {x: 0.25, y: 12, z: 3000})).toEqual([
                '<span style="color:red">●</span> <b>Fund &lt;A&gt;</b> <span style="opacity:0.7">A</span>',
                'Volatility: <b>25%</b>',
                'Return: <b>12</b>',
                'AUM: <b>3,000</b>'
            ]);
        });

        it('heads a point with its series name when it has no label', () => {
            const opts = build({series: [resolved({id: 'a', field: 'ret'})]});
            expect(tooltip(opts, {x: 1, y: 2})[0]).toBe(
                '<span style="color:red">●</span> <b>A</b>'
            );
        });

        it('formats a date x with the time series default, with times for intraday data', () => {
            const series = [resolved({id: 'a', field: 'ret'})],
                x = new Date(2026, 0, 2, 9, 30).getTime();
            expect(tooltip(build({xType: 'datetime', series}), {x, y: 1})[1]).toBe(
                'x: <b>Fri 2 Jan 2026</b>'
            );
            expect(tooltip(build({xType: 'datetime', intraday: true, series}), {x, y: 1})[1]).toBe(
                'x: <b>Fri 2 Jan 2026 09:30</b>'
            );
        });

        it('passes the dimension of each value to a format function', () => {
            const fmt = (v, ctx) => `${ctx.dimension}:${ctx.target}`,
                opts = build({
                    spec: {xAxis: {format: fmt}},
                    series: [
                        resolved({
                            id: 'a',
                            type: 'bubble',
                            field: 'ret',
                            sizeField: 'aum',
                            format: fmt,
                            sizeFormat: fmt
                        })
                    ]
                });
            expect(tooltip(opts, {x: 1, y: 2, z: 3}).slice(1)).toEqual([
                'x: <b>x:tooltip</b>',
                'ret: <b>y:tooltip</b>',
                'aum: <b>size:tooltip</b>'
            ]);
        });

        it('shows one point at a time', () => {
            expect(build({}).tooltip.shared).toBe(false);
        });
    });
});

//------------------
// Test support
//------------------
function resolved(spec: Partial<XYSeriesSpec> & {id: string}): ResolvedXYSeries {
    return {
        id: spec.id,
        templateId: spec.id,
        splitValue: null,
        name: spec.id.toUpperCase(),
        spec: {field: spec.id, ...spec} as XYSeriesSpec,
        type: spec.type ?? 'scatter',
        axis: 'main',
        color: 'red',
        linkedTo: null,
        hidden: false
    };
}

function pt(x: number, y: number): XYPoint {
    return {x, y, recordId: x};
}

function input(over: Partial<XYBuildInput> = {}): XYBuildInput {
    return {
        spec: {xField: 'x', series: []} as Partial<XYChartSpec>,
        series: [],
        points: {},
        xType: 'linear',
        ...over,
        ...(over.spec ? {spec: {xField: 'x', series: [], ...over.spec}} : {})
    };
}

function build(over: Partial<XYBuildInput>) {
    return buildXYOptions(input(over)) as any;
}

function tooltip(opts: any, point: {x: number; y: number; z?: number}): string[] {
    const p = {...point, index: 0, color: 'red', series: {name: 'A', options: {id: 'a'}}};
    return opts.tooltip.formatter.call({point: p}).split('<br/>');
}
