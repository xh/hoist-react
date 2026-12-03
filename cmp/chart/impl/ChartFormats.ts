/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {isFunction, isPlainObject, isString} from 'lodash';
import {
    fmtBillions,
    fmtMillions,
    fmtNumber,
    fmtPercent,
    fmtThousands,
    type NumberFormatOptions,
    type Precision
} from '@xh/hoist/format';
import type {
    ChartFormatContext,
    ChartFormatId,
    ChartFormatLike,
    ChartFormatRef
} from '@xh/hoist/cmp/chart/Types';

/** A resolved chart format, returning plain text or simple HTML. */
export type ChartFormatFn = (v: number, ctx: ChartFormatContext) => string;

/** Ids of the built-in formats. @internal */
export const CHART_FORMAT_IDS: ChartFormatId[] = [
    'number',
    'percent',
    'thousands',
    'millions',
    'billions'
];

/** Rebase modes shared by the chart models. @internal */
export type ChartRebaseMode = 'percent' | 'index100';

/**
 * Resolve a format ref or function to a function. An unknown id formats as 'number' - validation
 * reports it. The scaled formats show their unit label ('k', 'm', 'b') unless `args` says not to.
 * @internal
 */
export function resolveChartFormat(format: ChartFormatLike): ChartFormatFn {
    if (isFunction(format)) return format;
    const {id, args} = parseFormatRef(format),
        fmt = BUILT_INS[id] ?? fmtNumber,
        opts: NumberFormatOptions = {
            ...(SCALED_IDS.includes(id) ? {label: true} : {}),
            labelCls: null,
            ...args,
            asHtml: true
        };
    return v => String(fmt(v, opts));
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

/**
 * Problems with a format value, prefixed by `path`. Functions are valid.
 * @internal
 */
export function validateChartFormat(format: unknown, path: string): string[] {
    if (format == null || isFunction(format)) return [];
    if (isString(format)) {
        return CHART_FORMAT_IDS.includes(format as ChartFormatId)
            ? []
            : [`${path}: unknown format '${format}'`];
    }
    if (isPlainObject(format)) {
        const {id, args, ...rest} = format as PlainFormatRef,
            ret = Object.keys(rest).map(k => `${path}.${k}: unknown key`);
        if (!CHART_FORMAT_IDS.includes(id)) ret.push(`${path}.id: unknown format '${id}'`);
        if (args != null && !isPlainObject(args)) ret.push(`${path}.args: must be an object`);
        return ret;
    }
    return [`${path}: must be a format id, a {id, args} object or a function`];
}

//------------------
// Implementation
//------------------
type PlainFormatRef = {id: ChartFormatId; args?: NumberFormatOptions};

const SCALED_IDS: ChartFormatId[] = ['thousands', 'millions', 'billions'];

const BUILT_INS: Record<ChartFormatId, (v: number, opts: NumberFormatOptions) => any> = {
    number: fmtNumber,
    percent: fmtPercent,
    thousands: fmtThousands,
    millions: fmtMillions,
    billions: fmtBillions
};

function parseFormatRef(format: ChartFormatRef): PlainFormatRef {
    if (isString(format)) return {id: format};
    if (isPlainObject(format)) return format as PlainFormatRef;
    return {id: 'number'};
}
