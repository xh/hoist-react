/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {span} from '@xh/hoist/cmp/layout';
import {apiRemoved, withDefault} from '@xh/hoist/utils/js';
import {
    clamp,
    defaults,
    isBoolean,
    isFinite,
    findLast,
    isFunction,
    isInteger,
    isNil,
    isNumber,
    isString,
    round
} from 'lodash';
import type {CSSProperties, ReactNode} from 'react';
import type {IntRange} from 'type-fest';
import type {FormatOptions} from './FormatMisc';
import {fmtSpan} from './FormatMisc';
import {bigIntToNumber, DEFAULT_COLOR_SPEC, ROUNDED_ZERO, saveOriginal} from './impl/Utils';

const THOUSAND = 1000,
    MILLION = 1000000,
    BILLION = 1000000000,
    TRILLION = 1000000000000,
    MAX_NUMERIC_PRECISION = 12,
    MAX_SIGNIFICANT_DIGITS = 15;

// A formatted value (sign removed) that shows only zero digits - see `strictZero`.
const UP_TICK = '▴',
    DOWN_TICK = '▾',
    LEDGER_ALIGN_PLACEHOLDER = '<span class="xh-ledger-align" style="visibility:hidden">)</span>',
    LEDGER_ALIGN_PLACEHOLDER_EL = span({
        className: 'xh-ledger-align',
        style: {visibility: 'hidden'},
        children: ')'
    });

export type NumericPrecision = IntRange<0, 13>;
export type Precision = NumericPrecision | 'auto';
export type ZeroPad = NumericPrecision | boolean;

export interface NumberFormatOptions extends Omit<FormatOptions<number>, 'tooltip'> {
    /**
     * Color output based on the sign of the value. True to use red/green/grey defaults, or provide
     * an object with alternate CSS classes or properties.
     */
    colorSpec?: boolean | ColorSpec;

    /**
     * True to add placeholder after positive ledgers to ensure columns of mixed positive and
     * negative numbers vertically align their digits, avoiding shift due to ")" on negative values.
     */
    forceLedgerAlign?: boolean;

    /** Removed in v90 - use `precision`, `zeroPad` and `withCommas`. */
    formatConfig?: never;

    /**
     * Label to append to value, or true to append a default label for the formatter -
     * e.g. 'm' for fmtMillions.
     */
    label?: string | boolean;

    /** CSS class of label span. */
    labelCls?: string;

    /** True to use ledger format. */
    ledger?: boolean;

    /**
     * Set to true to omit thousands-separator comma if value is to be formatted as a whole number
     * with exactly 4 digits (e.g. 1,500).
     */
    omitFourDigitComma?: boolean;

    /**
     * Desired number of decimal places, 'auto' (default) to adjust the displayed precision
     * automatically based on the scale of the value, or null for full, unrestricted precision
     * (capped at the max supported precision, with trailing zeros trimmed).
     */
    precision?: Precision;

    /** Prefix to prepend to value (between the number and its sign). */
    prefix?: string;

    /**
     * If set to false, small numbers that would show only digits of zero due to precision will be
     * formatted as exactly zero. In particular, if a zeroDisplay is specified it will be used and
     * sign-based glyphs, '+/-' characters, and colors will not be shown. Default true.
     */
    strictZero?: boolean;

    /**
     * True to enable default tooltip with minimally formatted original value, or a function to
     * generate a custom tooltip string.
     */
    tooltip?: boolean | ((v: number) => string);

    /** True to include comma delimiters. */
    withCommas?: boolean;

    /** True to prepend positive numbers with a '+'. */
    withPlusSign?: boolean;

    /** True to prepend an up / down arrow. */
    withSignGlyph?: boolean;

    /** Optional display value for the input value 0. */
    zeroDisplay?: ReactNode;

    /**
     * True to pad with trailing zeros out to precision, false to skip adding any trailing zeroes.
     * Can also be a number (lte precision) to specify a minimum number of trailing zeroes to add,
     * without extending zero padding all the way out to full precision.
     *
     * e.g. `{precision:4, zeroPad:2}` will format `1.2` → "1.20" and `1.234` → "1.234"
     *
     * Default is true if a fixed precision is set, false if precision is 'auto' or null (full).
     */
    zeroPad?: ZeroPad;
}

export interface QuantityFormatOptions extends NumberFormatOptions {
    /** True to compact values \>= 1 thousand into units of thousands (k). Default false. */
    useThousands?: boolean;

    /** True to compact values \>= 1 million into units of millions (m). Default true. */
    useMillions?: boolean;

    /** True to compact values \>= 1 billion into units of billions (b). Default true. */
    useBillions?: boolean;

    /** True to compact values \>= 1 trillion into units of trillions (t). Default false. */
    useTrillions?: boolean;

    /**
     * Decimal places of a value shown in a unit, such as `2.50m`. Default 2, or full precision
     * with `lossless`. A value shown without a unit uses `unscaledPrecision`.
     */
    precision?: Precision;

    /**
     * Decimal places of an unscaled value, shown without a unit. Default 0, or full precision
     * with `lossless`. Set it to show decimals on fractional quantities below the smallest unit,
     * such as `1,234.5`.
     */
    unscaledPrecision?: Precision;

    /**
     * True to show a value in a unit only if it fits at `precision`, else show it unscaled.
     * `7,120,000` shows as `7.12m`, but `7,123,456` stays unscaled. Default false.
     */
    lossless?: boolean;
}

/** Config for pos/neg/neutral color classes. */
export interface ColorSpec {
    /** CSS color class or CSS Style Properties to apply to positive values */
    pos?: string | CSSProperties;

    /** CSS color class or CSS Style Properties to apply to negative values */
    neg?: string | CSSProperties;

    /** CSS color class or CSS Style Properties to apply to  zero values. */
    neutral?: string | CSSProperties;
}

/**
 * Config for pos/neg/neutral color classes, with class names only. Renderers and text renderers both
 * accept it, so one spec can be shared between them.
 */
export interface ColorClassSpec {
    /** CSS color class to apply to positive values. */
    pos?: string;

    /** CSS color class to apply to negative values. */
    neg?: string;

    /** CSS color class to apply to zero values. */
    neutral?: string;
}

/**
 * Standard number formatting for Hoist
 *
 * Formats digits as `Intl.NumberFormat` (`en-US`) does. Ties round half away from zero.
 *
 * If no options are given, a heuristic based auto-rounding will occur.
 *
 * A `bigint` formats as the nearest number, so digits past the safe integer range are approximate.
 *
 * @returns a ReactNode.  For an HTML string use `asHtml = true`.
 */
export function fmtNumber(v: number | bigint, opts?: NumberFormatOptions): ReactNode {
    v = bigIntToNumber(v);
    let {
        nullDisplay = '',
        zeroDisplay = null,
        formatConfig,
        precision,
        zeroPad,
        ledger = false,
        forceLedgerAlign = true,
        withPlusSign = false,
        strictZero = true,
        withSignGlyph = false,
        withCommas = true,
        omitFourDigitComma = false,
        prefix = null,
        label = null,
        labelCls = 'xh-units-label',
        colorSpec = false,
        tooltip = null,
        asHtml = false,
        originalValue = v
    } = opts ?? ({} as NumberFormatOptions);
    apiRemoved('formatConfig', {
        test: formatConfig,
        msg: "Use 'precision', 'zeroPad' and 'withCommas'"
    });
    if (isInvalidInput(v)) return nullDisplay;

    // Resolve precision: null means full precision, other non-integers (e.g. undefined) mean 'auto'.
    const fullPrecision = precision === null;
    if (fullPrecision) {
        precision = calcFullPrecision(v);
    } else if (!isInteger(precision)) {
        precision = 'auto';
    }

    // Default zeroPad to pad only for a fixed precision - 'auto' and full precision trim zeros.
    if (isNil(zeroPad)) zeroPad = precision != 'auto' && !fullPrecision;

    // Show 'auto' digits below 1e-6 as zero, keeping v for sign and strictZero handling.
    const digitsVal = precision === 'auto' && Math.abs(v) < 1e-6 ? 0 : v,
        str = fmtDigits(digitsVal, precision, zeroPad, withCommas, omitFourDigitComma);
    let sign = null;

    // Tests for zero strings at various precisions
    if (!strictZero && ROUNDED_ZERO.test(str)) {
        // Treat rounded zeros as a true zero, for sign checks
        v = 0;
    }

    if (v === 0 && zeroDisplay != null) {
        return zeroDisplay;
    }

    if (v > 0 && withPlusSign) {
        sign = '+';
    } else if (v < 0 && !ledger) {
        sign = '-';
    }

    // As an optimization, return the string form if we do not *need* to wrap in markup.
    const delOpts = {
            ledger,
            forceLedgerAlign,
            withSignGlyph,
            prefix,
            label,
            labelCls,
            colorSpec,
            tooltip,
            originalValue
        },
        asString =
            !withSignGlyph &&
            !colorSpec &&
            !tooltip &&
            (!ledger || !forceLedgerAlign) &&
            (!label || !labelCls);

    return asHtml || asString
        ? fmtNumberString(v, str, sign, delOpts)
        : fmtNumberElement(v, str, sign, delOpts);
}

/**
 * Render number in thousands.
 */
export function fmtThousands(v: number | bigint, opts?: NumberFormatOptions): ReactNode {
    v = bigIntToNumber(v);
    opts = {...opts};
    saveOriginal(v, opts);
    if (isInvalidInput(v)) return fmtNumber(v, opts);
    v = v / THOUSAND;
    if (opts.label === true) opts.label = 'k';
    return fmtNumber(v, opts);
}

/**
 * Render number in millions.
 */
export function fmtMillions(v: number | bigint, opts?: NumberFormatOptions): ReactNode {
    v = bigIntToNumber(v);
    opts = {...opts};
    saveOriginal(v, opts);
    if (isInvalidInput(v)) return fmtNumber(v, opts);

    v = v / MILLION;
    if (opts.label === true) opts.label = 'm';
    return fmtNumber(v, opts);
}

/**
 * Render number in billions.
 */
export function fmtBillions(v: number | bigint, opts?: NumberFormatOptions): ReactNode {
    v = bigIntToNumber(v);
    opts = {...opts};
    saveOriginal(v, opts);
    if (isInvalidInput(v)) return fmtNumber(v, opts);

    v = v / BILLION;
    if (opts.label === true) opts.label = 'b';
    return fmtNumber(v, opts);
}

/**
 * Render a quantity value, compacting it into the largest enabled unit it fills: thousands (k),
 * millions (m), billions (b) or trillions (t). Millions and billions are enabled by default.
 * `precision` sets the decimal places of a value shown in a unit, such as `2.50m`.
 * `unscaledPrecision` sets those of an unscaled value, shown without a unit, such as `1,234.5`.
 *
 * A value that would round to 1,000 of one unit takes the next enabled unit: `1.00b`, not
 * `1,000.00m`. A string `label` follows the unit, as in `1.20b USD` for `label: ' USD'`.
 */
export function fmtQuantity(v: number | bigint, opts?: QuantityFormatOptions): ReactNode {
    v = bigIntToNumber(v);
    opts = {...opts};
    saveOriginal(v, opts);
    if (isInvalidInput(v)) return fmtNumber(v, opts);

    defaults(opts, {
        ledger: true,
        label: true,
        useThousands: false,
        useMillions: true,
        useBillions: true,
        useTrillions: false,
        lossless: false
    });

    const {precision, lossless, label} = opts,
        unscaledPrecision = withDefault(opts.unscaledPrecision, lossless ? null : 0),
        units = QUANTITY_UNITS.filter(it => opts[it.option]),
        absV = Math.abs(v),
        unitPrecision = withDefault(precision, lossless ? null : 2);

    // Largest unit the value fills. Lossless compacts only when no digits are lost.
    let unit = findLast(units, it => absV >= it.size);
    if (unit && lossless) {
        const places = parsePrecision(absV / unit.size, unitPrecision ?? 2);
        if (v % (unit.size / 10 ** places) !== 0) unit = null;
    }

    // Take the next unit if rounding fills it. Lossless never rounds.
    const next = units[units.indexOf(unit) + 1],
        size = unit?.size ?? 1,
        places = unit ? unitPrecision : unscaledPrecision;
    if (next && !lossless && absV < next.size && places !== null) {
        const rounded = round(absV / size, parsePrecision(absV / size, places)) * size;
        if (rounded >= next.size) unit = next;
    }

    if (!unit) return fmtNumber(v, {...opts, precision: unscaledPrecision});

    opts.precision = unitPrecision;
    if (label === true) {
        opts.label = unit.label;
    } else if (isString(label)) {
        opts.label = unit.label + label;
    }
    return fmtNumber(v / unit.size, opts);
}

/**
 * Render market price.
 */
export function fmtPrice(v: number | bigint, opts?: NumberFormatOptions): ReactNode {
    v = bigIntToNumber(v);
    opts = {...opts};
    saveOriginal(v, opts);
    if (isInvalidInput(v)) return fmtNumber(v, opts);

    if (opts.precision === undefined) {
        const absVal = Math.abs(v);
        opts.precision = absVal < 1000 && absVal !== 0 ? 2 : 0;
    }

    return fmtNumber(v, opts);
}

/**
 * Render a number as a percent. Value will be multiplied by 100 to calculated the percentage.
 * This behavior purposefully matches Microsoft Excel's percentage formatting.
 */
export function fmtPercent(v: number | bigint, opts?: NumberFormatOptions): ReactNode {
    v = bigIntToNumber(v);
    opts = {...opts};
    saveOriginal(v, opts);
    if (isInvalidInput(v)) return fmtNumber(v, opts);

    defaults(opts, {precision: 2, label: '%', labelCls: null});
    return fmtNumber(v * 100, opts);
}

/**
 * Render a minimally formatted, full precision number, suitable for use in tooltips.
 * Only ledger opt is supported.
 *
 * @param v - value to format.
 * @param opts - set key 'ledger' to true to use ledger format, default false
 */
export function fmtNumberTooltip(v: number | bigint, opts?: {ledger?: boolean}): string {
    return fmtNumber(v, {
        ledger: opts?.ledger,
        forceLedgerAlign: false,
        precision: null,
        zeroPad: false,
        asHtml: true
    }) as string;
}

/**
 * @param value - A value that represents a shorthand numerical value
 * @returns The number represented by the shorthand string, or NaN
 */
export function parseNumber(value: any): number {
    if (isNil(value) || value === '') return null;

    value = value.toString();
    value = value.replace(/,/g, '');

    if (shorthandValidator.test(value)) {
        const numStr = value.substring(0, value.length - 1),
            lastChar = value.charAt(value.length - 1).toLowerCase();

        // Shift by exponent rather than multiply, to avoid float artifacts (8.2 * 1e6 != 8.2e6).
        switch (lastChar) {
            case 'k':
                return +`${numStr}e3`;
            case 'm':
                return +`${numStr}e6`;
            case 'b':
                return +`${numStr}e9`;
            default:
                return NaN;
        }
    }

    return parseFloat(value);
}

//---------------
// Implementation
//---------------
function fmtNumberElement(v: number, str: string, sign: '+' | '-', opts?: NumberFormatOptions) {
    const {ledger, forceLedgerAlign, withSignGlyph, prefix, label, labelCls, colorSpec, tooltip} =
        opts ?? {};

    // CSS classes
    const cls = [];
    if (colorSpec) cls.push(calcClassFromColorSpec(v, colorSpec));
    if (tooltip) cls.push('xh-title-tip');

    // Compile children
    const children = [];
    if (withSignGlyph) {
        children.push(signGlyph(v));
    } else if (sign) {
        children.push(sign);
    }

    if (isString(prefix)) {
        children.push(prefix);
    }

    children.push(str);

    if (isString(label)) {
        children.push(labelCls ? fmtSpan(label, {className: labelCls}) : label);
    }

    if (ledger) {
        if (v < 0) {
            children.unshift('(');
            children.push(')');
        } else if (forceLedgerAlign) {
            children.push(LEDGER_ALIGN_PLACEHOLDER_EL);
        }
    }

    return span({
        className: cls.join(' '),
        style: calcStyleFromColorSpec(v, colorSpec),
        title: processToolTip(tooltip, opts),
        children
    });
}

function fmtNumberString(
    v: number,
    str: string,
    sign: '+' | '-',
    opts?: NumberFormatOptions
): string {
    const {ledger, forceLedgerAlign, withSignGlyph, label, labelCls, colorSpec, tooltip, prefix} =
            opts,
        asHtml = true;
    let ret = '';

    if (withSignGlyph) {
        ret += signGlyph(v, asHtml);
    } else if (sign) {
        ret += sign;
    }

    if (isString(prefix) && prefix.trim()) {
        ret += prefix;
    }

    ret += str;

    if (isString(label) && label.trim()) {
        if (labelCls) {
            ret += fmtSpan(label, {className: labelCls, asHtml});
        } else {
            ret += label;
        }
    }

    if (ledger) {
        if (v < 0) {
            ret = '(' + ret + ')';
        } else if (forceLedgerAlign) {
            ret += LEDGER_ALIGN_PLACEHOLDER;
        }
    }

    if (colorSpec) {
        ret = fmtSpan(ret, {
            className: calcClassFromColorSpec(v, colorSpec),
            style: calcStyleFromColorSpec(v, colorSpec),
            asHtml
        }) as string;
    }

    if (tooltip) {
        ret = fmtSpan(ret, {
            className: 'xh-title-tip',
            title: processToolTip(tooltip, opts),
            asHtml
        }) as string;
    }

    return ret;
}

function signGlyph(v: number, asHtml: boolean = false) {
    if (!isFinite(v)) return '';
    return v === 0
        ? fmtSpan(UP_TICK, {className: 'xh-transparent', asHtml})
        : v > 0
          ? UP_TICK
          : DOWN_TICK;
}

function calcClassFromColorSpec(v: number, colorSpec: ColorSpec | boolean): string {
    if (colorSpec === true) colorSpec = DEFAULT_COLOR_SPEC;
    if (!isFinite(v) || !colorSpec) return '';

    const possibleClassName = v < 0 ? colorSpec.neg : v > 0 ? colorSpec.pos : colorSpec.neutral;
    return isString(possibleClassName) ? possibleClassName : '';
}

function calcStyleFromColorSpec(v: number, colorSpec: ColorSpec | boolean): CSSProperties {
    if (!isFinite(v) || isBoolean(colorSpec) || !colorSpec) return {};

    const possibleStyles = v < 0 ? colorSpec.neg : v > 0 ? colorSpec.pos : colorSpec.neutral;
    return !isString(possibleStyles) ? possibleStyles : {};
}

const QUANTITY_UNITS: {size: number; label: string; option: keyof QuantityFormatOptions}[] = [
    {size: THOUSAND, label: 'k', option: 'useThousands'},
    {size: MILLION, label: 'm', option: 'useMillions'},
    {size: BILLION, label: 'b', option: 'useBillions'},
    {size: TRILLION, label: 't', option: 'useTrillions'}
];

/**
 * Resolve a precisionSpec to a concrete number of decimal places. A fixed precision is clamped to
 * 0-12, while 'auto' is derived from the scale of the value.
 */
function parsePrecision(v: number, precisionSpec: Precision): number {
    // Fixed precision - use requested, clamped to the supported range.
    if (precisionSpec !== 'auto') return clamp(precisionSpec, 0, MAX_NUMERIC_PRECISION);

    // 'auto' - derive from the scale of the value.
    const absVal = Math.abs(v);
    if (absVal === 0) return 2;
    if (absVal < 0.01) return 6;
    if (absVal < 100) return 4;
    if (absVal < 10000) return 2;
    return 0;
}

/**
 * Resolve full precision to the most decimal places a value can show, capped so its integer and
 * decimal digits fit within the significant digits a double holds exactly. More places would
 * render float noise - e.g. 44,510,347.00000001.
 */
function calcFullPrecision(v: number): NumericPrecision {
    const absVal = Math.abs(v),
        intDigits = absVal >= 1 ? Math.floor(Math.log10(absVal)) + 1 : 0;
    return clamp(MAX_SIGNIFICANT_DIGITS - intDigits, 0, MAX_NUMERIC_PRECISION) as NumericPrecision;
}

// Cached Intl.NumberFormat instances, keyed by minFD, maxFD and useGrouping.
const digitFormats = new Map<number, Intl.NumberFormat>();

/** Format the unsigned digits of a value. The caller adds sign, prefix, label and parentheses. */
function fmtDigits(
    v: number,
    precisionSpec: Precision,
    zeroPad: ZeroPad,
    withCommas: boolean,
    omitFourDigitComma: boolean
): string {
    let absVal = Math.abs(v);
    const maxFD = parsePrecision(v, precisionSpec),
        // A numeric zeroPad sets the minimum places, floored (as Intl does) to keep the key unique.
        minFD = isNumber(zeroPad) ? clamp(Math.floor(zeroPad), 0, maxFD) : zeroPad ? maxFD : 0,
        // Group thousands unless omitFourDigitComma applies - a value under 10,000 shown whole.
        useGrouping =
            withCommas &&
            !(
                omitFourDigitComma &&
                absVal < 10000 &&
                (maxFD === 0 || (!zeroPad && Number.isInteger(absVal)))
            );

    // Within 15 significant digits, round near-ties with lodash `round`, whose decimal shift absorbs
    // float error - e.g. 1.15 * 3 (3.4499999999999997) gives 3.5. `toFixed` then gives the digits
    // Intl would, at a fraction of the cost.
    const shifted = absVal * 10 ** maxFD;
    if (shifted < 1e15) {
        if (Math.abs(shifted - Math.floor(shifted) - 0.5) < shifted * 2 * Number.EPSILON) {
            absVal = round(absVal, maxFD);
        }
        return fmtFixed(absVal, minFD, maxFD, useGrouping);
    }

    // Past 15 significant digits, Intl rounds the shortest decimal form of the value.
    const key = minFD * 32 + maxFD * 2 + (useGrouping ? 1 : 0);
    let fmt = digitFormats.get(key);
    if (!fmt) {
        fmt = new Intl.NumberFormat('en-US', {
            minimumFractionDigits: minFD,
            maximumFractionDigits: maxFD,
            useGrouping
        });
        digitFormats.set(key, fmt);
    }
    return fmt.format(absVal);
}

/** Format a non-negative value as `Intl.NumberFormat` would, via `toFixed`. */
function fmtFixed(absVal: number, minFD: number, maxFD: number, useGrouping: boolean): string {
    let ret = absVal.toFixed(maxFD);

    // Trim trailing zeros past minFD, and the decimal point if no places remain.
    if (minFD < maxFD) {
        let end = ret.length;
        const minEnd = end - maxFD + minFD;
        while (end > minEnd && ret[end - 1] === '0') end--;
        if (ret[end - 1] === '.') end--;
        ret = ret.slice(0, end);
    }

    if (useGrouping) {
        const dot = ret.indexOf('.'),
            intEnd = dot < 0 ? ret.length : dot;
        let i = intEnd % 3 || 3,
            grouped = ret.slice(0, i);
        for (; i < intEnd; i += 3) grouped += ',' + ret.slice(i, i + 3);
        ret = grouped + ret.slice(intEnd);
    }

    return ret;
}

function isInvalidInput(v) {
    return v == null || v === '';
}

function processToolTip(tooltip, opts) {
    if (tooltip === true) return fmtNumberTooltip(opts.originalValue, opts);
    if (isFunction(tooltip)) return tooltip(opts.originalValue);
    return null;
}

const shorthandValidator = /((\.\d+)|(\d+(\.\d+)?))([kmb])\b/i;
