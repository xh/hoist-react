/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import type {FormatRef} from '@xh/hoist/format';
import type {ChartColor, ChartDashStyle, ChartFormatFn} from './Types';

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
    /**
     * Format for tooltip values: a format reference or a function. Default the format of the
     * series' axis.
     */
    format?: FormatRef | ChartFormatFn;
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
