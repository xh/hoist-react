/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import {logWarn, throwIf} from '@xh/hoist/utils/js';
import {
    cloneDeep,
    escape,
    filter,
    isPlainObject,
    isString,
    keys,
    mapValues,
    omit,
    omitBy,
    pick,
    toString
} from 'lodash';
import type {ReactNode} from 'react';
import {fmtCompactDate, fmtDate, fmtDateTime, fmtDateTimeSec, fmtTime} from '../FormatDate';
import {
    fmtBillions,
    fmtMillions,
    fmtNumber,
    fmtPercent,
    fmtPrice,
    fmtQuantity,
    fmtThousands
} from '../FormatNumber';
import type {FormatRef, FormatRegistrationConfig} from '../Formats';
import type {TextRenderer} from '../FormatUtils';
import {
    compactDateRenderer,
    compactDateTextRenderer,
    dateRenderer,
    dateTextRenderer,
    dateTimeRenderer,
    dateTimeSecRenderer,
    dateTimeSecTextRenderer,
    dateTimeTextRenderer,
    timeRenderer,
    timeTextRenderer
} from '../RenderDate';
import {
    billionsRenderer,
    billionsTextRenderer,
    millionsRenderer,
    millionsTextRenderer,
    numberRenderer,
    numberTextRenderer,
    percentRenderer,
    percentTextRenderer,
    priceRenderer,
    priceTextRenderer,
    quantityRenderer,
    quantityTextRenderer,
    thousandsRenderer,
    thousandsTextRenderer
} from '../RenderNumber';
import {
    checkValue,
    FORMAT_KIND_OPTIONS,
    FORMAT_OPTION_SPECS,
    type FormatKind
} from './FormatOptionSpecs';

/** The renderers a grid column takes from a format reference - one of the two is set. @internal */
export interface ColumnFormatRenderers {
    renderer: (v: any) => ReactNode;
    textRenderer: TextRenderer;

    /** True for a number format, which aligns right by default. */
    isNumber: boolean;
}

/**
 * Registry of named formats, behind the public `Formats` API.
 *
 * @internal - apps should use the public API on the {@link Formats} singleton.
 */
class FormatRegistry {
    private _entries: Map<string, FormatEntry> = null;
    private warnings = new Set<string>();

    /** Implementation for {@link Formats.register}. */
    register(config: FormatRegistrationConfig) {
        const {name, base, replace, ...opts} = config ?? ({} as FormatRegistrationConfig);
        throwIf(
            !isString(name) || !name,
            "Formats.register() | Must provide a 'name' for the format."
        );
        throwIf(
            !Object.hasOwn(BUILT_INS, base),
            `Formats.register() | '${name}' | 'base' must be one of ${keys(BUILT_INS).join(', ')}.`
        );
        const problems = this.checkOptions(opts, base, BUILT_INS[base].kind, '');
        throwIf(problems.length, `Formats.register() | '${name}' | ${problems.join('; ')}`);

        // A repeat of an app registration, e.g. when hot reload re-runs an app's format module.
        const existing = this.entries.get(name),
            isRepeat = existing?.isApp && existing.base === base;
        if (existing && !replace && !isRepeat) {
            logWarn(
                `Formats.register() | '${name}' is already a format, so the existing format was kept. ` +
                    `Pass 'replace: true' to override it, or register under another name.`,
                'Formats'
            );
            return;
        }
        this.entries.set(name, {base, opts: omitBy(opts, it => it === undefined), isApp: true});
    }

    /** Implementation for {@link Formats.names}. */
    get names(): string[] {
        return [...this.entries.keys()];
    }

    /** Implementation for {@link Formats.getFormatter}. */
    getFormatter(ref: FormatRef, output: FormatOutput = 'node'): (v: any) => any {
        const resolved = this.resolve(ref);
        if (!resolved) return v => fallbackFormat(v, output);

        const {builtIn, opts} = resolved;
        switch (output) {
            case 'text':
                return builtIn.textRenderer(textOptions(opts));
            case 'html':
                return isNumberKind(builtIn.kind)
                    ? v => builtIn.fmt(v, {...escapeOptions(opts), asHtml: true})
                    : v => escape(builtIn.fmt(v, {...opts, asHtml: true}) as string);
            default:
                return builtIn.renderer(opts);
        }
    }

    /**
     * The cheapest renderer that draws a format reference in a grid column: the text renderer of
     * its format, or its renderer if an option needs markup.
     */
    getColumnRenderers(ref: FormatRef): ColumnFormatRenderers {
        const resolved = this.resolve(ref);
        if (!resolved) {
            return {renderer: null, textRenderer: v => fallbackFormat(v, 'text'), isNumber: false};
        }

        const {builtIn, opts} = resolved,
            isNumber = isNumberKind(builtIn.kind);
        return needsMarkup(opts)
            ? {renderer: builtIn.renderer(opts), textRenderer: null, isNumber}
            : {renderer: null, textRenderer: builtIn.textRenderer(opts), isNumber};
    }

    /** Implementation for {@link Formats.validate}. */
    validate(ref: unknown, path: string = ''): string[] {
        const at = (key: string) => (path ? `${path}.${key}` : key),
            lead = path ? `${path}: ` : '';

        if (isString(ref)) {
            return this.entries.has(ref) ? [] : [`${lead}${this.unknownName(ref)}`];
        }
        if (!isPlainObject(ref)) {
            return [`${lead}must be a format name, or an object with a 'name' and options`];
        }

        const {name, ...opts} = ref as PlainObject;
        if (name == null) return [`${at('name')}: is required`];
        if (!isString(name)) return [`${at('name')}: must be a string`];

        const entry = this.entries.get(name);
        if (!entry) return [`${at('name')}: ${this.unknownName(name)}`];

        return this.checkOptions(opts, name, BUILT_INS[entry.base].kind, path);
    }

    /** Implementation for {@link Formats.getSchema}. */
    getSchema(type?: 'number' | 'date'): PlainObject {
        const kinds: FormatKind[] =
                type === 'number'
                    ? ['number', 'quantity']
                    : type === 'date'
                      ? ['date', 'compactDate']
                      : ['number', 'quantity', 'date', 'compactDate'],
            namesOf = (kind: FormatKind) =>
                filter(this.names, it => BUILT_INS[this.entries.get(it).base].kind === kind),
            allNames = kinds.flatMap(namesOf);

        const objectSchemas = kinds
            .filter(kind => namesOf(kind).length)
            .map(kind => ({
                type: 'object',
                properties: {
                    name: {enum: namesOf(kind), description: 'Name of the format.'},
                    ...Object.fromEntries(
                        FORMAT_KIND_OPTIONS[kind].map(key => {
                            const {schema, description} = FORMAT_OPTION_SPECS[key];
                            return [key, {...cloneDeep(schema), description}];
                        })
                    )
                },
                required: ['name'],
                additionalProperties: false
            }));

        return {
            $schema: 'https://json-schema.org/draft/2020-12/schema',
            description:
                'A format: the name of a format, or an object with the name and options of a format.',
            anyOf: [{type: 'string', enum: allNames}, ...objectSchemas]
        };
    }

    /** Restore the built-in formats, removing all registrations. For tests. */
    reset() {
        this._entries = null;
        this.warnings.clear();
    }

    //------------------
    // Implementation
    //------------------
    /** Registered formats by name, starting with the built-ins on first use. */
    private get entries(): Map<string, FormatEntry> {
        this._entries ??= new Map(
            keys(BUILT_INS).map(name => [name, {base: name as FormatEntry['base'], opts: {}}])
        );
        return this._entries;
    }

    /**
     * The built-in formatter and options of a reference, or null for a reference without a known
     * name. Drops options that the formatter does not take or that hold bad values, with a warning.
     */
    private resolve(ref: FormatRef): {builtIn: BuiltInFormat; opts: PlainObject} {
        const name = isString(ref) ? ref : isPlainObject(ref) ? (ref as PlainObject).name : null,
            entry = isString(name) ? this.entries.get(name) : null;
        if (!entry) {
            this.warnOnce(
                isString(name)
                    ? `Format '${name}' not found - has it been registered via Formats.register()? Rendering values as text.`
                    : 'Format reference has no name - rendering values as text.'
            );
            return null;
        }

        const builtIn = BUILT_INS[entry.base],
            refOpts = isString(ref) ? {} : omit(ref, 'name'),
            merged = pick({...entry.opts, ...refOpts}, FORMAT_KIND_OPTIONS[builtIn.kind]),
            opts = omitBy(merged, (v, key) => {
                if (v === undefined) return true;
                const problems = [];
                checkValue(v, FORMAT_OPTION_SPECS[key].schema, key, problems);
                problems.forEach(it => this.warnOnce(`Format '${name}' | ignoring ${it}`));
                return problems.length > 0;
            });
        return {builtIn, opts};
    }

    private checkOptions(opts: PlainObject, name: string, kind: FormatKind, path: string) {
        const allowed = FORMAT_KIND_OPTIONS[kind],
            problems: string[] = [];
        keys(opts).forEach(key => {
            const keyPath = path ? `${path}.${key}` : key,
                v = opts[key];
            if (v === undefined) return;
            if (!Object.hasOwn(FORMAT_OPTION_SPECS, key)) {
                problems.push(`${keyPath}: unknown option`);
            } else if (!allowed.includes(key)) {
                problems.push(
                    `${keyPath}: not an option of '${name}' - expected ${allowed.join(', ')}`
                );
            } else {
                checkValue(v, FORMAT_OPTION_SPECS[key].schema, keyPath, problems);
            }
        });
        return problems;
    }

    private unknownName(name: string): string {
        return `unknown format '${name}' - expected one of ${this.names.join(', ')}`;
    }

    private warnOnce(msg: string) {
        if (this.warnings.has(msg)) return;
        this.warnings.add(msg);
        logWarn(msg, 'Formats');
    }
}

/** Singleton instance of the format registry. @internal */
export const formatRegistry = new FormatRegistry();

//---------------
// Implementation
//---------------
type FormatOutput = 'node' | 'html' | 'text';

interface FormatEntry {
    base: FormatRegistrationConfig['base'];
    opts: PlainObject;
    isApp?: boolean;
}

interface BuiltInFormat {
    kind: FormatKind;
    fmt: (v: any, opts?: PlainObject) => ReactNode;
    renderer: (opts?: PlainObject) => (v: any) => ReactNode;
    textRenderer: (opts?: PlainObject) => TextRenderer;
}

const BUILT_INS: Record<FormatRegistrationConfig['base'], BuiltInFormat> = {
    number: {
        kind: 'number',
        fmt: fmtNumber,
        renderer: numberRenderer,
        textRenderer: numberTextRenderer
    },
    thousands: {
        kind: 'number',
        fmt: fmtThousands,
        renderer: thousandsRenderer,
        textRenderer: thousandsTextRenderer
    },
    millions: {
        kind: 'number',
        fmt: fmtMillions,
        renderer: millionsRenderer,
        textRenderer: millionsTextRenderer
    },
    billions: {
        kind: 'number',
        fmt: fmtBillions,
        renderer: billionsRenderer,
        textRenderer: billionsTextRenderer
    },
    quantity: {
        kind: 'quantity',
        fmt: fmtQuantity,
        renderer: quantityRenderer,
        textRenderer: quantityTextRenderer
    },
    price: {
        kind: 'number',
        fmt: fmtPrice,
        renderer: priceRenderer,
        textRenderer: priceTextRenderer
    },
    percent: {
        kind: 'number',
        fmt: fmtPercent,
        renderer: percentRenderer,
        textRenderer: percentTextRenderer
    },
    date: {kind: 'date', fmt: fmtDate, renderer: dateRenderer, textRenderer: dateTextRenderer},
    dateTime: {
        kind: 'date',
        fmt: fmtDateTime,
        renderer: dateTimeRenderer,
        textRenderer: dateTimeTextRenderer
    },
    dateTimeSec: {
        kind: 'date',
        fmt: fmtDateTimeSec,
        renderer: dateTimeSecRenderer,
        textRenderer: dateTimeSecTextRenderer
    },
    time: {kind: 'date', fmt: fmtTime, renderer: timeRenderer, textRenderer: timeTextRenderer},
    compactDate: {
        kind: 'compactDate',
        fmt: fmtCompactDate,
        renderer: compactDateRenderer,
        textRenderer: compactDateTextRenderer
    }
};

function isNumberKind(kind: FormatKind): boolean {
    return kind === 'number' || kind === 'quantity';
}

/** True if an option holds a value that only markup can draw. */
function needsMarkup(opts: PlainObject): boolean {
    return keys(opts).some(key => FORMAT_OPTION_SPECS[key].needsMarkup?.(opts[key]));
}

/** The options a text renderer can draw. */
function textOptions(opts: PlainObject): PlainObject {
    return omitBy(opts, (v, key) => FORMAT_OPTION_SPECS[key].needsMarkup?.(v));
}

/**
 * Number options with their text made safe for an HTML string, which the `fmt*` functions build
 * from these values as given.
 */
function escapeOptions(opts: PlainObject): PlainObject {
    return mapValues(opts, (v, key) => {
        if (isString(v)) return escape(v);
        if (key === 'colorSpec' && isPlainObject(v)) {
            return mapValues(v, it =>
                isPlainObject(it) ? mapValues(it, escapeValue) : escapeValue(it)
            );
        }
        return v;
    });
}

function escapeValue(v: any) {
    return isString(v) ? escape(v) : v;
}

/** Plain rendering of a value, for a reference without a known name. */
function fallbackFormat(v: any, output: FormatOutput): string {
    const ret = v == null ? '' : toString(v);
    return output === 'html' ? escape(ret) : ret;
}
