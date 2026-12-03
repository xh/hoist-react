/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {Column} from '@xh/hoist/cmp/grid';
import type {PlainObject} from '@xh/hoist/core';
import {XH} from '@xh/hoist/core';
import {
    fmtBillions,
    fmtCompactDate,
    fmtDate,
    fmtDateTime,
    fmtDateTimeSec,
    fmtMillions,
    fmtNumber,
    fmtPercent,
    fmtPrice,
    fmtQuantity,
    fmtThousands,
    fmtTime
} from '@xh/hoist/format';
import {RENDERER_SOURCE} from '@xh/hoist/format/FormatUtils';
import {logWarn} from '@xh/hoist/utils/js';
import {every, isPlainObject, isString} from 'lodash';
import {isValidElement} from 'react';

/**
 * In development mode, warn once per column whose renderer a text renderer can replace as is.
 * @internal
 */
export function maybeSuggestTextRenderer(column: Column) {
    const {colId, renderer} = column;
    if (!XH.isDevelopmentMode || suggestedColIds.has(colId)) return;

    const textFactoryName = getTextAlternative(renderer);
    if (!textFactoryName) return;

    suggestedColIds.add(colId);
    logWarn(
        `Column '${colId}' can use ${textFactoryName} as its textRenderer, for faster ` +
            `rendering and autosize. See "Text Renderers" in the grid README.`,
        column
    );
}

//------------------------
// Implementation
//------------------------
// The text renderer factory that can replace a renderer built by `createRenderer`, if any.
function getTextAlternative(renderer: any): string {
    const source = renderer?.[RENDERER_SOURCE],
        name = TEXT_FACTORY_NAMES.get(source?.formatter);
    return name && canRenderAsText(source.opts) ? name : null;
}

// Columns already warned that a text renderer can replace their renderer.
const suggestedColIds = new Set<string>();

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
