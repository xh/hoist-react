/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

import {type PlainObject, XH} from '@xh/hoist/core';
import type {RuleLike} from '@xh/hoist/data/validation/Types';
import {isLocalDate, LocalDate} from '@xh/hoist/utils/datetime';
import {throwIf, withDefault} from '@xh/hoist/utils/js';
import {Rule} from './validation/Rule';
import equal from 'fast-deep-equal';
import {isDate, isString, toNumber, isFinite, startCase, isFunction, castArray} from 'lodash';
import DOMPurify from 'dompurify';

/**
 * Constructor arguments for a Hoist data package Field.
 */
export interface FieldSpec {
    /** Unique key representing this field. */
    name: string;

    /**
     * Data type, used to parse incoming values. Default `'auto'` indicates no conversion.
     *
     * `int` and `number` read `NaN`, `Infinity` and values they cannot parse as null, the way JSON writes them.
     *
     * Declare a 64-bit integer that arrives as a `bigint` as `int` or `number`, or as `date` or
     * `localDate` if it holds epoch milliseconds. These types convert it to a number, and throw if
     * it is outside the safe integer range. An `auto` or `json` field stores a `bigint` as is, and
     * `JSON.stringify` then throws on the record's values.
     */
    type?: FieldType;

    /**
     *  User-facing / longer name for display, defaults to `name`
     *  transformed via `genDisplayName()` (e.g. 'myField' translates to 'My Field').
     */
    displayName?: string;

    /**
     * Shorter name for headers, where space is tight - a grid column's default `headerName`, and a
     * pivot grid's headers. Choosers, menus and exports keep `displayName`. Defaults to
     * `displayName`.
     */
    shortDisplayName?: string;

    /** Supplementary descriptive text for this field, for use in tooltips and other UI. */
    description?: string;

    /**
     * Value to be used for records with a null, or non-existent value. Parsed per `type` when the
     * Field is constructed.
     */
    defaultValue?: any;

    /** True if this field is intended to be used for grouping.  Defaults to false. */
    isDimension?: boolean;

    /** Rules to apply to this field. */
    rules?: RuleLike[];

    /**
     * True to enable built-in XSS (cross-site scripting) protection to all incoming String values
     * using {@link https://github.com/cure53/DOMPurify | DOMPurify}.
     *
     * DOMPurify provides fast escaping of dangerous HTML, scripting, and other content that can be
     * used to execute XSS attacks, while allowing common and expected HTML and style tags.
     *
     * This feature does exact a minor performance penalty during data parsing, which can be
     * significant in aggregate for very large stores containing records with many `string` fields.
     *
     * For extra safety, apps which are open to potentially-untrusted users or display other
     * potentially dangerous string content can opt into this setting app-wide via
     * {@link AppSpec.enableXssProtection}. Field-level setting will override any app-level default.
     *
     * Note: this flag and its default behavior was changed as of Hoist v77 to be `false`, i.e.
     * Store-level XSS protection *disabled* by default, in keeping with Hoist's primary use-case:
     * building secured internal apps with large datasets and tight performance tolerances.
     */
    enableXssProtection?: boolean;

    /**
     * Function computing this field's value from the record's other values, making it a *derived*
     * field. Values are computed each time a record is built, on load and on each update, and
     * parsed per `type`, `defaultValue` and `enableXssProtection`. A loaded value is ignored:
     *
     * ```ts
     * {name: 'marketValue', dependsOn: ['quantity', 'price'], derivedFn: d => d.quantity * d.price}
     * ```
     *
     * Requires `dependsOn`. Derived fields are read-only - {@link Store.modifyRecords} throws on a
     * write to one, and a grid column bound to one is never editable. A `projectionOnly` Store,
     * such as one connected to a Cube View, adopts derived values from its provider and does not
     * compute them.
     *
     * On a {@link CubeField}, `aggregator` sets the value on group rows and pivot cells. A product
     * such as the market value above takes `'SUM'`. A ratio such as P&L in bps takes `'DERIVED'`,
     * which runs the function again on each row's aggregates.
     *
     * Wrap a computed denominator in {@link snapToZero}. Rounding can leave a total slightly off
     * zero, and a ratio over it is huge. Pass a tolerance to suit the units of the field.
     */
    derivedFn?: DerivedFn;

    /**
     * Names of the fields read by `derivedFn` - required with it, and may be empty. Each must be a
     * field on the same Store or Cube, and may itself be derived. The function can also read the
     * record's `id`, which is not a field and is not named here. A Cube Query that includes a
     * field with the `'DERIVED'` aggregator includes these as well.
     */
    dependsOn?: string[];
}

/** Computes a derived field from the other values on a record or View row. */
export type DerivedFn = (data: PlainObject) => any;

/**
 * Metadata for an individual data field within a {@link StoreRecord}.
 *
 * @mcpHint metadata for a data field within a Store or Cube
 */
export class Field {
    get isField() {
        return true;
    }

    /** True if this field is computed from other fields - see {@link FieldSpec.derivedFn}. */
    get isDerived(): boolean {
        return !!this.derivedFn;
    }

    readonly name: string;
    readonly type: FieldType;
    readonly displayName: string;
    readonly shortDisplayName: string;
    readonly description: string;
    readonly defaultValue: any;
    readonly isDimension: boolean;
    readonly rules: Rule[];
    readonly enableXssProtection: boolean;
    readonly derivedFn: DerivedFn;
    readonly dependsOn: string[];

    constructor({
        name,
        type = 'auto',
        displayName,
        shortDisplayName,
        description,
        defaultValue = null,
        isDimension = false,
        rules = [],
        enableXssProtection = XH.appSpec.enableXssProtection,
        derivedFn = null,
        dependsOn = null
    }: FieldSpec) {
        this.name = name;
        this.type = type;
        this.displayName = withDefault(displayName, genDisplayName(name));
        this.shortDisplayName = withDefault(shortDisplayName, this.displayName);
        this.description = description;
        this.isDimension = isDimension;
        this.rules = this.processRuleSpecs(rules);
        this.enableXssProtection = enableXssProtection;
        this.defaultValue = this.parseValueInternal(defaultValue);
        this.derivedFn = derivedFn;
        this.dependsOn = dependsOn;

        throwIf(
            derivedFn && !dependsOn,
            `Field '${name}' sets 'derivedFn' without 'dependsOn' - name the fields it reads, or pass [].`
        );
        throwIf(
            dependsOn && !derivedFn,
            `Field '${name}' sets 'dependsOn' without 'derivedFn' - it applies to derived fields only.`
        );
    }

    parseVal(val: any): any {
        return val == null ? this.defaultValue : this.parseValueInternal(val);
    }

    isEqual(val1: any, val2: any): boolean {
        return equal(val1, val2);
    }

    //------------------------
    // Implementation
    //------------------------
    private processRuleSpecs(ruleSpecs: RuleLike[]): Rule[] {
        return ruleSpecs.map(spec => {
            if (spec instanceof Rule) return spec;
            if (isFunction(spec)) return new Rule({check: spec});
            return new Rule(spec);
        });
    }

    private parseValueInternal(raw: any): any {
        return parseFieldValue(raw, this.type, null, this.enableXssProtection, this.name);
    }
}

/**
 * Parse a value according to a field type.
 * @param val - raw value to parse.
 * @param type - data type of the field to use for possible conversion.
 * @param defaultValue - value to parse and return if `val` undefined or null.
 * @param enableXssProtection - true to enable XSS (cross-site scripting) protection.
 *      See {@link FieldSpec.enableXssProtection} for additional details.
 * @param fieldName - name of the field, for use in exception messages.
 * @returns resulting value, potentially parsed or cast as per type.
 */
export function parseFieldValue(
    val: any,
    type: FieldType,
    defaultValue: any = null,
    enableXssProtection: boolean = XH.appSpec.enableXssProtection,
    fieldName: string = null
): any {
    if (val === undefined || val === null) val = defaultValue;
    if (val === null) return val;

    switch (type) {
        case 'tags':
            val = castArray(val);
            val = val.map(v => {
                v = !enableXssProtection || !isString(v) ? v : sanitizeVal(v);
                return v.toString();
            });
            return val;
        case 'auto':
        case 'json':
            return !enableXssProtection || !isString(val) ? val : sanitizeVal(val);
        case 'int':
            val = toNumber(convertBigInt(val, type, fieldName));
            return isFinite(val) ? Math.trunc(val) : null;
        case 'number':
            val = toNumber(convertBigInt(val, type, fieldName));
            return isFinite(val) ? val : null;
        case 'bool':
            return !!val;
        case 'pwd':
        case 'string':
            val = !enableXssProtection || !isString(val) ? val : sanitizeVal(val);
            return val.toString();
        case 'date':
            val = convertBigInt(val, type, fieldName);
            val = isLocalDate(val) ? val.date : isDate(val) ? val : new Date(val);
            return isNaN(val.getTime()) ? INVALID_DATE : val;
        case 'localDate':
            val = convertBigInt(val, type, fieldName);
            if (isLocalDate(val)) return val;
            // `get` parses strict 'YYYYMMDD'/'YYYY-MM-DD' strings; `from` coerces Date/number/moment.
            return isString(val) ? LocalDate.get(val) : LocalDate.from(val);
    }

    throw XH.exception(`Unknown field type '${type}'`);
}

/** Convert a `bigint` to a number, or throw if that would lose digits. Returns other values as is. */
function convertBigInt(val: any, type: FieldType, fieldName: string): any {
    if (typeof val !== 'bigint') return val;
    const ret = Number(val);
    if (Number.isSafeInteger(ret)) return ret;

    const target = fieldName ? `field '${fieldName}' of type '${type}'` : `type '${type}'`;
    throw XH.exception(
        `Cannot parse bigint ${val} for ${target} - value is outside the safe integer range.`
    );
}

/**
 * Sanitize via DOMPurify, preserving the reference identity of values it does not modify.
 * DOMPurify allocates a fresh string whenever it parses markup, even when sanitization is a
 * no-op - returning the original in that case keeps values deduplicated upstream (e.g. via
 * `FetchOptions.internStrings`) shared, and avoids retaining a second copy of every parsed
 * string value alongside `StoreRecord.raw`.
 *
 * A string with no `<` holds no markup, and DOMPurify returns it as-is. Return it here instead,
 * because DOMPurify parses its config on every call before it checks for `<`.
 */
function sanitizeVal(val: string): string {
    if (!val.includes('<')) return val;
    const ret = DOMPurify.sanitize(val);
    return ret === val ? val : ret;
}

/** Data types for Fields used within Hoist Store Records and Cubes. */
export const FieldType = Object.freeze({
    TAGS: 'tags',
    AUTO: 'auto',
    BOOL: 'bool',
    DATE: 'date',
    INT: 'int',
    JSON: 'json',
    LOCAL_DATE: 'localDate',
    NUMBER: 'number',
    PWD: 'pwd',
    STRING: 'string'
});

// eslint-disable-next-line
export type FieldType = (typeof FieldType)[keyof typeof FieldType];

/**
 * @param fieldName - short name / code for a field.
 * @returns fieldName transformed into user-facing / longer name for display.
 */
export function genDisplayName(fieldName: string): string {
    // Handle common cases of "id" -> "ID" and "foo_id" -> "Foo ID" (vs "Foo Id")
    return startCase(fieldName).replace(/(^| )Id\b/g, '$1ID');
}

/** Convenience function to return the name of a field from one of several common inputs. */
export function getFieldName(field: string | Field | FieldSpec): string {
    return field ? (isString(field) ? field : field.name) : null;
}

/**
 * Shared result for every unparseable `date` value. Invalid Dates never compare equal, but this
 * instance does by identity, so Stores can reuse records holding it. Never mutate it.
 */
const INVALID_DATE = new Date(NaN);
