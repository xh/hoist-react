/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {
    type TimeSeriesChartSpec,
    validateTimeSeriesChartSpec
} from '@xh/hoist/cmp/chart/impl/TimeSeriesChartSpec';
import {describe, expect, it} from 'vitest';

// The model runs the validator on every definition it takes, and a host can run it on a stored or
// generated spec before it builds a chart. Its messages are path-prefixed so a host can point at
// the bad key.
describe('validateTimeSeriesChartSpec', () => {
    const fields = [
        {name: 'date', type: 'localDate'},
        {name: 'nav', type: 'number'},
        {name: 'symbol', type: 'string'}
    ];

    it('accepts a valid spec', () => {
        const spec: TimeSeriesChartSpec = {
            timeField: 'date',
            panes: [{id: 'main', size: 3}, {id: 'dd'}],
            axes: [{id: 'perf', format: {name: 'percent', precision: 1}}],
            series: [
                {id: 'fund', field: 'nav', axis: 'perf'},
                {id: 'peers', field: 'nav', splitBy: 'symbol', pane: 'dd', format: 'millions'}
            ],
            rebase: 'percent',
            rebaseFrom: '2026-01-02',
            range: 'ytd',
            rangePresets: ['mtd', {kind: 'relative', count: 3, unit: 'years'}, 'all'],
            valueLines: [{axis: 'dd', value: 0}],
            timeBands: [{from: '2026-03-01', to: '2026-03-31'}],
            timeMarkers: [{date: '2026-02-14', label: 'Rebalance'}]
        };
        expect(validateTimeSeriesChartSpec(spec, {fields})).toEqual([]);
    });

    it('reports unknown keys at every level', () => {
        const problems = validateTimeSeriesChartSpec({
            timeField: 'date',
            series: [{id: 'a', field: 'nav', colour: 'red'}],
            legend: {enabled: true, side: 'top'},
            zoom: true
        } as any);
        expect(problems).toEqual(
            expect.arrayContaining([
                'zoom: unknown key',
                'legend.side: unknown key',
                'series[0].colour: unknown key'
            ])
        );
    });

    it('reports unknown fields when fields are given', () => {
        const problems = validateTimeSeriesChartSpec(
            {timeField: 'date', series: [{id: 'a', field: 'navv', splitBy: 'sym'}]},
            {fields}
        );
        expect(problems).toEqual([
            "series[0].field: unknown field 'navv'",
            "series[0].splitBy: unknown field 'sym'"
        ]);
    });

    it('reports a field of the wrong type', () => {
        const problems = validateTimeSeriesChartSpec(
            {timeField: 'symbol', series: [{id: 'a', field: 'symbol'}]},
            {fields}
        );
        expect(problems).toHaveLength(2);
        expect(problems[0]).toMatch(/^timeField: field 'symbol' has type 'string'/);
        expect(problems[1]).toMatch(/^series\[0\]\.field: field 'symbol' has type 'string'/);
    });

    it('reports bad pane and axis references', () => {
        const problems = validateTimeSeriesChartSpec({
            timeField: 'date',
            panes: [{id: 'main'}],
            axes: [{id: 'perf', pane: 'lower'}],
            series: [{id: 'a', field: 'nav', pane: 'upper', axis: 'vol'}],
            valueLines: [{axis: 'risk', value: 1}]
        });
        expect(problems).toEqual([
            "axes[0].pane: unknown pane 'lower'",
            "series[0].pane: unknown pane 'upper'",
            "series[0].axis: unknown axis 'vol'",
            "valueLines[0].axis: unknown axis 'risk'"
        ]);
    });

    it('accepts the axis that each pane gets by default', () => {
        const problems = validateTimeSeriesChartSpec({
            timeField: 'date',
            panes: [{id: 'main'}, {id: 'vol'}],
            series: [{id: 'a', field: 'nav', axis: 'vol'}]
        });
        expect(problems).toEqual([]);
    });

    it('reports duplicate and malformed ids', () => {
        const problems = validateTimeSeriesChartSpec({
            timeField: 'date',
            panes: [{id: 'p'}, {id: 'p'}],
            series: [
                {id: 'a', field: 'nav'},
                {id: 'a', field: 'nav'},
                {id: 'b|c', field: 'nav'},
                {field: 'nav'} as any
            ]
        });
        expect(problems).toEqual([
            "panes[1].id: duplicate id 'p'",
            "series[1].id: duplicate id 'a'",
            "series[2].id: must not contain '|'",
            'series[3].id: is required'
        ]);
    });

    it('takes a date format or a function as a time format, and reports a number format', () => {
        const check = (spec: Partial<TimeSeriesChartSpec>) =>
            validateTimeSeriesChartSpec({timeField: 'date', series: [], ...spec});
        expect(
            check({timeFormat: 'dateTime', timeAxisFormat: {name: 'date', fmt: 'MMM YY'}})
        ).toEqual([]);
        expect(check({timeFormat: v => String(v), timeAxisFormat: v => String(v)})).toEqual([]);
        expect(check({timeFormat: 'millions', timeAxisFormat: {name: 'percent'}})).toEqual([
            expect.stringMatching(/^timeFormat: 'millions' is not a date format/),
            expect.stringMatching(/^timeAxisFormat\.name: 'percent' is not a date format/)
        ]);
    });

    it('reports a date format, at the series and the axis', () => {
        const problems = validateTimeSeriesChartSpec({
            timeField: 'date',
            axes: [{id: 'x', format: 'dateTime'}],
            series: [{id: 'a', field: 'nav', format: {name: 'date', fmt: 'MMM D'}}]
        });
        expect(problems).toEqual([
            expect.stringMatching(/^axes\[0\]\.format: 'dateTime' is not a number format/),
            expect.stringMatching(/^series\[0\]\.format\.name: 'date' is not a number format/)
        ]);
    });

    it('reports bad format references, at the series and the axis', () => {
        const problems = validateTimeSeriesChartSpec({
            timeField: 'date',
            axes: [{id: 'x', format: {name: 'millions', fmt: 'YYYY'}}],
            series: [{id: 'a', field: 'nav', format: 'bps'}]
        });
        expect(problems).toEqual([
            expect.stringMatching(/^axes\[0\]\.format\.fmt: not an option of 'millions'/),
            expect.stringMatching(/^series\[0\]\.format: unknown format 'bps'/)
        ]);
    });

    it('accepts a function format in code', () => {
        const problems = validateTimeSeriesChartSpec({
            timeField: 'date',
            series: [{id: 'a', field: 'nav', format: v => `${v} bps`}]
        });
        expect(problems).toEqual([]);
    });

    it('reports bad ranges, presets, rebase and colors', () => {
        const problems = validateTimeSeriesChartSpec({
            timeField: 'date',
            series: [{id: 'a', field: 'nav', color: 'red" onload="x'}],
            rebase: 'value' as any,
            range: 'lastWeek',
            rangePresets: ['ytd', {kind: 'relative', count: 0, unit: 'years'}]
        });
        expect(problems).toEqual([
            `series[0].color: invalid color 'red" onload="x'`,
            "rebase: must be one of 'percent', 'index100'",
            'range: invalid range "lastWeek"',
            'rangePresets[1]: invalid range preset {"kind":"relative","count":0,"unit":"years"}'
        ]);
    });

    it('reports a linkedTo that names no series it can follow', () => {
        const series = [
            {id: 'px', field: 'nav', splitBy: 'symbol'},
            {id: 'vol', field: 'nav', splitBy: 'symbol', linkedTo: 'px'},
            {id: 'a', field: 'nav', linkedTo: 'px'},
            {id: 'b', field: 'nav', linkedTo: 'vol'},
            {id: 'c', field: 'nav', linkedTo: 'c'},
            {id: 'd', field: 'nav', linkedTo: 'nope'}
        ];
        expect(validateTimeSeriesChartSpec({timeField: 'date', series}, {fields})).toEqual([
            "series[2].linkedTo: series 'px' splits by 'symbol' - split this series by it too",
            "series[3].linkedTo: series 'vol' is itself linked",
            'series[4].linkedTo: must name another series',
            "series[5].linkedTo: unknown series 'nope'"
        ]);
    });

    it('reports any highchartsConfig when a host disallows it', () => {
        const spec: TimeSeriesChartSpec = {
            timeField: 'date',
            series: [{id: 'nav', field: 'nav', highchartsConfig: {dataLabels: {useHTML: true}}}],
            highchartsConfig: {exporting: {url: 'https://example.com'}}
        };
        expect(validateTimeSeriesChartSpec(spec)).toEqual([]);
        expect(validateTimeSeriesChartSpec(spec, {allowHighchartsConfig: false})).toEqual([
            'series[0].highchartsConfig: not allowed - it can set any Highcharts option',
            'highchartsConfig: not allowed - it can set any Highcharts option'
        ]);
    });

    it('reports splitColors without splitBy, with colorBy sign, or with a bad color', () => {
        const problems = validateTimeSeriesChartSpec({
            timeField: 'date',
            series: [
                {id: 'a', field: 'nav', splitColors: {SPX: 'series1'}},
                {
                    id: 'b',
                    field: 'nav',
                    splitBy: 'symbol',
                    colorBy: 'sign',
                    splitColors: {SPX: 'red'}
                },
                {id: 'c', field: 'nav', splitBy: 'symbol', splitColors: {SPX: 'url(x)"'}}
            ]
        });
        expect(problems).toEqual([
            'series[0].splitColors: applies only with splitBy',
            "series[1].splitColors: not used with colorBy 'sign'",
            `series[2].splitColors.SPX: invalid color 'url(x)"'`
        ]);
    });

    it('requires timeField and series', () => {
        expect(validateTimeSeriesChartSpec({} as any)).toEqual([
            'timeField: is required',
            'series: is required'
        ]);
    });
});
