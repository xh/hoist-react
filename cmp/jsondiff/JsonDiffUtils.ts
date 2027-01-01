/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {
    compact,
    every,
    flatMap,
    flatten,
    isArray,
    isBoolean,
    isEmpty,
    isEqual,
    isNumber,
    isPlainObject,
    isString,
    keys,
    sortBy,
    times,
    union,
    uniq
} from 'lodash';

/**
 * How one path compares across the values passed to {@link diffJson}:
 *  - `same` - present in every value, and equal in all of them.
 *  - `changed` - present in every value, but not equal in all of them.
 *  - `partial` - present in some values and absent from others.
 */
export type JsonDiffStatus = 'same' | 'changed' | 'partial';

/** One path within a comparison of two or more JSON values. See {@link diffJson}. */
export interface JsonDiffNode {
    /**
     * Location of this node from the root, e.g. `grid.columns[colId=name].width`. Empty for the
     * root. A property name that could itself read as a path is quoted, e.g. `limits."max.daily"`,
     * so it never shares the path of a nested property.
     */
    path: string;
    /** Label of this node within its parent: a property name or an array element label. */
    key: string;
    /**
     * Value at this path within each compared value, in the order they were passed. `undefined`
     * where the path is absent.
     */
    values: any[];
    status: JsonDiffStatus;
    /**
     * True for an array whose matched elements sit in a different order in at least one value.
     * Such an array is `changed`, even if every element is the `same`.
     */
    reordered: boolean;
    /**
     * True when the values at this path mix an object or array with a value of another type, such
     * as `null` in one and an object in another. The node is one difference. Its `children` list
     * the contents of each object and array, absent from the values of another type.
     */
    typeChanged: boolean;
    /** Nested properties or array elements. Empty for a primitive. */
    children: JsonDiffNode[];
}

export interface JsonDiffOptions {
    /**
     * Property names that can identify the elements of an array of objects, in order of
     * preference. When every element across all compared arrays holds a distinct primitive under
     * one of these names, elements are matched by that property and not by position. An inserted
     * or re-ordered element is then reported as such, and does not shift every element after it.
     * Values that differ only in type, such as `1` and `'1'`, do not count as distinct.
     * Default {@link DEFAULT_JSON_DIFF_ARRAY_KEYS}. Pass an empty array to always match objects by
     * position.
     */
    arrayKeys?: string[];
}

/**
 * Properties that identify array elements in state persisted by Hoist models, such as grid column
 * state (`colId`), plus the most common general-purpose identifiers.
 */
export const DEFAULT_JSON_DIFF_ARRAY_KEYS = ['id', 'colId', 'key', 'name', 'field'];

/**
 * Compare two or more JSON values structurally, and return a tree of the paths found in any of
 * them. Each node reports the value at its path within every input and how those values compare.
 *
 * Object properties are matched by name, so the order of keys is never significant. Arrays of
 * distinct primitives are matched by value, and arrays of objects by an identifying property where
 * one exists (see {@link JsonDiffOptions.arrayKeys}). Other arrays are matched by position.
 *
 * @param values - parsed JSON values to compare. Pass `undefined` for a value that does not exist.
 */
export function diffJson(values: any[], opts: JsonDiffOptions = {}): JsonDiffNode {
    const {arrayKeys = DEFAULT_JSON_DIFF_ARRAY_KEYS} = opts;
    return buildNode('', '', values, arrayKeys);
}

/**
 * The most specific differing nodes within a diff, in document order: each `changed` or `partial`
 * node with no differing children of its own. An added or removed object or array is returned as
 * one node, not once per descendant. So is a value that changes type.
 */
export function listJsonDiffChanges(node: JsonDiffNode): JsonDiffNode[] {
    if (node.status === 'same') return [];
    if (node.status === 'partial' || node.typeChanged) return [node];
    const nested = flatMap(node.children, it => listJsonDiffChanges(it));
    // A re-ordered array is a change in its own right, alongside any within its elements.
    return node.reordered || isEmpty(nested) ? [node, ...nested] : nested;
}

/**
 * Render a JSON value as indented text with the keys of every object sorted. Two values that hold
 * the same data produce the same text, whatever the order of their keys, so a line-based text diff
 * reports only real differences.
 */
export function formatCanonicalJson(value: any, indent: number = 2): string {
    return value === undefined ? '' : JSON.stringify(sortKeysDeep(value), null, indent);
}

//------------------------
// Implementation
//------------------------
function buildNode(key: string, path: string, values: any[], arrayKeys: string[]): JsonDiffNode {
    const present = values.filter(it => it !== undefined),
        isPartial = present.length < values.length,
        // Compare the objects with each other and the arrays with each other. A value of another
        // type holds no part of either.
        objects = values.map(it => (isPlainObject(it) ? it : undefined)),
        arrays = values.map(it => (isArray(it) ? it : undefined)),
        hasObjects = objects.some(it => it !== undefined),
        hasArrays = arrays.some(it => it !== undefined),
        isContainer = hasObjects || hasArrays,
        typeChanged = isContainer && !every(present, isPlainObject) && !every(present, isArray);

    let children: JsonDiffNode[] = [],
        reordered = false;

    if (hasObjects) {
        children = union(...compact(objects).map(keys)).map(childKey => {
            const pathKey = toPathKey(childKey);
            return buildNode(
                childKey,
                path ? `${path}.${pathKey}` : pathKey,
                objects.map(it => it?.[childKey]),
                arrayKeys
            );
        });
    }

    if (hasArrays) {
        const ofArrays = buildArrayChildren(path, arrays, arrayKeys);
        children = [...children, ...ofArrays.children];
        reordered = ofArrays.reordered;
    }

    const hasDiff = isContainer
        ? typeChanged || reordered || children.some(it => it.status !== 'same')
        : !present.every(it => isEqual(it, present[0]));

    return {
        path,
        key,
        values,
        status: isPartial ? 'partial' : hasDiff ? 'changed' : 'same',
        reordered,
        typeChanged,
        children
    };
}

function buildArrayChildren(
    path: string,
    values: any[][],
    arrayKeys: string[]
): Pick<JsonDiffNode, 'children' | 'reordered'> {
    const arrays = values.filter(it => it !== undefined),
        identityFn = getIdentityFn(arrays, arrayKeys);

    // 1) No identity - match elements by position.
    if (!identityFn) {
        const maxLength = Math.max(...arrays.map(it => it.length)),
            children = times(maxLength, i =>
                buildNode(
                    `[${i}]`,
                    `${path}[${i}]`,
                    values.map(it => it?.[i]),
                    arrayKeys
                )
            );
        return {children, reordered: false};
    }

    // 2) Match elements by identity, listing each in the order first seen.
    const idsByArray = arrays.map(arr => arr.map(identityFn)),
        children = union(...idsByArray).map(id =>
            buildNode(
                `[${id}]`,
                `${path}[${id}]`,
                values.map(arr => arr?.find(it => identityFn(it) === id)),
                arrayKeys
            )
        );

    // Elements are re-ordered if any two arrays disagree on the order of the ids they share.
    const [firstIds, ...otherIds] = idsByArray,
        reordered = otherIds.some(ids => {
            const shared = firstIds.filter(id => ids.includes(id));
            return !isEqual(
                shared,
                ids.filter(id => shared.includes(id))
            );
        });

    return {children, reordered};
}

/**
 * Function returning a label that identifies an element within each of the given arrays, or null
 * if their elements can only be told apart by position.
 */
function getIdentityFn(arrays: any[][], arrayKeys: string[]): (element: any) => string {
    const elements = flatten(arrays),
        isDistinctBy = (fn: (element: any) => any) =>
            arrays.every(arr => uniq(arr.map(fn)).length === arr.length);

    if (isEmpty(elements)) return null;

    if (every(elements, isPrimitive)) {
        const fn = (element: any) => JSON.stringify(element);
        return isDistinctBy(fn) ? fn : null;
    }

    if (every(elements, isPlainObject)) {
        const arrayKey = arrayKeys.find(
            // Compare as strings, as elements are matched by a string label.
            key => elements.every(it => isPrimitive(it[key])) && isDistinctBy(it => `${it[key]}`)
        );
        if (arrayKey) return element => `${arrayKey}=${element[arrayKey]}`;
    }

    return null;
}

/** Property name as it appears in a path - quoted if empty, or if it holds path syntax. */
function toPathKey(key: string): string {
    return /^[^.[\]"]+$/.test(key) ? key : JSON.stringify(key);
}

function isPrimitive(value: any): boolean {
    return isString(value) || isNumber(value) || isBoolean(value);
}

function sortKeysDeep(value: any): any {
    if (isArray(value)) return value.map(sortKeysDeep);
    if (!isPlainObject(value)) return value;
    return Object.fromEntries(sortBy(keys(value)).map(key => [key, sortKeysDeep(value[key])]));
}
