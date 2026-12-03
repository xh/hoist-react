/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import {every, isBoolean, isFinite, isNil, isPlainObject, isString, keys, some} from 'lodash';
import type {
    CompactDateFormatRefOptions,
    DateFormatRefOptions,
    FormatRefOptions,
    NumberFormatRefOptions,
    QuantityFormatRefOptions
} from '../Formats';

/**
 * The options of a format reference, one entry per option. The `Formats` option types, the
 * validator, the JSON Schema and the choice between text and markup all read this table.
 *
 * `schema` uses a small subset of JSON Schema - `type`, `const`, `minimum`, `maximum`, `anyOf`,
 * `properties` and `additionalProperties` - that {@link checkValue} interprets.
 * @internal
 */
export interface FormatOptionSpec {
    /** One-line description, for the JSON Schema. */
    description: string;

    /** JSON Schema for the option's value. */
    schema: PlainObject;

    /** True if the value needs markup, which a plain text output cannot draw. */
    needsMarkup?: (v: any) => boolean;
}

/** The kinds of built-in formatter, each with its own options. @internal */
export type FormatKind = 'number' | 'quantity' | 'date' | 'compactDate';

const BOOLEAN = {type: 'boolean'},
    STRING = {type: 'string'},
    PRECISION = {type: 'integer', minimum: 0, maximum: 12},
    COLOR = {
        anyOf: [STRING, {type: 'object', additionalProperties: {anyOf: [STRING, {type: 'number'}]}}]
    };

/** @internal */
export const FORMAT_OPTION_SPECS: {[K in keyof FormatRefOptions]-?: FormatOptionSpec} = {
    // Number options
    precision: {
        description: "Decimal places, or 'auto' to choose them by the size of the value.",
        schema: {anyOf: [{const: 'auto'}, PRECISION]}
    },
    zeroPad: {
        description: 'True to pad with zeros to the precision, or the minimum places to pad.',
        schema: {anyOf: [BOOLEAN, PRECISION]}
    },
    withCommas: {description: 'True to separate thousands with commas.', schema: BOOLEAN},
    omitFourDigitComma: {
        description: 'True to omit the comma from a whole number of four digits.',
        schema: BOOLEAN
    },
    withPlusSign: {description: "True to prefix positive values with '+'.", schema: BOOLEAN},
    withSignGlyph: {
        description: 'True to prefix values with an up or down arrow by sign.',
        schema: BOOLEAN,
        needsMarkup: v => v === true
    },
    ledger: {
        description: 'True to show negative values in parentheses.',
        schema: BOOLEAN
    },
    forceLedgerAlign: {
        description:
            'True to reserve the width of a closing parenthesis on positive ledger values.',
        schema: BOOLEAN
    },
    strictZero: {
        description: 'False to show values that round to zero as zero.',
        schema: BOOLEAN
    },
    prefix: {
        description: "Text to show between the sign and the digits, such as '$'.",
        schema: STRING
    },
    label: {
        description: "Text to append, or true for the format's unit label, such as 'm'.",
        schema: {anyOf: [STRING, BOOLEAN]}
    },
    labelCls: {
        description: 'CSS class of a span around the label.',
        schema: STRING,
        needsMarkup: v => isString(v) && v !== ''
    },
    colorSpec: {
        description:
            'True to color values by sign, or a CSS class or style object for pos, neg and neutral.',
        schema: {
            anyOf: [
                BOOLEAN,
                {
                    type: 'object',
                    properties: {pos: COLOR, neg: COLOR, neutral: COLOR},
                    additionalProperties: false
                }
            ]
        },
        needsMarkup: v => isPlainObject(v) && some(v, it => !isNil(it) && !isString(it))
    },
    zeroDisplay: {description: 'Text to show for zero.', schema: STRING},
    tooltip: {
        description: 'True to show a tooltip with the full-precision value.',
        schema: BOOLEAN,
        needsMarkup: v => v === true
    },
    useMillions: {
        description: 'True to show values of a million or more in millions.',
        schema: BOOLEAN
    },
    useBillions: {
        description: 'True to show values of a billion or more in billions.',
        schema: BOOLEAN
    },
    lossless: {
        description: 'True to scale to millions or billions only when no precision is lost.',
        schema: BOOLEAN
    },

    // Number and date options
    nullDisplay: {description: 'Text to show for a null value.', schema: STRING},

    // Date options
    fmt: {
        description:
            "MomentJS format string. Wrap literal text in square brackets, as in '[on] MMM D'.",
        schema: STRING
    },
    sameDayFmt: {description: 'MomentJS format string for a date today.', schema: STRING},
    nearFmt: {
        description: 'MomentJS format string for a date within distantThreshold months.',
        schema: STRING
    },
    distantFmt: {
        description: 'MomentJS format string for a date beyond distantThreshold months.',
        schema: STRING
    },
    distantThreshold: {
        description: 'Months from the current month within which a date is near.',
        schema: {type: 'integer', minimum: 0}
    }
};

const NUMBER_KEYS = keyList<NumberFormatRefOptions>()([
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
    'label',
    'labelCls',
    'colorSpec',
    'nullDisplay',
    'zeroDisplay',
    'tooltip'
]);

/** The option names that each kind of formatter takes. @internal */
export const FORMAT_KIND_OPTIONS: Record<FormatKind, readonly string[]> = {
    number: NUMBER_KEYS,
    quantity: keyList<QuantityFormatRefOptions>()([
        ...NUMBER_KEYS,
        'useMillions',
        'useBillions',
        'lossless'
    ]),
    date: keyList<DateFormatRefOptions>()(['fmt', 'nullDisplay']),
    compactDate: keyList<CompactDateFormatRefOptions>()([
        'sameDayFmt',
        'nearFmt',
        'distantFmt',
        'distantThreshold',
        'nullDisplay'
    ])
};

/**
 * Check a value against a schema from {@link FORMAT_OPTION_SPECS}, adding a problem for each bad
 * value, led by its path.
 * @internal
 */
export function checkValue(v: any, schema: PlainObject, path: string, problems: string[]) {
    const {anyOf, properties, additionalProperties} = schema;
    if (anyOf) {
        // Report problems within an object, when it is the only branch of its type.
        const sameType = anyOf.filter(it => matchesType(v, it));
        if (sameType.length === 1 && sameType[0].type === 'object') {
            checkValue(v, sameType[0], path, problems);
        } else if (!sameType.some(it => isValid(v, it))) {
            problems.push(`${path}: must be ${describeSchema(schema)}`);
        }
        return;
    }

    if (!isValid(v, {...schema, properties: null, additionalProperties: null})) {
        problems.push(`${path}: must be ${describeSchema(schema)}`);
        return;
    }

    if (schema.type === 'object') {
        keys(v).forEach(key => {
            const keyPath = `${path}.${key}`,
                keySchema = properties?.[key] ?? additionalProperties;
            if (v[key] === undefined) return;
            if (!keySchema) {
                problems.push(`${keyPath}: unknown key - expected ${keys(properties).join(', ')}`);
            } else {
                checkValue(v[key], keySchema, keyPath, problems);
            }
        });
    }
}

//---------------
// Implementation
//---------------
/**
 * Returns `keys`, checked at compile time to list every option of T, and only options of T.
 */
function keyList<T>() {
    return <const K extends readonly (keyof T & string)[]>(
        keys: K &
            ([Exclude<keyof T, K[number]>] extends [never]
                ? unknown
                : {missingOptions: Exclude<keyof T, K[number]>})
    ): K => keys;
}

function matchesType(v: any, schema: PlainObject): boolean {
    if ('const' in schema) return typeof v === typeof schema.const;
    switch (schema.type) {
        case 'boolean':
            return isBoolean(v);
        case 'string':
            return isString(v);
        case 'number':
        case 'integer':
            return isFinite(v);
        case 'object':
            return isPlainObject(v);
        default:
            return !!schema.anyOf;
    }
}

function isValid(v: any, schema: PlainObject): boolean {
    const {anyOf, minimum, maximum, properties, additionalProperties} = schema;
    if (anyOf) return anyOf.some(it => isValid(v, it));
    if ('const' in schema) return v === schema.const;
    if (!matchesType(v, schema)) return false;
    if (schema.type === 'integer' && !Number.isInteger(v)) return false;
    if (minimum != null && v < minimum) return false;
    if (maximum != null && v > maximum) return false;
    if (schema.type === 'object' && (properties || additionalProperties != null)) {
        return every(keys(v), key => {
            if (v[key] === undefined) return true;
            const keySchema = properties?.[key] ?? additionalProperties;
            return !!keySchema && isValid(v[key], keySchema);
        });
    }
    return true;
}

function describeSchema(schema: PlainObject): string {
    const {anyOf, type, minimum, maximum} = schema;
    if (anyOf) {
        const parts = anyOf.map(describeSchema),
            last = parts.pop();
        return parts.length ? `${parts.join(', ')} or ${last}` : last;
    }
    if ('const' in schema) return `'${schema.const}'`;
    switch (type) {
        case 'integer':
            if (minimum != null && maximum != null) {
                return `an integer from ${minimum} to ${maximum}`;
            }
            return minimum != null ? `an integer of ${minimum} or more` : 'an integer';
        case 'object':
            return 'an object';
        default:
            return `a ${type}`;
    }
}
