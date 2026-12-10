/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {
    escape,
    isArray,
    isBoolean,
    isDate,
    isFinite,
    isNil,
    isPlainObject,
    isString,
    keys,
    without
} from 'lodash';
import type {PlainObject} from '@xh/hoist/core';
import {Colors} from '@xh/hoist/core';
import {LocalDate} from '@xh/hoist/utils/datetime';
import {mergeDeep} from '@xh/hoist/utils/js';
import type {
    ChartColor,
    ChartDashStyle,
    ChartLegendSpec,
    ChartTooltipSpec,
    ValueAxisSpec,
    ValueLineSpec
} from '@xh/hoist/cmp/chart/Types';
import {validateChartFormat} from './ChartFormats';

/** Field names, or names with types, that a spec may refer to. @internal */
export type ChartFieldLike = string | {name: string; type?: string};

/** Number of palette colors in the chart theme. @internal */
export const CHART_PALETTE_SIZE = 10;

//------------------------
// Text and colors
//------------------------
/**
 * Escape text from a spec or from data before Highcharts reads it as markup.
 * @internal
 */
export function escapeChartText(s: unknown): string {
    return isNil(s) ? null : escape(String(s));
}

/**
 * Resolve a {@link ChartColor} to a CSS color. `slot` is the palette slot (0-based) used for
 * 'auto' or a missing color.
 * @internal
 */
export function resolveChartColor(color: ChartColor, slot: number = 0): string {
    if (isNil(color) || color === 'auto') return paletteColor(slot);
    switch (color) {
        case 'positive':
            return 'var(--xh-pos-val-color)';
        case 'negative':
            return 'var(--xh-neg-val-color)';
        case 'neutral':
            return 'var(--xh-gray)';
    }
    const named = paletteSlotOf(color);
    if (named != null) return paletteColor(named);
    if (Colors.names.includes(color)) return Colors.resolve(color);
    return isSafeCssColor(color) && !SERIES_NAME_RE.test(color) ? color : paletteColor(slot);
}

/**
 * The 0-based palette slot a `seriesN` color names, or null for any other color - including a
 * `seriesN` name outside the palette, which validation reports.
 * @internal
 */
export function paletteSlotOf(color: ChartColor): number {
    const named = isString(color) ? SERIES_NAME_RE.exec(color) : null,
        n = named ? Number(named[1]) : 0;
    return n >= 1 && n <= CHART_PALETTE_SIZE ? n - 1 : null;
}

/** @internal */
export function paletteColor(slot: number): string {
    return `var(--xh-chart-color-${(slot % CHART_PALETTE_SIZE) + 1})`;
}

/**
 * True if a literal color is safe to place in a style attribute. Rejects anything that could
 * close the attribute or start markup.
 * @internal
 */
export function isSafeCssColor(color: string): boolean {
    return isString(color) && /^[#a-zA-Z0-9(),.%\s\-/]+$/.test(color);
}

/**
 * True if a color is one that validation accepts: a named or palette color, or a safe literal.
 * @internal
 */
export function isValidChartColor(color: unknown): boolean {
    return (
        isString(color) &&
        isSafeCssColor(color) &&
        !(SERIES_NAME_RE.test(color) && paletteSlotOf(color) == null)
    );
}

/** Highcharts dash style for a {@link ChartDashStyle}. @internal */
export function toHighchartsDashStyle(style: ChartDashStyle): string {
    switch (style) {
        case 'dash':
            return 'Dash';
        case 'dot':
            return 'Dot';
        default:
            return 'Solid';
    }
}

//------------------------
// Dates
//------------------------
/**
 * Epoch ms for a time value: a number, a `Date`, a `LocalDate` or an ISO string. Null if the
 * value cannot be read as a time.
 * @internal
 */
export function toEpochMs(v: unknown): number {
    if (isNil(v)) return null;
    if (isFinite(v)) return v as number;
    if (isDate(v)) return v.getTime();
    if (LocalDate.isLocalDate(v)) return (v as LocalDate).timestamp;
    if (isString(v)) {
        // A bare date reads as local midnight, as a LocalDate does.
        if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return LocalDate.get(v).timestamp;
        const ret = Date.parse(v);
        return isFinite(ret) ? ret : null;
    }
    return null;
}

//------------------------
// Merge patch
//------------------------
/**
 * Apply a JSON Merge Patch (RFC 7396) to `target`, returning a new object. Objects merge key by
 * key, arrays and other values replace whole, and null deletes.
 * @internal
 */
export function applyMergePatch(target: unknown, patch: unknown): any {
    if (!isPlainObject(patch)) return patch;
    const ret: PlainObject = isPlainObject(target) ? {...(target as PlainObject)} : {};
    for (const [key, value] of Object.entries(patch)) {
        if (value === null) {
            delete ret[key];
        } else {
            ret[key] = applyMergePatch(ret[key], value);
        }
    }
    return ret;
}

/**
 * Deep-merge an app's `highchartsConfig` over built options. Axis keys may be an object, which
 * applies to every axis, or an array, which merges by index.
 * @internal
 */
export function mergeHighchartsConfig(base: PlainObject, extra: PlainObject): PlainObject {
    if (!isPlainObject(extra)) return base;
    const rest = {...extra};
    for (const key of ['xAxis', 'yAxis']) {
        const axes = base[key],
            override = rest[key];
        if (!isArray(axes) || isNil(override)) continue;
        delete rest[key];
        base[key] = axes.map((axis, idx) =>
            mergeDeep({}, axis, isArray(override) ? (override[idx] ?? {}) : override)
        );
    }
    return mergeDeep(base, rest);
}

//------------------------
// Validation
//------------------------
/**
 * Collects path-prefixed problems with a spec.
 * @internal
 */
export class SpecProblems {
    readonly list: string[] = [];

    add(path: string, msg: string) {
        this.list.push(path ? `${path}: ${msg}` : msg);
    }

    /** Report keys of `obj` not in `allowed`. False if `obj` is not a plain object. */
    checkObject(obj: unknown, allowed: readonly string[], path: string): obj is PlainObject {
        if (!isPlainObject(obj)) {
            this.add(path, 'must be an object');
            return false;
        }
        without(keys(obj), ...allowed).forEach(k => this.add(join(path, k), 'unknown key'));
        return true;
    }

    checkString(v: unknown, path: string, required = false) {
        if (isNil(v)) {
            if (required) this.add(path, 'is required');
        } else if (!isString(v)) {
            this.add(path, 'must be a string');
        }
    }

    checkNumber(v: unknown, path: string, opts: {required?: boolean; positive?: boolean} = {}) {
        if (isNil(v)) {
            if (opts.required) this.add(path, 'is required');
        } else if (!isFinite(v)) {
            this.add(path, 'must be a number');
        } else if (opts.positive && (v as number) <= 0) {
            this.add(path, 'must be greater than 0');
        }
    }

    checkBoolean(v: unknown, path: string) {
        if (!isNil(v) && !isBoolean(v)) this.add(path, 'must be true or false');
    }

    checkEnum(v: unknown, values: readonly unknown[], path: string, required = false) {
        if (isNil(v)) {
            if (required) this.add(path, 'is required');
        } else if (!values.includes(v)) {
            this.add(path, `must be one of ${values.map(it => `'${it}'`).join(', ')}`);
        }
    }

    checkColor(v: unknown, path: string) {
        if (isNil(v)) return;
        if (!isString(v) || !isSafeCssColor(v)) {
            this.add(path, `invalid color '${v}'`);
        } else if (!isValidChartColor(v)) {
            this.add(
                path,
                `unknown palette color '${v}' - use series1 to series${CHART_PALETTE_SIZE}`
            );
        }
    }

    /**
     * Check a map of colors by name, such as a series' `splitColors`. `requires` names the key the
     * map needs, if `present` is false.
     */
    checkColorMap(v: unknown, path: string, requires?: {key: string; present: boolean}) {
        if (isNil(v)) return;
        if (!isPlainObject(v)) {
            this.add(path, 'must be an object');
            return;
        }
        Object.entries(v).forEach(([name, color]) => this.checkColor(color, join(path, name)));
        if (requires && !requires.present) this.add(path, `applies only with ${requires.key}`);
    }

    /** Check a format of chart values, or of times with a `type` of 'date'. */
    checkFormat(v: unknown, path: string, type: 'number' | 'date' = 'number') {
        this.list.push(...validateChartFormat(v, path, type));
    }

    checkDate(v: unknown, path: string, required = false) {
        if (isNil(v)) {
            if (required) this.add(path, 'is required');
        } else if (!isString(v) || toEpochMs(v) == null) {
            this.add(path, `invalid date '${v}'`);
        }
    }

    checkField(name: unknown, path: string, fields: FieldIndex, required = false) {
        if (isNil(name)) {
            if (required) this.add(path, 'is required');
            return;
        }
        if (!isString(name)) {
            this.add(path, 'must be a string');
        } else if (fields && !fields.has(name)) {
            this.add(path, `unknown field '${name}'`);
        }
    }

    /** Report a field whose known type is not in `types`. */
    checkFieldType(name: unknown, types: string[], path: string, fields: FieldIndex) {
        const type = isString(name) ? fields?.get(name) : null;
        if (type && !types.includes(type)) {
            this.add(path, `field '${name}' has type '${type}', expected ${types.join(' or ')}`);
        }
    }

    /** Check a list of objects with unique string ids. Returns the ids found. */
    checkIdList(list: unknown, path: string, check: (it: PlainObject, path: string) => void) {
        const ids = new Set<string>();
        if (isNil(list)) return ids;
        if (!isArray(list)) {
            this.add(path, 'must be an array');
            return ids;
        }
        list.forEach((it, idx) => {
            const itPath = `${path}[${idx}]`;
            if (!isPlainObject(it)) {
                this.add(itPath, 'must be an object');
                return;
            }
            const {id} = it;
            if (!isString(id) || !id) {
                this.add(`${itPath}.id`, 'is required');
            } else if (ids.has(id)) {
                this.add(`${itPath}.id`, `duplicate id '${id}'`);
            } else if (id.includes('|')) {
                this.add(`${itPath}.id`, `must not contain '|'`);
            } else {
                ids.add(id);
            }
            check(it, itPath);
        });
        return ids;
    }

    /** Check a list of objects without ids. */
    checkList(list: unknown, path: string, check: (it: PlainObject, path: string) => void) {
        if (isNil(list)) return;
        if (!isArray(list)) {
            this.add(path, 'must be an array');
            return;
        }
        list.forEach((it, idx) => check(it, `${path}[${idx}]`));
    }

    checkRef(id: unknown, ids: Set<string>, kind: string, path: string) {
        if (isNil(id)) return;
        if (!isString(id) || !ids.has(id)) this.add(path, `unknown ${kind} '${id}'`);
    }

    /**
     * Check the `linkedTo` of each series in a list: it must name another series that is not
     * itself linked, and that splits by the same field or not at all.
     */
    checkLinkedSeries(list: unknown, path: string) {
        if (!isArray(list)) return;
        const byId = new Map<string, PlainObject>();
        list.forEach(it => {
            if (isPlainObject(it) && isString(it.id)) byId.set(it.id, it);
        });
        list.forEach((it, idx) => {
            const linkedTo = isPlainObject(it) ? it.linkedTo : null;
            if (isNil(linkedTo)) return;
            const itPath = `${path}[${idx}].linkedTo`,
                target = isString(linkedTo) ? byId.get(linkedTo) : null;
            if (!target) {
                this.add(itPath, `unknown series '${linkedTo}'`);
            } else if (target === it) {
                this.add(itPath, 'must name another series');
            } else if (!isNil(target.linkedTo)) {
                this.add(itPath, `series '${linkedTo}' is itself linked`);
            } else if (!isNil(target.splitBy) && target.splitBy !== it.splitBy) {
                this.add(
                    itPath,
                    `series '${linkedTo}' splits by '${target.splitBy}' - split this series by it too`
                );
            }
        });
    }

    /**
     * Check a `highchartsConfig`. Pass `allowed` false to report any value, for a spec from a
     * source the app does not trust: the config can set any Highcharts option, including HTML
     * formatters and URLs.
     */
    checkHighchartsConfig(v: unknown, path: string, allowed: boolean) {
        if (isNil(v)) return;
        if (!allowed) {
            this.add(path, 'not allowed - it can set any Highcharts option');
        } else if (!isPlainObject(v)) {
            this.add(path, 'must be an object');
        }
    }

    checkLegend(legend: unknown, path: string) {
        if (isNil(legend)) return;
        if (!this.checkObject(legend, LEGEND_KEYS, path)) return;
        const {enabled, position} = legend as ChartLegendSpec;
        this.checkBoolean(enabled, `${path}.enabled`);
        this.checkEnum(position, ['top', 'bottom', 'left', 'right'], `${path}.position`);
    }

    checkTooltip(tooltip: unknown, path: string) {
        if (isNil(tooltip)) return;
        if (!this.checkObject(tooltip, TOOLTIP_KEYS, path)) return;
        const {enabled, mode} = tooltip as ChartTooltipSpec;
        this.checkBoolean(enabled, `${path}.enabled`);
        this.checkEnum(mode, ['shared', 'single'], `${path}.mode`);
    }

    /** Check the keys a {@link ValueAxisSpec} shares across chart families. */
    checkValueAxis(axis: PlainObject, path: string, extraKeys: string[] = []) {
        this.checkObject(axis, [...VALUE_AXIS_KEYS, ...extraKeys], path);
        const {side, title, format, min, max, type} = axis as ValueAxisSpec;
        this.checkEnum(side, ['left', 'right'], `${path}.side`);
        this.checkString(title, `${path}.title`);
        this.checkFormat(format, `${path}.format`);
        // A log axis cannot draw a bound at or below zero.
        const positive = type === 'logarithmic';
        this.checkNumber(min, `${path}.min`, {positive});
        this.checkNumber(max, `${path}.max`, {positive});
        this.checkEnum(type, ['linear', 'logarithmic'], `${path}.type`);
    }

    checkValueLine(line: unknown, path: string, axisIds: Set<string>) {
        if (!this.checkObject(line, VALUE_LINE_KEYS, path)) return;
        const {axis, value, label, color, dashStyle} = line as ValueLineSpec;
        this.checkRef(axis, axisIds, 'axis', `${path}.axis`);
        this.checkNumber(value, `${path}.value`, {required: true});
        this.checkString(label, `${path}.label`);
        this.checkColor(color, `${path}.color`);
        this.checkEnum(dashStyle, DASH_STYLES, `${path}.dashStyle`);
    }
}

/** Field name to type (or null), for validation. @internal */
export type FieldIndex = Map<string, string>;

/** @internal */
export function indexFields(fields: ChartFieldLike[]): FieldIndex {
    if (isNil(fields)) return null;
    return new Map(fields.map(f => (isString(f) ? [f, null] : [f.name, f.type ?? null])));
}

/** @internal */
export const DASH_STYLES: ChartDashStyle[] = ['solid', 'dash', 'dot'];

/** @internal */
export const VALUE_AXIS_KEYS = ['id', 'side', 'title', 'format', 'min', 'max', 'type'];

const SERIES_NAME_RE = /^series(\d+)$/,
    LEGEND_KEYS = ['enabled', 'position'],
    TOOLTIP_KEYS = ['enabled', 'mode'],
    VALUE_LINE_KEYS = ['axis', 'value', 'label', 'color', 'dashStyle'];

function join(path: string, key: string) {
    return path ? `${path}.${key}` : key;
}
