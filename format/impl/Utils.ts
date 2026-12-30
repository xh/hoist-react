/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

import type {PlainObject} from '@xh/hoist/core';
import {throwIf} from '@xh/hoist/utils/js';
import type {ColorClassSpec} from '../FormatNumber';

/**
 * Install a value on an options object as `originalValue` for later reference, if an
 * originalValue key has not already been set.
 * @internal
 */
export function saveOriginal(v: any, opts: PlainObject) {
    if (opts.originalValue === undefined) {
        opts.originalValue = v;
    }
}

/** Convert a `bigint` to the nearest number. Returns any other value as is. @internal */
export function bigIntToNumber(v: number | bigint): number {
    return typeof v === 'bigint' ? Number(v) : v;
}

/**
 * Matches digits that round to zero, as a `strictZero: false` number format shows them.
 * @internal
 */
export const ROUNDED_ZERO = /^0+.?0*$/;

/**
 * Throw if a text renderer gets an option that needs markup. The renderer's type rejects these
 * options, but options built from config reach it unchecked.
 * @internal
 */
export function throwIfMarkupOptions(opts: PlainObject, keys: string[]) {
    const key = keys.find(k => opts?.[k]);
    throwIf(key, `Text renderer option '${key}' needs markup - use a renderer instead.`);
}

/** The sign classes that `colorSpec: true` applies. @internal */
export const DEFAULT_COLOR_SPEC: ColorClassSpec = {
    pos: 'xh-pos-val',
    neg: 'xh-neg-val',
    neutral: 'xh-neutral-val'
};
