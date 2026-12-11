/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {
    type CategoryChartSpec,
    validateCategoryChartSpec
} from '@xh/hoist/cmp/chart/impl/CategoryChartSpec';
import {describe, expect, it} from 'vitest';

// The model runs the validator on every definition it takes, and a host can run it on a stored or
// generated spec before it builds a chart. Its messages are path-prefixed so a host can point at
// the bad key.
describe('validateCategoryChartSpec', () => {
    const fields = [
        {name: 'sector', type: 'string'},
        {name: 'fund', type: 'string'},
        {name: 'pnl', type: 'number'},
        {name: 'ret', type: 'number'},
        {name: 'isTotal', type: 'bool'}
    ];

    it('accepts a valid spec', () => {
        const spec: CategoryChartSpec = {
            title: 'P&L by sector',
            categoryField: 'sector',
            categoryTitle: 'Sector',
            type: 'column',
            axes: [
                {id: 'pnl', format: 'millions'},
                {id: 'ret', side: 'right', format: {name: 'percent', precision: 1}}
            ],
            series: [
                {id: 'pnl', field: 'pnl', axis: 'pnl', splitBy: 'fund', colorBy: 'sign'},
                {id: 'ret', field: 'ret', axis: 'ret', type: 'line', dashStyle: 'dash'}
            ],
            stacking: 'normal',
            valueLines: [{axis: 'pnl', value: 0, label: 'Flat'}],
            legend: {position: 'top'},
            tooltip: {mode: 'single'}
        };
        expect(validateCategoryChartSpec(spec, {fields})).toEqual([]);
    });

    it('accepts the default axis when no axes are declared', () => {
        const problems = validateCategoryChartSpec({
            categoryField: 'sector',
            series: [{id: 'a', field: 'pnl', axis: 'main'}],
            valueLines: [{axis: 'main', value: 1}]
        });
        expect(problems).toEqual([]);
    });

    it('reports unknown keys at every level', () => {
        const problems = validateCategoryChartSpec({
            categoryField: 'sector',
            series: [{id: 'a', field: 'pnl', colour: 'red'}],
            axes: [{id: 'x', pane: 'main'}],
            inverted: true
        } as any);
        expect(problems).toEqual(
            expect.arrayContaining([
                'inverted: unknown key',
                'axes[0].pane: unknown key',
                'series[0].colour: unknown key'
            ])
        );
    });

    it('reports unknown fields when fields are given', () => {
        const problems = validateCategoryChartSpec(
            {categoryField: 'sectr', series: [{id: 'a', field: 'pnll', splitBy: 'fnd'}]},
            {fields}
        );
        expect(problems).toEqual([
            "categoryField: unknown field 'sectr'",
            "series[0].field: unknown field 'pnll'",
            "series[0].splitBy: unknown field 'fnd'"
        ]);
    });

    it('reports a value field of the wrong type', () => {
        const problems = validateCategoryChartSpec(
            {categoryField: 'sector', series: [{id: 'a', field: 'fund'}]},
            {fields}
        );
        expect(problems).toHaveLength(1);
        expect(problems[0]).toMatch(/^series\[0\]\.field: field 'fund' has type 'string'/);
    });

    it('reports bad axis references', () => {
        const problems = validateCategoryChartSpec({
            categoryField: 'sector',
            axes: [{id: 'pnl'}],
            series: [{id: 'a', field: 'pnl', axis: 'main'}],
            valueLines: [{axis: 'risk', value: 1}]
        });
        expect(problems).toEqual([
            "series[0].axis: unknown axis 'main'",
            "valueLines[0].axis: unknown axis 'risk'"
        ]);
    });

    it('reports duplicate and malformed ids', () => {
        const problems = validateCategoryChartSpec({
            categoryField: 'sector',
            axes: [{id: 'x'}, {id: 'x'}],
            series: [
                {id: 'a', field: 'pnl'},
                {id: 'a', field: 'pnl'},
                {id: 'b|c', field: 'pnl'},
                {field: 'pnl'} as any
            ]
        });
        expect(problems).toEqual([
            "axes[1].id: duplicate id 'x'",
            "series[1].id: duplicate id 'a'",
            "series[2].id: must not contain '|'",
            'series[3].id: is required'
        ]);
    });

    it('reports a pie with several series, a split, or a series type', () => {
        const problems = validateCategoryChartSpec({
            categoryField: 'sector',
            type: 'pie',
            series: [
                {id: 'a', field: 'pnl', splitBy: 'fund'},
                {id: 'b', field: 'pnl', type: 'line'}
            ]
        });
        expect(problems).toEqual([
            'series: a pie chart takes exactly one series',
            'series[0].splitBy: not supported in a pie chart',
            'series[1].type: not supported in a pie chart'
        ]);
    });

    it('reports a series type of bar or pie', () => {
        const problems = validateCategoryChartSpec({
            categoryField: 'sector',
            series: [
                {id: 'a', field: 'pnl', type: 'bar' as any},
                {id: 'b', field: 'pnl', type: 'pie' as any}
            ]
        });
        const msg = "must be one of 'column', 'line', 'spline', 'area', 'areaspline', 'waterfall'";
        expect(problems).toEqual([`series[0].type: ${msg}`, `series[1].type: ${msg}`]);
    });

    it('takes a date format as a category format, and reports a number format or a function', () => {
        const check = (categoryFormat: any) =>
            validateCategoryChartSpec({categoryField: 'sector', series: [], categoryFormat});
        expect(check({name: 'date', fmt: 'MMM YYYY'})).toEqual([]);
        expect(check('millions')).toEqual([
            expect.stringMatching(/^categoryFormat: 'millions' is not a date format/)
        ]);
        expect(check((v: any) => String(v))).toEqual([
            'categoryFormat: must be a format reference'
        ]);
    });

    it('reports a date format, at the series and the axis', () => {
        const problems = validateCategoryChartSpec({
            categoryField: 'sector',
            axes: [{id: 'x', format: 'dateTime'}],
            series: [{id: 'a', field: 'pnl', format: {name: 'date', fmt: 'MMM D'}}]
        });
        expect(problems).toEqual([
            expect.stringMatching(/^axes\[0\]\.format: 'dateTime' is not a number format/),
            expect.stringMatching(/^series\[0\]\.format\.name: 'date' is not a number format/)
        ]);
    });

    it('reports bad format references, at the series and the axis', () => {
        const problems = validateCategoryChartSpec({
            categoryField: 'sector',
            axes: [{id: 'x', format: {name: 'millions', fmt: 'YYYY'}}],
            series: [{id: 'a', field: 'pnl', format: 'bps'}]
        });
        expect(problems).toEqual([
            expect.stringMatching(/^axes\[0\]\.format\.fmt: not an option of 'millions'/),
            expect.stringMatching(/^series\[0\]\.format: unknown format 'bps'/)
        ]);
    });

    it('accepts waterfall sum fields on a waterfall series only', () => {
        const waterfall = validateCategoryChartSpec(
            {
                categoryField: 'sector',
                type: 'waterfall',
                series: [{id: 'a', field: 'pnl', sumField: 'isTotal'}]
            },
            {fields}
        );
        expect(waterfall).toEqual([]);

        const column = validateCategoryChartSpec(
            {
                categoryField: 'sector',
                series: [{id: 'a', field: 'pnl', intermediateSumField: 'isTotal'}]
            },
            {fields}
        );
        expect(column).toEqual([
            'series[0].intermediateSumField: applies to waterfall series only'
        ]);
    });

    it('reports any highchartsConfig when a host disallows it', () => {
        const spec: CategoryChartSpec = {
            categoryField: 'sector',
            series: [{id: 'a', field: 'pnl', highchartsConfig: {borderWidth: 2}}],
            highchartsConfig: {chart: {inverted: true}}
        };
        expect(validateCategoryChartSpec(spec)).toEqual([]);
        expect(validateCategoryChartSpec(spec, {allowHighchartsConfig: false})).toEqual([
            'series[0].highchartsConfig: not allowed - it can set any Highcharts option',
            'highchartsConfig: not allowed - it can set any Highcharts option'
        ]);
    });

    it('accepts sum fields on a split waterfall, but not the split or value field', () => {
        const split = validateCategoryChartSpec(
            {
                categoryField: 'sector',
                type: 'waterfall',
                series: [{id: 'a', field: 'pnl', splitBy: 'fund', sumField: 'isTotal'}]
            },
            {fields}
        );
        expect(split).toEqual([]);

        const same = validateCategoryChartSpec({
            categoryField: 'sector',
            type: 'waterfall',
            series: [
                {id: 'a', field: 'pnl', splitBy: 'fund', sumField: 'fund'},
                {id: 'b', field: 'pnl', intermediateSumField: 'pnl'}
            ]
        });
        expect(same).toEqual([
            "series[0].sumField: must differ from the series' field and splitBy",
            "series[1].intermediateSumField: must differ from the series' field and splitBy"
        ]);
    });

    it('reports a log axis that holds a waterfall or a percent stack', () => {
        const check = (spec: Partial<CategoryChartSpec>) =>
            validateCategoryChartSpec({
                categoryField: 'sector',
                axes: [
                    {id: 'pnl', type: 'logarithmic'},
                    {id: 'ret', type: 'logarithmic'}
                ],
                series: [
                    {id: 'pnl', field: 'pnl', axis: 'pnl'},
                    {id: 'ret', field: 'ret', axis: 'ret', type: 'line'}
                ],
                ...spec
            });
        expect(check({})).toEqual([]);
        expect(check({stacking: 'normal'})).toEqual([]);
        expect(check({stacking: 'percent'})).toEqual([
            'axes[0].type: a logarithmic axis cannot draw a waterfall or a percent stack'
        ]);
        expect(check({type: 'waterfall'})).toEqual([
            'axes[0].type: a logarithmic axis cannot draw a waterfall or a percent stack'
        ]);
    });

    it('reports a bad chart type, stacking and colors', () => {
        const problems = validateCategoryChartSpec({
            categoryField: 'sector',
            type: 'donut' as any,
            stacking: 'stream' as any,
            series: [{id: 'a', field: 'pnl', color: 'red" onload="x'}]
        });
        expect(problems).toEqual([
            "type: must be one of 'column', 'bar', 'line', 'spline', 'area', 'areaspline', 'pie', 'waterfall'",
            `series[0].color: invalid color 'red" onload="x'`,
            "stacking: must be one of 'normal', 'percent'"
        ]);
    });

    it('reports split and category colors that are bad, or set where they do not apply', () => {
        const problems = validateCategoryChartSpec({
            categoryField: 'sector',
            categoryColors: {Tech: 'series2'},
            series: [
                {id: 'a', field: 'pnl', splitColors: {Alpha: 'series1'}},
                {id: 'b', field: 'pnl', splitBy: 'fund', splitColors: {Alpha: 'series11'}},
                {
                    id: 'c',
                    field: 'pnl',
                    splitBy: 'fund',
                    colorBy: 'sign',
                    splitColors: {Alpha: 'red'}
                }
            ]
        });
        expect(problems).toEqual([
            'categoryColors: applies only to a pie, or to a chart with one column series and no splitBy',
            'series[0].splitColors: applies only with splitBy',
            "series[1].splitColors.Alpha: unknown palette color 'series11' - use series1 to series10",
            "series[2].splitColors: not used with colorBy 'sign'"
        ]);
        expect(
            validateCategoryChartSpec({
                categoryField: 'sector',
                type: 'pie',
                categoryColors: {Tech: 'red" onload="x', Cash: 'neutral'},
                series: [{id: 'a', field: 'pnl'}]
            })
        ).toEqual([`categoryColors.Tech: invalid color 'red" onload="x'`]);
    });

    it('accepts category colors on a pie, or on one column series with no split', () => {
        const check = (spec: Partial<CategoryChartSpec>) =>
            validateCategoryChartSpec({
                categoryField: 'sector',
                categoryColors: {Tech: 'series2'},
                series: [{id: 'a', field: 'pnl'}],
                ...spec
            });
        expect(check({})).toEqual([]);
        expect(check({type: 'bar'})).toEqual([]);
        expect(check({type: 'line', series: [{id: 'a', field: 'pnl', type: 'column'}]})).toEqual(
            []
        );

        const notApplied = [
            'categoryColors: applies only to a pie, or to a chart with one column series and no splitBy'
        ];
        expect(check({type: 'line'})).toEqual(notApplied);
        expect(check({type: 'waterfall'})).toEqual(notApplied);
        expect(check({series: [{id: 'a', field: 'pnl', splitBy: 'fund'}]})).toEqual(notApplied);
        expect(check({series: [{id: 'a', field: 'pnl', colorBy: 'sign'}]})).toEqual([
            "categoryColors: not used with colorBy 'sign'"
        ]);
        expect(check({type: 'line', series: [{id: 'a', field: 'pnl', colorBy: 'sign'}]})).toEqual(
            notApplied
        );
    });

    it('decides where category colors apply with the series defaults, and never throws', () => {
        const spec = {
            categoryField: 'sector',
            type: 'line' as const,
            categoryColors: {Tech: 'series2'},
            series: [{id: 'a', field: 'pnl'}]
        };
        expect(validateCategoryChartSpec(spec, {seriesDefaults: {type: 'column'}})).toEqual([]);
        expect(
            validateCategoryChartSpec(
                {...spec, type: 'column'},
                {seriesDefaults: {splitBy: 'fund'}}
            )
        ).toEqual([
            'categoryColors: applies only to a pie, or to a chart with one column series and no splitBy'
        ]);
        expect(validateCategoryChartSpec({...spec, type: 'column', series: [null]} as any)).toEqual(
            expect.arrayContaining(['series[0]: must be an object'])
        );
    });

    it('requires categoryField and series', () => {
        expect(validateCategoryChartSpec({} as any)).toEqual([
            'categoryField: is required',
            'series: is required'
        ]);
    });
});
