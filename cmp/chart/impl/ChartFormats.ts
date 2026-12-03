/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {isFunction, isString} from 'lodash';
import {type FormatRef, Formats, fmtNumber, fmtPercent, type Precision} from '@xh/hoist/format';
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
    if (isFunction(format)) return format;
    // Leave a unit label unwrapped, so app CSS for the default `xh-units-label` span cannot
    // restyle chart labels.
    const ref = isString(format) ? {name: format, labelCls: null} : {labelCls: null, ...format};
    return Formats.getFormatter(ref, {output: 'html'});
}

/**
 * Problems with a chart format, each prefixed by `path`. A function is valid.
 * @internal
 */
export function validateChartFormat(format: unknown, path: string): string[] {
    return format == null || isFunction(format) ? [] : Formats.validate(format, {path});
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
