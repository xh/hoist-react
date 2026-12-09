/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import type {FormatRef} from '@xh/hoist/format';
import type {BaseResolvedSeries} from './BaseStoreChartModel';
import type {ChartColor, ChartDashStyle, ChartFormatFn} from './Types';

/** Chart types of a category chart. */
export type CategoryChartType =
    'column' | 'bar' | 'line' | 'spline' | 'area' | 'areaspline' | 'pie' | 'waterfall';

/** Types a series may set over the chart's `type`. 'bar' and 'pie' apply to a whole chart. */
export type CategorySeriesType = 'column' | 'line' | 'spline' | 'area' | 'areaspline' | 'waterfall';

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
    /**
     * Cap on the series a split generates. Default 20. The chart does not draw the values past
     * it. The model's `splitCounts` reports them.
     */
    splitLimit?: number;
    /**
     * Colors of the series of some split values, by value, such as `{AAPL: 'series2'}`. Key a
     * `LocalDate` by its ISO date, a `Date` by its ISO date-time, and a blank value by `''`. A
     * value not listed takes `color`. Only with `splitBy`, and not with `colorBy: 'sign'`.
     */
    splitColors?: Record<string, ChartColor>;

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
 * The type of `resolvedSeries` and `visibleSeries` on a {@link CategoryChartModel}, which an app
 * may read to build its own legend or controls.
 */
export interface ResolvedCategorySeries extends BaseResolvedSeries<CategorySeriesSpec> {
    /** Highcharts series type. 'bar' resolves to 'column' on an inverted chart. */
    type: CategorySeriesType | 'pie';
    /** True if the series stacks, by the chart's `stacking`. */
    stacked: boolean;
    axis: string;
}
