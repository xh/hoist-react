/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {ChartModel} from '@xh/hoist/cmp/chart/ChartModel';
import type {ContextMenuSpec, HoistModel, MenuContext, MenuToken} from '@xh/hoist/core';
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
    /** Id of the value axis, if known. */
    axisId?: string;
    /** Id of the series, for tooltip values. */
    seriesId?: string;
}

/**
 * A number format for chart values. Returns a string of plain text or simple HTML, such as the
 * output of a Hoist number formatter called with `asHtml: true`. The chart draws the string as
 * HTML, unescaped, so the function must escape any text it takes from data or from users.
 */
export type ChartFormatFn = (v: number, ctx: ChartFormatContext) => string;

/**
 * A chart color. Named colors resolve from the chart theme's CSS variables, so a chart follows
 * the app theme:
 *  - `auto` - the next free palette slot.
 *  - `series1` to `series10` - a fixed palette slot.
 *  - `positive`, `negative`, `neutral` - Hoist's value colors.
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
    /** 'shared' (default) shows every series at the hovered point. 'single' shows one point. */
    mode?: 'shared' | 'single';
}

/** A value (y) axis. */
export interface ValueAxisSpec {
    id: string;
    /** Default 'right' in a time series chart, 'left' in a category chart. */
    side?: 'left' | 'right';
    title?: string;
    /**
     * Format of the axis labels, and of tooltip values for series without their own format. A
     * format reference, such as `{name: 'millions', label: true}` or
     * `{name: 'percent', precision: 1}`, or a function.
     */
    format?: FormatRef | ChartFormatFn;
    min?: number;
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
}

/** Tokens for a chart model's context menu: those of {@link ChartMenuToken}, plus two more. */
export type ChartModelMenuToken = ChartMenuToken | 'resetZoom' | 'restoreDefaults';

/** Context passed to the context menu items of a declarative chart model. */
export interface ChartModelMenuContext<M = HoistModel> extends MenuContext {
    /** The chart model, such as a `TimeSeriesChartModel`. */
    model: M;
    /** The point closest to the mouse, or null. */
    point: any;
    /** Points hovered in each series. */
    points: any[];
}

export type ChartModelContextMenuSpec<M = HoistModel> = ContextMenuSpec<
    ChartModelMenuToken,
    ChartModelMenuContext<M>
>;
