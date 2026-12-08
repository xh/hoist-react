/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import type {FormatRef} from '@xh/hoist/format';
import type {DateRangeSelection} from '@xh/hoist/cmp/daterange';
import type {BaseResolvedSeries} from './BaseStoreChartModel';
import type {ChartColor, ChartDashStyle, ChartFormatFn, ValueAxisSpec} from './Types';

export type TimeSeriesRebase = 'percent' | 'index100';

/**
 * A visible time window. One of:
 *  - a preset token, such as 'ytd' or 'all' (see `dateRangePresets`).
 *  - a {@link DateRangeSelection}, such as `{kind: 'relative', count: 3, unit: 'years'}`.
 *  - a {@link TimeSeriesWindow}, for a window finer than a day.
 *
 * Presets and relative selections resolve against the last date in the data, so 'ytd' on
 * older data means that data's year.
 */
export type TimeSeriesRange = string | DateRangeSelection | TimeSeriesWindow;

/** An exact time window, as ISO date-times. */
export interface TimeSeriesWindow {
    kind: 'window';
    start: string;
    end: string;
}

export interface TimeSeriesPaneSpec {
    id: string;
    /** Relative height. Default 1. Panes are scaled to fill the chart. */
    size?: number;
    /** Shown as the title of the pane's first axis, when that axis has none. */
    title?: string;
}

/** A value axis of a time series chart. */
export interface TimeSeriesAxisSpec extends ValueAxisSpec {
    /** Id of the pane that holds this axis. Default the first pane. */
    pane?: string;
}

/** Series types of a time series chart. */
export type TimeSeriesType = 'line' | 'spline' | 'step' | 'area' | 'areaspline' | 'column';

/** One time series - or, with `splitBy`, a template for one series per value. */
export interface TimeSeriesSpec {
    /** Unique id. Must not contain '|'. */
    id: string;
    /** Default the `displayName` of `field`, or the split value for a split series. */
    name?: string;
    /** Default 'line'. */
    type?: TimeSeriesType;
    /** Value field, read from the chart's store. */
    field: string;

    /**
     * Make one series per distinct value of this field, e.g. 'symbol'. This spec becomes the
     * template, and each series gets the id `<id>|<value>`. Rows are partitioned, never
     * aggregated.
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

    /** Id of the pane. Default the pane of `axis`, else the first pane. */
    pane?: string;
    /** Id of the value axis. Default the first axis of the series' pane. */
    axis?: string;
    /** Default 'auto'. */
    color?: ChartColor;
    /** 'sign' colors values at or above zero `positive` and values below zero `negative`. */
    colorBy?: 'sign';
    lineWidth?: number;
    dashStyle?: ChartDashStyle;
    /** True to leave this series unchanged by `rebase`, e.g. volume or a spread. */
    excludeFromRebase?: boolean;
    /**
     * Format for tooltip values: a format reference or a function. Default the format of the
     * series' axis.
     */
    format?: FormatRef | ChartFormatFn;
    /** True to hide the series until a user shows it. */
    hidden?: boolean;
    /**
     * Id of another series to follow: this series shows and hides with it, and has no legend
     * item. When both split by the same field, each split value follows its own, so a symbol's
     * volume bars follow its price line.
     */
    linkedTo?: string;
    /** Highcharts series options, deep-merged last. */
    highchartsConfig?: PlainObject;
}

export interface TimeSeriesCrosshairSpec {
    /** Default true. */
    enabled?: boolean;
}

export interface TimeMarkerSpec {
    /** ISO date or date-time. */
    date: string;
    label?: string;
    /** Default 'neutral'. */
    color?: ChartColor;
}

export interface TimeBandSpec {
    /** ISO date or date-time. */
    from: string;
    /** ISO date or date-time. */
    to: string;
    label?: string;
    /** Default 'neutral'. Drawn translucent. */
    color?: ChartColor;
}

/**
 * A series as drawn: its spec with `seriesDefaults` applied, plus any split value, the user's
 * state and the resolved layout and color.
 *
 * The type of `resolvedSeries` and `visibleSeries` on a {@link TimeSeriesChartModel}, which an app
 * may read to build its own legend or controls.
 */
export interface ResolvedTimeSeries extends BaseResolvedSeries<TimeSeriesSpec> {
    pane: string;
    axis: string;
}
