/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {isNil} from 'lodash';
import type {PlainObject} from '@xh/hoist/core';
import {CATEGORY_SERIES_SPEC_KEYS, DEFAULT_CATEGORY_AXIS_ID} from './impl/CategorySpecSupport';
import {type ChartFieldLike, DASH_STYLES, indexFields, SpecProblems} from './impl/ChartSpecSupport';
import type {
    ChartColor,
    ChartDashStyle,
    ChartFormatLike,
    ChartLegendSpec,
    ChartTooltipSpec,
    ValueAxisSpec,
    ValueLineSpec
} from './Types';

/**
 * The definition of a category chart. Plain JSON, apart from `format`, which code may also give
 * as a function. See {@link CategoryChartModel}, whose config extends this interface.
 */
export interface CategoryChartSpec {
    title?: string;
    subtitle?: string;
    legend?: ChartLegendSpec;
    tooltip?: ChartTooltipSpec;

    /**
     * Field that names each row's category. Categories show in store order, by first appearance.
     * Rows with no category - null, undefined or '' - are skipped.
     */
    categoryField: string;

    /** Title of the category axis. Default the `displayName` of `categoryField`. */
    categoryTitle?: string;

    /**
     * Default type of every series. Default 'column'. 'bar' draws horizontal bars, by turning the
     * whole chart on its side. 'pie' draws one series as a pie.
     */
    type?: CategoryChartType;

    /** Value axes. Default one, on the left, with the id 'main'. */
    axes?: ValueAxisSpec[];

    /** Series, in draw and legend order. A pie takes exactly one. */
    series: CategorySeriesSpec[];

    /**
     * Stack the series of the chart's `type`: 'normal' stacks values, 'percent' stacks each
     * category's share of its total. Series that set another type are not stacked. Default none.
     */
    stacking?: 'normal' | 'percent';

    /** Horizontal reference lines, e.g. a limit or a target. */
    valueLines?: ValueLineSpec[];

    /** Highcharts options, deep-merged last over the options the model builds. */
    highchartsConfig?: PlainObject;
}

/** Chart types of a category chart. */
export const CATEGORY_CHART_TYPES = [
    'column',
    'bar',
    'line',
    'spline',
    'area',
    'areaspline',
    'pie',
    'waterfall'
] as const;

export type CategoryChartType = (typeof CATEGORY_CHART_TYPES)[number];

/** Types a series may set over the chart's `type`. 'bar' and 'pie' apply to a whole chart. */
export const CATEGORY_SERIES_TYPES = [
    'column',
    'line',
    'spline',
    'area',
    'areaspline',
    'waterfall'
] as const satisfies readonly CategoryChartType[];

export type CategorySeriesType = (typeof CATEGORY_SERIES_TYPES)[number];

/** One category series - or, with `splitBy`, a template for one series per value. */
export interface CategorySeriesSpec {
    /** Unique id. Must not contain '|'. */
    id: string;
    /** Default the `displayName` of `field`, or the split value for a split series. */
    name?: string;
    /** Default the chart's `type`. Set it to draw a combo chart, such as a line over columns. */
    type?: CategorySeriesType;
    /** Value field, read from the chart's store. */
    field: string;

    /**
     * Make one series per distinct value of this field, e.g. 'fund'. This spec becomes the
     * template, and each series gets the id `<id>|<value>`. Rows are partitioned, never
     * aggregated. Not supported in a pie.
     */
    splitBy?: string;
    /** Cap on the series a split generates. Default 20. Extra values are dropped and logged. */
    splitLimit?: number;

    /** Id of the value axis. Default the first axis. */
    axis?: string;
    /** Default 'auto'. Not used by a pie, which colors each category. */
    color?: ChartColor;
    /**
     * 'sign' colors values at or above zero `positive` and values below zero `negative`. A
     * waterfall also draws its sums `neutral`.
     */
    colorBy?: 'sign';
    /** Line width in pixels, for line, spline and area series. */
    lineWidth?: number;
    dashStyle?: ChartDashStyle;
    /** Format for tooltip values. Default the format of the series' axis. */
    format?: ChartFormatLike;
    /** True to hide the series until a user shows it. */
    hidden?: boolean;
    /**
     * Id of another series to follow: this series shows and hides with it, and has no legend
     * item. When both split by the same field, each split value follows its own, so a fund's
     * return line follows its P&L columns.
     */
    linkedTo?: string;

    /**
     * Waterfall only. A boolean field that marks a row as a total: the sum of every value before
     * it. The row's own value is ignored. In a split waterfall, a sum row with no split value
     * applies to every split series, and one with a split value to that value's series only.
     */
    sumField?: string;
    /**
     * Waterfall only. A boolean field that marks a row as a subtotal: the sum of the values since
     * the last subtotal. The row's own value is ignored.
     */
    intermediateSumField?: string;

    /** Highcharts series options, deep-merged last. */
    highchartsConfig?: PlainObject;
}

/**
 * A series as drawn: its spec with `seriesDefaults` applied, plus any split value, the user's
 * state and the resolved type, axis and color.
 *
 * Public, for reading: the type of `resolvedSeries` and `visibleSeries` on a
 * {@link CategoryChartModel}, which an app may read to build its own legend or controls.
 */
export interface ResolvedCategorySeries {
    /** Series id. `<templateId>|<splitValue>` for a split series. */
    id: string;
    /** Id of the spec this series comes from. */
    templateId: string;
    /** The split value, or null for a fixed series. */
    splitValue: any;
    /** Display name, as plain text. */
    name: string;
    /** The template spec, with `seriesDefaults` applied. */
    spec: CategorySeriesSpec;
    /** Highcharts series type. 'bar' resolves to 'column' on an inverted chart. */
    type: CategorySeriesType | 'pie';
    /** True if the series stacks, by the chart's `stacking`. */
    stacked: boolean;
    axis: string;
    /** CSS color. */
    color: string;
    /** Id of the series this one follows, by its spec's `linkedTo`, or null. */
    linkedTo: string;
    /** True if hidden, by the user's state or else by the spec - or as the series it follows. */
    hidden: boolean;
}

/** Keys of {@link CategoryChartSpec} - the definition of a category chart. */
export const CATEGORY_CHART_SPEC_KEYS = [
    'title',
    'subtitle',
    'legend',
    'tooltip',
    'categoryField',
    'categoryTitle',
    'type',
    'axes',
    'series',
    'stacking',
    'valueLines',
    'highchartsConfig'
] as const satisfies readonly (keyof CategoryChartSpec)[];

// Fails to compile if a key of CategoryChartSpec is missing from the list above.
type MissingSpecKeys = Exclude<keyof CategoryChartSpec, (typeof CATEGORY_CHART_SPEC_KEYS)[number]>;
const specKeysComplete: [MissingSpecKeys] extends [never] ? true : never = true;
void specKeysComplete;

export interface ValidateCategoryChartSpecOptions {
    /**
     * Fields available to the spec, as names or `{name, type}`. When given, field references
     * are checked, and so are field types where known.
     */
    fields?: ChartFieldLike[];

    /**
     * False to report any `highchartsConfig`, at the top level or on a series, as a problem.
     * Default true. A `highchartsConfig` can set any Highcharts option, including HTML
     * formatters, URLs and script loading, so check a spec from a source the app does not trust
     * with false.
     */
    allowHighchartsConfig?: boolean;
}

/**
 * Check a category chart spec. Returns a list of problems, each prefixed by its path, such as
 * `series[1].field: unknown field 'pnll'`. Empty if the spec is valid.
 *
 * Pure, and needs no model, so a host can check a spec before it builds a chart.
 */
export function validateCategoryChartSpec(
    spec: CategoryChartSpec,
    opts: ValidateCategoryChartSpecOptions = {}
): string[] {
    const p = new SpecProblems(),
        fields = indexFields(opts.fields),
        allowHc = opts.allowHighchartsConfig !== false;
    if (!p.checkObject(spec, CATEGORY_CHART_SPEC_KEYS, '')) return p.list;

    const s = spec as CategoryChartSpec,
        isPie = s.type === 'pie';
    p.checkString(s.title, 'title');
    p.checkString(s.subtitle, 'subtitle');
    p.checkLegend(s.legend, 'legend');
    p.checkTooltip(s.tooltip, 'tooltip');
    p.checkField(s.categoryField, 'categoryField', fields, true);
    p.checkString(s.categoryTitle, 'categoryTitle');
    p.checkEnum(s.type, CATEGORY_CHART_TYPES, 'type');

    // Axes
    const axisIds = p.checkIdList(s.axes, 'axes', (axis, path) => p.checkValueAxis(axis, path));
    const knownAxes = axisIds.size ? axisIds : new Set([DEFAULT_CATEGORY_AXIS_ID]);

    // Series
    if (isNil(s.series)) p.add('series', 'is required');
    if (isPie && Array.isArray(s.series) && s.series.length !== 1) {
        p.add('series', 'a pie chart takes exactly one series');
    }
    p.checkIdList(s.series, 'series', (series, path) => {
        p.checkObject(series, CATEGORY_SERIES_SPEC_KEYS, path);
        p.checkString(series.name, `${path}.name`);
        p.checkEnum(series.type, CATEGORY_SERIES_TYPES, `${path}.type`);
        p.checkField(series.field, `${path}.field`, fields, true);
        p.checkFieldType(series.field, VALUE_FIELD_TYPES, `${path}.field`, fields);
        p.checkField(series.splitBy, `${path}.splitBy`, fields);
        p.checkNumber(series.splitLimit, `${path}.splitLimit`, {positive: true});
        p.checkRef(series.axis, knownAxes, 'axis', `${path}.axis`);
        p.checkColor(series.color, `${path}.color`);
        p.checkEnum(series.colorBy, ['sign'], `${path}.colorBy`);
        p.checkNumber(series.lineWidth, `${path}.lineWidth`);
        p.checkEnum(series.dashStyle, DASH_STYLES, `${path}.dashStyle`);
        p.checkFormat(series.format, `${path}.format`);
        p.checkBoolean(series.hidden, `${path}.hidden`);
        p.checkHighchartsConfig(series.highchartsConfig, `${path}.highchartsConfig`, allowHc);

        const isWaterfall = (series.type ?? s.type) === 'waterfall' && !isPie;
        ['sumField', 'intermediateSumField'].forEach(key => {
            p.checkField(series[key], `${path}.${key}`, fields);
            p.checkFieldType(series[key], SUM_FIELD_TYPES, `${path}.${key}`, fields);
            if (isNil(series[key])) return;
            if (!isWaterfall) {
                p.add(`${path}.${key}`, 'applies to waterfall series only');
            } else if (series[key] === series.field || series[key] === series.splitBy) {
                p.add(`${path}.${key}`, `must differ from the series' field and splitBy`);
            }
        });

        if (isPie) {
            if (!isNil(series.type)) p.add(`${path}.type`, 'not supported in a pie chart');
            if (!isNil(series.splitBy)) p.add(`${path}.splitBy`, 'not supported in a pie chart');
        }
    });
    p.checkLinkedSeries(s.series, 'series');

    p.checkEnum(s.stacking, ['normal', 'percent'], 'stacking');
    p.checkList(s.valueLines, 'valueLines', (line, path) =>
        p.checkValueLine(line, path, knownAxes)
    );

    p.checkHighchartsConfig(s.highchartsConfig, 'highchartsConfig', allowHc);

    return p.list;
}

//------------------
// Implementation
//------------------
const VALUE_FIELD_TYPES = ['number', 'int', 'auto'],
    SUM_FIELD_TYPES = ['bool', 'auto'];
