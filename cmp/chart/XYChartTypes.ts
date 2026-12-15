/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import type {FormatRef} from '@xh/hoist/format';
import type {BaseResolvedSeries} from './BaseStoreChartModel';
import type {AxisSpec, ChartColor, ChartDashStyle, ChartFormatFn} from './Types';

/**
 * Series types of an XY chart. 'bubble' sizes each point by a field, and needs the Highcharts
 * `highcharts-more` module.
 */
export type XYSeriesType = 'scatter' | 'bubble' | 'line' | 'spline';

/** Marker shapes of an XY series. */
export type ChartMarkerSymbol = 'circle' | 'square' | 'diamond' | 'triangle' | 'triangle-down';

/** The x axis of an XY chart. */
export interface XAxisSpec extends AxisSpec {
    /**
     * 'datetime' for times. Default 'datetime' when the store field of `xField` has type 'date'
     * or 'localDate', else 'linear'. Set it for an x field that holds epoch ms.
     */
    type?: 'linear' | 'logarithmic' | 'datetime';
    /**
     * A number, or an ISO date or date-time on a 'datetime' axis. Ignored at or below zero on a
     * log axis.
     */
    min?: number | string;
    /**
     * A number, or an ISO date or date-time on a 'datetime' axis. Ignored at or below zero on a
     * log axis.
     */
    max?: number | string;
}

/** A vertical reference line at an x value, such as a threshold or an event date. */
export interface XLineSpec {
    /** A number, or an ISO date or date-time on a 'datetime' axis. */
    value: number | string;
    label?: string;
    /** Default 'neutral'. */
    color?: ChartColor;
    /** Default 'dash'. */
    dashStyle?: ChartDashStyle;
}

export interface XYMarkerSpec {
    /** Default 'circle'. */
    symbol?: ChartMarkerSymbol;
    /** Radius in pixels. Not used by a bubble, which sizes its points by `sizeField`. */
    radius?: number;
}

/** One XY series - or, with `splitBy`, a template for one series per value. */
export interface XYSeriesSpec {
    /** Unique id. Must not contain '|'. */
    id: string;
    /** Default the `displayName` of `field`, or the split value for a split series. */
    name?: string;
    /** Default 'scatter'. A line or spline draws its points in order of x. */
    type?: XYSeriesType;
    /** The y value field, read from the chart's store. */
    field: string;
    /** Bubble only, and required for a bubble. The field that sizes each point. */
    sizeField?: string;

    /**
     * Make one series per distinct value of this field, e.g. 'sector'. This spec becomes the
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
     * value not listed takes `color`. Only with `splitBy`.
     */
    splitColors?: Record<string, ChartColor>;

    /** Id of the value axis. Default the first axis. */
    axis?: string;
    /** Default 'auto'. */
    color?: ChartColor;
    marker?: XYMarkerSpec;
    /** Line and spline only. Line width in pixels. */
    lineWidth?: number;
    /** Line and spline only. */
    dashStyle?: ChartDashStyle;
    /**
     * Format of the y value in tooltips: a format reference or a function. Default the format of
     * the series' axis.
     */
    format?: FormatRef | ChartFormatFn;
    /** Bubble only. Format of the size in tooltips. Default `fmtNumber()`. */
    sizeFormat?: FormatRef | ChartFormatFn;
    /** True to draw each point's label beside it. Needs the chart's `labelField`. */
    showLabels?: boolean;
    /** True to hide the series until a user shows it. */
    hidden?: boolean;
    /**
     * Id of another series to follow: this series shows and hides with it, and has no legend
     * item. When both split by the same field, each split value follows its own.
     */
    linkedTo?: string;

    /** Highcharts series options, deep-merged last. */
    highchartsConfig?: PlainObject;
}

/**
 * A series as drawn: its spec with `seriesDefaults` applied, plus any split value, the user's
 * state and the resolved type, axis and color.
 *
 * The type of `resolvedSeries` and `visibleSeries` on an {@link XYChartModel}, which an app may
 * read to build its own legend or controls.
 */
export interface ResolvedXYSeries extends BaseResolvedSeries<XYSeriesSpec> {
    type: XYSeriesType;
    axis: string;
}
