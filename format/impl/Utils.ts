/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

import {every, isPlainObject, isString} from 'lodash';
import {isValidElement} from 'react';

import type {PlainObject} from '@xh/hoist/core';
import {throwIf} from '@xh/hoist/utils/js';

import type {ColorClassSpec} from '../FormatNumber';
import {createRenderer} from '../FormatUtils';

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

/**
 * Create a renderer factory, as {@link createRenderer} does, whose renderers name the text renderer
 * factory that can replace them, unless an option needs markup. `Column` reads the name to suggest
 * the swap.
 * @internal
 */
export function createSwappableRenderer<V, C, R>(
    formatter: (v: V, opts?: C) => R,
    textFactoryName: string
): (opts?: C) => (v: V) => R {
    const factory = createRenderer(formatter);
    return opts => {
        const ret = factory(opts);
        if (canRenderAsText(opts)) ret[TEXT_ALTERNATIVE] = textFactoryName;
        return ret;
    };
}

/**
 * The name of the text renderer factory that can replace a renderer, if any.
 * @internal
 */
export function getTextAlternative(renderer: any): string {
    return renderer?.[TEXT_ALTERNATIVE] ?? null;
}

/** The sign classes that `colorSpec: true` applies. @internal */
export const DEFAULT_COLOR_SPEC: ColorClassSpec = {
    pos: 'xh-pos-val',
    neg: 'xh-neg-val',
    neutral: 'xh-neutral-val'
};

//------------------------
// Implementation
//------------------------
const TEXT_ALTERNATIVE = Symbol('textAlternative');

// Options that only a markup renderer supports.
const MARKUP_KEYS = ['withSignGlyph', 'labelCls', 'tooltip', 'asHtml'];

function canRenderAsText(opts: PlainObject | string): boolean {
    if (opts == null || isString(opts)) return true;
    if (MARKUP_KEYS.some(k => opts[k])) return false;
    const {colorSpec, label, nullDisplay, zeroDisplay} = opts;
    return (
        (!isPlainObject(colorSpec) || every(colorSpec, v => v == null || isString(v))) &&
        ![label, nullDisplay, zeroDisplay].some(v => isValidElement(v))
    );
}
