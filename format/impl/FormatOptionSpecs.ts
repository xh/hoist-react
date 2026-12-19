/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import {
    cloneDeep,
    every,
    includes,
    inRange,
    isBoolean,
    isInteger,
    isPlainObject,
    isString
} from 'lodash';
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
 * @internal
 */
export interface FormatOptionSpec {
    /** One-line description, for the JSON Schema. */
    description: string;

    /** The values the option takes. */
    type: FormatValueType;

    /** True if the value needs markup, which a plain text output cannot draw. */
    needsMarkup?: (v: any) => boolean;
}

/**
 * A kind of option value. Every option also takes null, which Hoist treats as no value and passes
 * to the formatter as is, so none of these lists null.
 * @internal
 */
export interface FormatValueType {
    /** JSON Schema for the value. */
    schema: PlainObject;

    /** True if the value is valid. */
    check: (v: any) => boolean;

    /** What a valid value is, for a problem message. */
    expects: string;
}

/** The kinds of built-in formatter, each with its own options. @internal */
export type FormatKind = 'number' | 'quantity' | 'date' | 'compactDate';

// Class names are the only markup that a reference adds to a cell's attributes. They cannot end
// the attribute.
const CLASS_NAMES_PATTERN = '^[A-Za-z0-9_ -]*$',
    CLASS_NAMES_RE = new RegExp(CLASS_NAMES_PATTERN),
    CLASS_NAMES_DESC = "CSS class names of letters, digits, '_', '-' and spaces",
    CLASS_NAMES_SCHEMA = {
        type: 'string',
        pattern: CLASS_NAMES_PATTERN,
        description: CLASS_NAMES_DESC
    },
    PRECISION_SCHEMA = {type: 'integer', minimum: 0, maximum: 12},
    NULL_SCHEMA = {type: 'null'},
    COLOR_CLASS_SCHEMA = {anyOf: [CLASS_NAMES_SCHEMA, NULL_SCHEMA]},
    COLOR_KEYS = ['pos', 'neg', 'neutral'];

const isPrecision = (v: any) => isInteger(v) && inRange(v, 0, 13),
    isClassNames = (v: any) => isString(v) && CLASS_NAMES_RE.test(v),
    isColorClass = (v: any) => v === null || isClassNames(v);

const BOOLEAN: FormatValueType = {
        schema: {type: 'boolean'},
        check: isBoolean,
        expects: 'a boolean'
    },
    STRING: FormatValueType = {
        schema: {type: 'string'},
        check: isString,
        expects: 'a string'
    },
    PRECISION: FormatValueType = {
        schema: {anyOf: [{const: 'auto'}, PRECISION_SCHEMA]},
        check: v => v === 'auto' || isPrecision(v),
        expects: "'auto', an integer from 0 to 12"
    },
    ZERO_PAD: FormatValueType = {
        schema: {anyOf: [{type: 'boolean'}, PRECISION_SCHEMA]},
        check: v => isBoolean(v) || isPrecision(v),
        expects: 'a boolean, an integer from 0 to 12'
    },
    LABEL: FormatValueType = {
        schema: {anyOf: [{type: 'string'}, {type: 'boolean'}]},
        check: v => isString(v) || isBoolean(v),
        expects: 'a string, a boolean'
    },
    CLASS_NAMES: FormatValueType = {
        schema: CLASS_NAMES_SCHEMA,
        check: isClassNames,
        expects: CLASS_NAMES_DESC
    },
    COLOR_SPEC: FormatValueType = {
        schema: {
            anyOf: [
                {type: 'boolean'},
                {
                    type: 'object',
                    properties: {
                        pos: COLOR_CLASS_SCHEMA,
                        neg: COLOR_CLASS_SCHEMA,
                        neutral: COLOR_CLASS_SCHEMA
                    },
                    additionalProperties: false
                }
            ]
        },
        check: v =>
            isBoolean(v) ||
            (isPlainObject(v) &&
                every(
                    v,
                    (it, key) => it === undefined || (includes(COLOR_KEYS, key) && isColorClass(it))
                )),
        expects: 'a boolean, an object of CSS class names for pos, neg and neutral'
    },
    NON_NEGATIVE_INTEGER: FormatValueType = {
        schema: {type: 'integer', minimum: 0},
        check: v => isInteger(v) && v >= 0,
        expects: 'an integer of 0 or more'
    };

/** @internal */
export const FORMAT_OPTION_SPECS: {[K in keyof FormatRefOptions]-?: FormatOptionSpec} = {
    // Number options
    precision: {
        description:
            "Decimal places, 'auto' to choose them by the size of the value, or null for full precision.",
        type: PRECISION
    },
    zeroPad: {
        description: 'True to pad with zeros to the precision, or the minimum places to pad.',
        type: ZERO_PAD
    },
    withCommas: {description: 'True to separate thousands with commas.', type: BOOLEAN},
    omitFourDigitComma: {
        description: 'True to omit the comma from a whole number of four digits.',
        type: BOOLEAN
    },
    withPlusSign: {description: "True to prefix positive values with '+'.", type: BOOLEAN},
    withSignGlyph: {
        description: 'True to prefix values with an up or down arrow by sign.',
        type: BOOLEAN,
        needsMarkup: v => v === true
    },
    ledger: {
        description: 'True to show negative values in parentheses.',
        type: BOOLEAN
    },
    forceLedgerAlign: {
        description:
            'True to reserve the width of a closing parenthesis on positive ledger values.',
        type: BOOLEAN
    },
    strictZero: {
        description: 'False to show values that round to zero as zero.',
        type: BOOLEAN
    },
    prefix: {
        description: "Text to show between the sign and the digits, such as '$'.",
        type: STRING
    },
    label: {
        description: "Text to append, or true for the format's unit label, such as 'm'.",
        type: LABEL
    },
    labelCls: {
        description: 'CSS class of a span around the label.',
        type: CLASS_NAMES,
        needsMarkup: v => isString(v) && v !== ''
    },
    colorSpec: {
        description:
            'True to color values by sign, or a CSS class for each of pos, neg and neutral.',
        type: COLOR_SPEC
    },
    zeroDisplay: {description: 'Text to show for zero.', type: STRING},
    tooltip: {
        description: 'True to show a tooltip with the full-precision value.',
        type: BOOLEAN,
        needsMarkup: v => v === true
    },
    useThousands: {
        description: 'True to show values of a thousand or more in thousands.',
        type: BOOLEAN
    },
    useMillions: {
        description: 'True to show values of a million or more in millions.',
        type: BOOLEAN
    },
    useBillions: {
        description: 'True to show values of a billion or more in billions.',
        type: BOOLEAN
    },
    useTrillions: {
        description: 'True to show values of a trillion or more in trillions.',
        type: BOOLEAN
    },
    unscaledPrecision: {
        description:
            'Decimal places of a value shown without a unit. Default 0, or full with lossless.',
        type: PRECISION
    },
    lossless: {
        description: 'True to show a value in a unit only if it fits at precision.',
        type: BOOLEAN
    },

    // Number and date options
    nullDisplay: {description: 'Text to show for a null value.', type: STRING},

    // Date options
    fmt: {
        description:
            "MomentJS format string. Wrap literal text in square brackets, as in '[on] MMM D'.",
        type: STRING
    },
    sameDayFmt: {description: 'MomentJS format string for a date today.', type: STRING},
    nearFmt: {
        description: 'MomentJS format string for a date within distantThreshold months.',
        type: STRING
    },
    distantFmt: {
        description: 'MomentJS format string for a date beyond distantThreshold months.',
        type: STRING
    },
    distantThreshold: {
        description: 'Months from the current month within which a date is near.',
        type: NON_NEGATIVE_INTEGER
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
        'useThousands',
        'useMillions',
        'useBillions',
        'useTrillions',
        'unscaledPrecision',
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
 * The problem with an option's value, led by its path, or null if the value is valid.
 * @internal
 */
export function optionProblem(key: string, v: any, path: string = key): string {
    const {type} = FORMAT_OPTION_SPECS[key];
    return v === null || type.check(v) ? null : `${path}: must be ${type.expects} or null`;
}

/**
 * JSON Schema for an option, with its description.
 * @internal
 */
export function optionSchema(key: string): PlainObject {
    const {type, description} = FORMAT_OPTION_SPECS[key],
        {schema} = type;
    return {anyOf: cloneDeep([...(schema.anyOf ?? [schema]), NULL_SCHEMA]), description};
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
