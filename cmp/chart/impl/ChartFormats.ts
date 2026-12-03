/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {escape, isBoolean, isFunction, isInteger, isNil, isPlainObject, isString} from 'lodash';
import {
    fmtBillions,
    fmtMillions,
    fmtNumber,
    fmtPercent,
    fmtThousands,
    type NumberFormatOptions,
    type Precision
} from '@xh/hoist/format';
import type {ChartFormatFn} from '@xh/hoist/cmp/chart/Types';

/** Ids of the built-in chart formats, each backed by the Hoist formatter of that name. @internal */
export type ChartFormatId = 'number' | 'percent' | 'thousands' | 'millions' | 'billions';

/**
 * Options for a built-in chart format: a named, JSON-safe subset of {@link NumberFormatOptions}.
 * Validation reports any other key. `prefix` and `label` are plain text, escaped before they
 * reach the chart's HTML.
 * @internal
 */
export type ChartFormatArgs = Pick<
    NumberFormatOptions,
    | 'precision'
    | 'zeroPad'
    | 'withCommas'
    | 'omitFourDigitComma'
    | 'withPlusSign'
    | 'withSignGlyph'
    | 'ledger'
    | 'forceLedgerAlign'
    | 'strictZero'
    | 'prefix'
    | 'label'
>;

/**
 * A reference to a built-in chart format, as a bare id or as an object with args. Plain JSON,
 * so a definition that uses it can be stored or generated.
 * @internal
 */
export type ChartFormatRef = ChartFormatId | {id: ChartFormatId; args?: ChartFormatArgs};

/** A chart format as framework code may give it: a {@link ChartFormatRef} or a function. @internal */
export type ChartFormatLike = ChartFormatRef | ChartFormatFn;

/**
 * `T` with every `format` member, at any depth, typed to also take a {@link ChartFormatRef}.
 * Builds the internal definition types from the public config types, which take functions only.
 * @internal
 */
export type WithFormatRefs<T> = T extends ChartFormatFn | string | number | boolean
    ? T
    : T extends readonly (infer E)[]
      ? WithFormatRefs<E>[]
      : T extends object
        ? {[K in keyof T]: K extends 'format' ? ChartFormatLike : WithFormatRefs<T[K]>}
        : T;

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

/** Keys of {@link ChartFormatArgs}. @internal */
export const CHART_FORMAT_ARG_KEYS = [
    'precision',
    'zeroPad',
    'withCommas',
    'omitFourDigitComma',
    'withPlusSign',
    'withSignGlyph',
    'ledger',
    'forceLedgerAlign',
    'strictZero',
    'prefix',
    'label'
] as const satisfies readonly (keyof ChartFormatArgs)[];

// Fails to compile if a key of ChartFormatArgs is missing from the list above.
type MissingArgKeys = Exclude<keyof ChartFormatArgs, (typeof CHART_FORMAT_ARG_KEYS)[number]>;
const argKeysComplete: [MissingArgKeys] extends [never] ? true : never = true;
void argKeysComplete;

/**
 * Resolve a format ref or function to a function. An unknown id formats as 'number' - validation
 * reports it. The scaled formats show their unit label ('k', 'm', 'b') unless `args` says not to.
 * A ref's `args` are read by key: other keys are dropped, and text is escaped, since the result
 * is drawn as HTML. A function is returned as given - its output is the caller's to escape.
 * @internal
 */
export function resolveChartFormat(format: ChartFormatLike): ChartFormatFn {
    if (isFunction(format)) return format;
    const {id, args} = parseFormatRef(format),
        fmt = BUILT_INS[id] ?? fmtNumber,
        opts: NumberFormatOptions = {
            ...(SCALED_IDS.includes(id) ? {label: true} : {}),
            labelCls: null,
            ...safeArgs(args),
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
        ret.push(...validateFormatArgs(args, `${path}.args`));
        return ret;
    }
    return [`${path}: must be a format id, a {id, args} object or a function`];
}

//------------------
// Implementation
//------------------
type PlainFormatRef = {id: ChartFormatId; args?: ChartFormatArgs};

const SCALED_IDS: ChartFormatId[] = ['thousands', 'millions', 'billions'];

const BUILT_INS: Record<ChartFormatId, (v: number, opts: NumberFormatOptions) => any> = {
    number: fmtNumber,
    percent: fmtPercent,
    thousands: fmtThousands,
    millions: fmtMillions,
    billions: fmtBillions
};

/** The known args, with text escaped. */
function safeArgs(args: unknown): ChartFormatArgs {
    if (!isPlainObject(args)) return {};
    const ret: ChartFormatArgs = {};
    CHART_FORMAT_ARG_KEYS.forEach(key => {
        const v = args[key];
        if (v !== undefined) (ret as any)[key] = isString(v) ? escape(v) : v;
    });
    return ret;
}

function validateFormatArgs(args: unknown, path: string): string[] {
    if (isNil(args)) return [];
    if (!isPlainObject(args)) return [`${path}: must be an object`];
    return Object.entries(args).flatMap(([key, v]) => {
        const check = ARG_CHECKS[key];
        if (!check) return [`${path}.${key}: unknown key`];
        return isNil(v) || check.test(v) ? [] : [`${path}.${key}: must be ${check.expected}`];
    });
}

const isDigits = (v: unknown) => isInteger(v) && (v as number) >= 0 && (v as number) <= 12,
    BOOLEAN_CHECK = {test: isBoolean, expected: 'true or false'},
    ARG_CHECKS: Record<string, {test: (v: unknown) => boolean; expected: string}> = {
        precision: {test: v => v === 'auto' || isDigits(v), expected: "'auto' or 0 to 12"},
        zeroPad: {test: v => isBoolean(v) || isDigits(v), expected: 'true, false or 0 to 12'},
        withCommas: BOOLEAN_CHECK,
        omitFourDigitComma: BOOLEAN_CHECK,
        withPlusSign: BOOLEAN_CHECK,
        withSignGlyph: BOOLEAN_CHECK,
        ledger: BOOLEAN_CHECK,
        forceLedgerAlign: BOOLEAN_CHECK,
        strictZero: BOOLEAN_CHECK,
        prefix: {test: isString, expected: 'a string'},
        label: {test: v => isString(v) || isBoolean(v), expected: 'a string, true or false'}
    } satisfies Record<(typeof CHART_FORMAT_ARG_KEYS)[number], unknown>;

function parseFormatRef(format: ChartFormatRef): PlainFormatRef {
    if (isString(format)) return {id: format};
    if (isPlainObject(format)) return format as PlainFormatRef;
    return {id: 'number'};
}
