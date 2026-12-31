/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

import type {PlainObject} from '@xh/hoist/core';
import {throwIf} from '@xh/hoist/utils/js';
import {isEmpty, map, partition} from 'lodash';
import type {Field} from '../Field';

/**
 * Throw if any derived field reads a field not in the given list, or reads itself - directly or
 * through other derived fields.
 * @internal
 */
export function validateDerivedFields(fields: Field[]) {
    const names = new Set(map(fields, 'name'));
    fields.forEach(({name, isDerived, dependsOn}) => {
        if (!isDerived) return;
        const missing = dependsOn.find(it => !names.has(it));
        throwIf(missing, `Field '${name}' depends on '${missing}', which is not a Field.`);
    });
    orderDerivedFields(fields);
}

/**
 * The derived fields among those given, each after any of the others it reads - the order in which
 * to compute them. Throws if they read each other in a cycle.
 * @internal
 */
export function orderDerivedFields<T extends Field>(fields: T[]): T[] {
    const ret: T[] = [];
    let pending = fields.filter(it => it.isDerived);
    while (pending.length) {
        const unresolved = new Set(map(pending, 'name')),
            [blocked, ready] = partition(pending, it =>
                it.dependsOn.some(dep => unresolved.has(dep))
            );
        throwIf(
            isEmpty(ready),
            `Derived Fields must not depend on each other in a cycle. Check 'dependsOn' for: ${[...unresolved].join(', ')}.`
        );
        ret.push(...ready);
        pending = blocked;
    }
    return ret;
}

/**
 * Compute `fields` - derived, in the order {@link orderDerivedFields} gives - onto `data`, writing
 * only values that differ from those it holds. Returns true if any did. Results are parsed as
 * loaded values are, applying the field's `type`, `defaultValue` and `enableXssProtection`.
 * @param only - if given, compute only the fields it names.
 * @internal
 */
export function computeDerivedFields(
    fields: Field[],
    data: PlainObject,
    only: Set<string> = null
): boolean {
    let changed = false;
    fields.forEach(field => {
        const {name} = field;
        if (only && !only.has(name)) return;
        const val = field.parseVal(field.derivedFn(data));
        if (data[name] !== val) {
            data[name] = val;
            changed = true;
        }
    });
    return changed;
}

/**
 * The given field names plus, transitively, every one of `derivedFields` that reads any of them -
 * a change to an input is a change to the fields derived from it.
 * @internal
 */
export function withDerivedDependents(names: Set<string>, derivedFields: Field[]): Set<string> {
    if (isEmpty(names) || isEmpty(derivedFields)) return names;

    const ret = new Set(names);
    // A Set iterates over entries added during the loop.
    ret.forEach(name => {
        derivedFields.forEach(it => {
            if (it.dependsOn.includes(name)) ret.add(it.name);
        });
    });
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
