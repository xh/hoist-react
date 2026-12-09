/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {isFunction} from 'lodash';
import {
    type FormatRef,
    Formats,
    fmtDate,
    fmtNumber,
    fmtPercent,
    type Precision
} from '@xh/hoist/format';
import type {ChartFormatFn} from '@xh/hoist/cmp/chart/Types';

/** Rebase modes shared by the chart models. @internal */
export type ChartRebaseMode = 'percent' | 'index100';

/**
 * Resolve a chart format to a function. A format reference formats as {@link Formats} formats it,
 * to an HTML string with its text options escaped. A function is returned as given - its output is
 * the caller's to escape.
 * @internal
 */
export function resolveChartFormat(format: FormatRef | ChartFormatFn): ChartFormatFn {
    return isFunction(format) ? format : Formats.getFormatter(format, {output: 'html'});
}

/**
 * The default format of a time in a tooltip: a long date, such as 'Fri 2 Jan 2026', with the time
 * of day when the data has times other than midnight.
 * @internal
 */
export function defaultTimeFormat(intraday: boolean): ChartFormatFn {
    const fmt = intraday ? 'ddd D MMM YYYY HH:mm' : 'ddd D MMM YYYY';
    return v => String(fmtDate(v, fmt));
}

/**
 * Problems with a chart format, each prefixed by `path`. A function is valid. A reference must
 * name a format of the given `type`: 'number' (default) for chart values, 'date' for times.
 * @internal
 */
export function validateChartFormat(
    format: unknown,
    path: string,
    type: 'number' | 'date' = 'number'
): string[] {
    return format == null || isFunction(format) ? [] : Formats.validate(format, {path, type});
}

/**
 * Format a rebased value. Percent values arrive in percent units (5 is +5%), as Highcharts Stock
 * delivers them. Index values are plain numbers based at 100.
 * @internal
 */
export function fmtRebasedValue(
    v: number,
    mode: ChartRebaseMode,
    precision: Precision = 2
): string {
    return mode === 'percent'
        ? String(fmtPercent(v / 100, {precision, withPlusSign: true, asHtml: true}))
        : String(fmtNumber(v, {precision, asHtml: true}));
}
