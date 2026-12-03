/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {every, isPlainObject, isString} from 'lodash';
import {isValidElement} from 'react';
import type {PlainObject} from '@xh/hoist/core';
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

/**
 * Key under which `createRenderer` stores each renderer's formatter and options.
 * @internal
 */
export const RENDERER_SOURCE = Symbol('rendererSource');

/**
 * The name of the text renderer factory that can replace a renderer, if any: one built by
 * `createRenderer` over a formatter with a text renderer factory, with no option that needs markup.
 * @internal
 */
export function getTextAlternative(renderer: any): string {
    const source = renderer?.[RENDERER_SOURCE],
        name = TEXT_FACTORY_NAMES.get(source?.formatter);
    return name && canRenderAsText(source.opts) ? name : null;
}

//------------------------
// Implementation
//------------------------
const TEXT_FACTORY_NAMES = new Map<Function, string>([
    [fmtNumber, 'numberTextRenderer'],
    [fmtThousands, 'thousandsTextRenderer'],
    [fmtMillions, 'millionsTextRenderer'],
    [fmtBillions, 'billionsTextRenderer'],
    [fmtQuantity, 'quantityTextRenderer'],
    [fmtPrice, 'priceTextRenderer'],
    [fmtPercent, 'percentTextRenderer'],
    [fmtDate, 'dateTextRenderer'],
    [fmtDateTime, 'dateTimeTextRenderer'],
    [fmtDateTimeSec, 'dateTimeSecTextRenderer'],
    [fmtTime, 'timeTextRenderer'],
    [fmtCompactDate, 'compactDateTextRenderer']
]);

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
