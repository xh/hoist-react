/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {describe, expect, it} from 'vitest';
import {resolveXAxisType, validateXYChartSpec, type XYChartSpec} from './XYChartSpec';

// An XY spec can come from a stored document or a generated config, so validation must report
// each problem by path, and never throw. These tests pin the XY rules: the x axis type and the
// format it takes, and the keys that apply to only some series types.
describe('validateXYChartSpec', () => {
    const fields = [
        {name: 'vol', type: 'number'},
        {name: 'ret', type: 'number'},
        {name: 'aum', type: 'number'},
        {name: 'day', type: 'localDate'},
        {name: 'name', type: 'string'},
        {name: 'sector', type: 'string'}
    ];

    const check = (spec: Partial<XYChartSpec>) =>
        validateXYChartSpec({xField: 'vol', series: [], ...spec} as XYChartSpec, {fields});

    it('accepts a full spec', () => {
        const spec: XYChartSpec = {
            title: 'Risk and return',
            tooltip: {mode: 'single'},
            xField: 'vol',
            xAxis: {title: 'Volatility', format: 'percent', type: 'logarithmic', min: 0.01},
            labelField: 'name',
            axes: [{id: 'ret', format: {name: 'percent', precision: 1}}],
            series: [
                {id: 'funds', field: 'ret', splitBy: 'sector', showLabels: true},
                {
                    id: 'size',
                    type: 'bubble',
                    field: 'ret',
                    sizeField: 'aum',
                    sizeFormat: 'millions'
                },
                {id: 'frontier', type: 'spline', field: 'ret', lineWidth: 2, dashStyle: 'dash'}
            ],
            valueLines: [{value: 0, label: 'Zero'}],
            xLines: [{value: 0.2, label: 'Limit'}]
        };
        expect(validateXYChartSpec(spec, {fields})).toEqual([]);
    });

    it('reports a shared tooltip, since a tooltip shows one point', () => {
        expect(check({tooltip: {mode: 'shared'}})).toEqual([
            "tooltip.mode: must be 'single' in an XY chart"
        ]);
    });

    it('reports a bound at or below zero on a log axis', () => {
        expect(
            check({
                xAxis: {type: 'logarithmic', min: 0, max: 10},
                axes: [
                    {id: 'ret', type: 'logarithmic', min: 1, max: -1},
                    {id: 'lin', min: -1}
                ]
            })
        ).toEqual(['xAxis.min: must be greater than 0', 'axes[0].max: must be greater than 0']);
    });

    it('defaults the x axis type from the field type', () => {
        expect(resolveXAxisType(null, 'localDate')).toBe('datetime');
        expect(resolveXAxisType(null, 'date')).toBe('datetime');
        expect(resolveXAxisType(null, 'number')).toBe('linear');
        expect(resolveXAxisType(null, null)).toBe('linear');
        expect(resolveXAxisType({type: 'datetime'}, 'number')).toBe('datetime');
    });

    it('takes a date format on a datetime axis and a number format otherwise', () => {
        expect(check({xField: 'day', xAxis: {format: {name: 'date', fmt: 'MMM YY'}}})).toEqual([]);
        expect(check({xField: 'day', xAxis: {format: 'percent'}})).toEqual([
            expect.stringMatching(/^xAxis\.format: 'percent' is not a date format/)
        ]);
        expect(check({xAxis: {format: 'date'}})).toEqual([
            expect.stringMatching(/^xAxis\.format: 'date' is not a number format/)
        ]);
        // An epoch ms field states its type, and then takes a date format.
        expect(check({xAxis: {type: 'datetime', format: 'dateTime'}})).toEqual([]);
    });

    it('takes x values as numbers, or as ISO dates on a datetime axis', () => {
        expect(
            check({
                xField: 'day',
                xAxis: {min: '2026-01-01', max: Date.UTC(2026, 5, 1)},
                xLines: [{value: '2026-03-31T16:00:00', label: 'Q1'}]
            })
        ).toEqual([]);
        expect(check({xField: 'day', xLines: [{value: 'soon'}]})).toEqual([
            "xLines[0].value: invalid date 'soon'"
        ]);
        expect(check({xAxis: {min: '2026-01-01'}, xLines: [{} as any]})).toEqual([
            'xAxis.min: must be a number',
            'xLines[0].value: is required'
        ]);
    });

    it('requires a sizeField for a bubble, and reports bubble keys on other types', () => {
        expect(
            check({
                series: [
                    {id: 'a', type: 'bubble', field: 'ret'},
                    {id: 'b', field: 'ret', sizeField: 'aum', sizeFormat: 'number'}
                ]
            })
        ).toEqual([
            'series[0].sizeField: is required for a bubble',
            'series[1].sizeField: applies to bubble series only',
            'series[1].sizeFormat: applies to bubble series only'
        ]);
    });

    it('reports line keys on a scatter, and a marker radius on a bubble', () => {
        expect(
            check({
                series: [
                    {id: 'a', field: 'ret', lineWidth: 2, dashStyle: 'dot'},
                    {id: 'b', type: 'bubble', field: 'ret', sizeField: 'aum', marker: {radius: 4}}
                ]
            })
        ).toEqual([
            'series[0].lineWidth: applies to line and spline series only',
            'series[0].dashStyle: applies to line and spline series only',
            'series[1].marker.radius: not used by a bubble, which sizes its points'
        ]);
    });

    it('reports labels without a labelField, and fields of the wrong type', () => {
        expect(
            check({
                xField: 'name',
                series: [
                    {id: 'a', field: 'sector', showLabels: true, marker: {symbol: 'star' as any}}
                ]
            })
        ).toEqual([
            "xField: field 'name' has type 'string', expected number or int or date or localDate or auto",
            "series[0].field: field 'sector' has type 'string', expected number or int or auto",
            expect.stringMatching(/^series\[0\]\.marker\.symbol: must be one of 'circle'/),
            'series[0].showLabels: needs the chart to set labelField'
        ]);
    });

    it('takes splitColors with splitBy, and reports it without', () => {
        expect(
            check({
                series: [{id: 'a', field: 'ret', splitBy: 'sector', splitColors: {Tech: 'series3'}}]
            })
        ).toEqual([]);
        expect(check({series: [{id: 'a', field: 'ret', splitColors: {Tech: 'series3'}}]})).toEqual([
            'series[0].splitColors: applies only with splitBy'
        ]);
    });

    it('reports unknown keys and a missing xField', () => {
        expect(validateXYChartSpec({series: [], categoryField: 'x'} as any, {fields})).toEqual([
            'categoryField: unknown key',
            'xField: is required'
        ]);
    });
});
