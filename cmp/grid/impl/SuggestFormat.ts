/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {Column} from '@xh/hoist/cmp/grid';
import {XH} from '@xh/hoist/core';
import {
    type BuiltInFormatName,
    fmtBillions,
    fmtCompact,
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
    fmtTime,
    type FormatRef
} from '@xh/hoist/format';
import {RENDERER_SOURCE} from '@xh/hoist/format/FormatUtils';
import {formatRegistry} from '@xh/hoist/format/impl/FormatRegistry';
import {logWarn} from '@xh/hoist/utils/js';
import {isEmpty, isPlainObject, isString, map, omitBy} from 'lodash';

/**
 * In development mode, warn once per column whose renderer a `format` can replace with a text
 * renderer. TODO - consider removing in v95, with the call in `Column` and `RENDERER_SOURCE`.
 * @internal
 */
export function maybeSuggestFormat(column: Column) {
    const {colId, renderer, format} = column;
    if (!XH.isDevelopmentMode || format || suggestedColIds.has(colId)) return;

    const ref = getFormatAlternative(renderer);
    if (!ref) return;

    suggestedColIds.add(colId);
    logWarn(
        `Column '${colId}' can replace its renderer with format: ${toSource(ref)}, for faster ` +
            `rendering and autosize. See "Named Formats" in the grid README.`,
        column
    );
}

//------------------------
// Implementation
//------------------------
// Columns already warned that a format can replace their renderer.
const suggestedColIds = new Set<string>();

const FORMAT_NAMES = new Map<Function, BuiltInFormatName>([
    [fmtNumber, 'number'],
    [fmtThousands, 'thousands'],
    [fmtMillions, 'millions'],
    [fmtBillions, 'billions'],
    [fmtQuantity, 'quantity'],
    [fmtPrice, 'price'],
    [fmtPercent, 'percent'],
    [fmtCompact, 'compact'],
    [fmtDate, 'date'],
    [fmtDateTime, 'dateTime'],
    [fmtDateTimeSec, 'dateTimeSec'],
    [fmtTime, 'time'],
    [fmtCompactDate, 'compactDate']
]);

// The format reference that can replace a renderer built by `createRenderer` with a text
// renderer, if any. Its options must be valid in a reference and need no markup.
function getFormatAlternative(renderer: any): FormatRef {
    const source = renderer?.[RENDERER_SOURCE],
        name = FORMAT_NAMES.get(source?.formatter);
    if (!name) return null;

    // The date formatters also take a format string as their options.
    const opts = isString(source.opts) ? {fmt: source.opts} : source.opts,
        ref = isEmpty(opts) ? name : {name, ...omitBy(opts, it => it === undefined)};
    return isEmpty(formatRegistry.validate(ref)) &&
        formatRegistry.getColumnRenderers(ref).textRenderer
        ? ref
        : null;
}

// The reference as it would be written in source, e.g. `{name: 'number', precision: 0}`.
function toSource(v: any): string {
    if (isString(v)) return `'${v}'`;
    if (isPlainObject(v)) return `{${map(v, (it, key) => `${key}: ${toSource(it)}`).join(', ')}}`;
    return String(v);
}
