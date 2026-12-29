/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

import type {PlainObject} from '@xh/hoist/core';
import {throwIf} from '@xh/hoist/utils/js';
import {isEmpty} from 'lodash';
import type {Field} from '../Field';

/**
 * Throw if any derived field reads a field not in the given list, or reads itself - directly or
 * through other derived fields.
 * @internal
 */
export function validateDerivedFields(fields: Field[]) {
    let pending = fields.filter(it => it.isDerived);
    if (isEmpty(pending)) return;

    const names = new Set(fields.map(it => it.name));
    pending.forEach(({name, dependsOn}) => {
        const missing = dependsOn.find(it => !names.has(it));
        throwIf(missing, `Field '${name}' depends on '${missing}', which is not a Field.`);
    });

    // Drop fields whose inputs are all resolved until none are left, or no more can be.
    while (pending.length) {
        const unresolved = new Set(pending.map(it => it.name)),
            next = pending.filter(it => it.dependsOn.some(dep => unresolved.has(dep)));
        throwIf(
            next.length === pending.length,
            `Derived Fields must not depend on each other in a cycle. Check 'dependsOn' for: ${[...unresolved].join(', ')}.`
        );
        pending = next;
    }
}

/**
 * Define a getter on `target` - the prototype of record or row data - computing a derived field
 * from the object it is read on.
 * @internal
 */
export function defineDerivedGetter({name, derivedFn}: Field, target: PlainObject) {
    Object.defineProperty(target, name, {
        get(this: PlainObject) {
            return derivedFn(this);
        },
        enumerable: true
    });
}

/**
 * The given field names plus, transitively, every one of `derivedFields` that reads any of them -
 * a change to an input is a change to the fields derived from it. Returns the input set itself
 * when nothing is added.
 * @internal
 */
export function withDerivedDependents(names: Set<string>, derivedFields: Field[]): Set<string> {
    if (isEmpty(derivedFields) || !names.size) return names;

    let ret = names;
    for (let added = true; added;) {
        added = false;
        derivedFields.forEach(({name, dependsOn}) => {
            if (!ret.has(name) && dependsOn.some(it => ret.has(it))) {
                if (ret === names) ret = new Set(names);
                ret.add(name);
                added = true;
            }
        });
    }
    return ret;
}

/**
 * The given fields plus, transitively, the fields they read, as named by `inputsFn`. Inputs that
 * `getField` does not find are skipped.
 * @internal
 */
export function withInputFields<T extends Field>(
    fields: T[],
    inputsFn: (field: T) => string[],
    getField: (name: string) => T
): T[] {
    const ret = new Set(fields);
    // A Set iterates over entries added during the loop.
    ret.forEach(field => {
        inputsFn(field)?.forEach(name => {
            const input = getField(name);
            if (input) ret.add(input);
        });
    });
    return [...ret];
}
