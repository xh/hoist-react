/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {ChartModel} from '@xh/hoist/cmp/chart/ChartModel';
import type {ContextMenuSpec, MenuContext, MenuToken} from '@xh/hoist/core';
import type {StoreRecord} from '@xh/hoist/data';
import type {FormatRef} from '@xh/hoist/format';

/**
 * Highcharts supported tokens {@link https://api.highcharts.com/highcharts/exporting.buttons.contextButton.menuItems}
 * plus Hoist's `copyToClipboard`.
 */
export type ChartMenuToken =
    | 'viewFullscreen'
    | 'printChart'
    | 'downloadJPEG'
    | 'downloadPNG'
    | 'downloadSVG'
    | 'downloadCSV'
    | 'downloadXLS'
    | 'downloadPDF'
    | 'copyToClipboard'
    | MenuToken;

/** File types for `localExportAsync()` on a chart model: images, a PDF, or the data as CSV. */
export type ChartExportType = 'png' | 'jpeg' | 'svg' | 'pdf' | 'csv';

export interface ChartMenuContext extends MenuContext {
    chartModel: ChartModel;
    /**
     * Single point is the active series point the mouse is closest to
     */
    point: any;
    /**
     * Points array is the list of points hovered over in each series. When
     * there are multiple series and tooltip.shared = true, points.length less than 1.
     */
    points: any[];
}

export type ChartContextMenuSpec = ContextMenuSpec<ChartMenuToken, ChartMenuContext>;

//--------------------------------------------------
// Shared types for the declarative chart models
//--------------------------------------------------
/** Context passed to a chart format function. */
export interface ChartFormatContext {
    /** Where the value is shown. */
    target: 'axis' | 'tooltip';
    /**
     * Which value of a point it is: 'y' for a series value, 'x' for the x of an XY chart or the
     * time of a time series chart, or 'size' for the size of a bubble.
     */
    dimension: 'x' | 'y' | 'size';
    /** Id of the value axis, if known. Null for an x value. */
    axisId?: string;
    /** Id of the series, for tooltip values. */
    seriesId?: string;
    /** The store record behind the point, for tooltip values. Null where the point has none. */
    record?: StoreRecord;
}

/**
 * A number format for chart values. Returns a string of plain text or simple HTML, such as the
 * output of a Hoist number formatter called with `asHtml: true`. The chart draws the string as
 * HTML, unescaped, so the function must escape any text it takes from data or from users.
 *
 * As a time format of a time series chart, the value is the time in epoch ms.
 */
export type ChartFormatFn = (v: number, ctx: ChartFormatContext) => string;

/**
 * A chart color. Named colors resolve from the chart theme's CSS variables, so a chart follows
 * the app theme:
 *  - `auto` - the next free palette slot.
 *  - `series1` to `series10` - a fixed palette slot.
 *  - `positive`, `negative`, `neutral` - Hoist's value colors.
 *  - A name registered with `Colors`, such as `teal` or an app's color - the base of its family.
 *    A registered name hides the CSS color keyword of the same name.
 * Any other value is used as a literal CSS color.
 */
export type ChartColor =
    | 'auto'
    | 'positive'
    | 'negative'
    | 'neutral'
    | 'series1'
    | 'series2'
    | 'series3'
    | 'series4'
    | 'series5'
    | 'series6'
    | 'series7'
    | 'series8'
    | 'series9'
    | 'series10'
    | (string & {});

export type ChartDashStyle = 'solid' | 'dash' | 'dot';

export interface ChartLegendSpec {
    /** Default true when the chart has more than one series. */
    enabled?: boolean;
    /** Default 'bottom'. */
    position?: 'top' | 'bottom' | 'left' | 'right';
}

export interface ChartTooltipSpec {
    /** Default true. */
    enabled?: boolean;
    /**
     * 'shared' shows every series at the hovered point. 'single' shows one point. Default
     * 'shared', except in an XY chart, which takes 'single' only.
     */
    mode?: 'shared' | 'single';
}

/** The keys every chart axis takes. */
export interface AxisSpec {
    title?: string;
    /**
     * Format of the axis labels, and of tooltip values that have no format of their own. A
     * format reference, such as `{name: 'millions', label: true}` or
     * `{name: 'percent', precision: 1}`, or a function.
     */
    format?: FormatRef | ChartFormatFn;
}

/** A value axis: the y axis of a chart. */
export interface ValueAxisSpec extends AxisSpec {
    id: string;
    /** Default 'right' in a time series chart, 'left' in a category or XY chart. */
    side?: 'left' | 'right';
    /** Ignored at or below zero on a log axis, which cannot draw it. */
    min?: number;
    /** Ignored at or below zero on a log axis, which cannot draw it. */
    max?: number;
    /** Default 'linear'. */
    type?: 'linear' | 'logarithmic';
}

/** A horizontal reference line, such as a limit or a target. */
export interface ValueLineSpec {
    /** Id of the value axis. Default the first axis. */
    axis?: string;
    value: number;
    label?: string;
    /** Default 'neutral'. */
    color?: ChartColor;
    /** Default 'dash'. */
    dashStyle?: ChartDashStyle;
}

/** A user's adjustment to one series, kept in a chart model's `seriesState`. */
export interface ChartSeriesState {
    id: string;
    hidden?: boolean;
}

/**
 * The values of one `splitBy` series and the series a chart made from them, in a chart model's
 * `splitCounts`. A split makes at most `splitLimit` series, so the chart leaves values out when
 * `valueCount` is greater than `seriesCount`.
 */
export interface ChartSplitCounts {
    /** Distinct values of the `splitBy` field, in the rows with a value in the series' field. */
    valueCount: number;
    /** Series made from those values, including any that are hidden. */
    seriesCount: number;
}

/** Passed to a chart model's `onPointClick` handler. */
export interface ChartPointEvent {
    /** Id of the clicked series. For a split series, `<templateId>|<splitValue>`. */
    seriesId: string;
    /** The split value of the series, or null if it is not a split series. */
    splitValue: any;
    /** The store record behind the point. */
    record: StoreRecord;
    /** The point's raw value, before any rebase. */
    value: number;
    /** Time of the point, as epoch ms. Time series charts only. */
    time?: number;
    /** The point's raw category value. Category charts only. */
    category?: any;
    /** The point's x, as epoch ms on a date axis. XY charts only. */
    x?: number;
    /** The point's size. XY bubble series only. */
    size?: number;
}
