/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

import type {ColumnCellClassRuleFn} from '@xh/hoist/cmp/grid';
import type {PlainObject} from '@xh/hoist/core';

/**
 * Key under which `createRenderer` stores each renderer's formatter and options, read by the grid
 * to suggest text renderers. TODO - consider removing in v95.
 * @internal
 */
export const RENDERER_SOURCE = Symbol('rendererSource');

/**
 * Generate a renderer for a given formatter function.
 *
 * The returned renderer takes an optional config for its assigned formatter and itself returns
 * a function that takes only a value, for convenient use with e.g. grid cell rendering.
 *
 * @param formatter - an existing formatter method.
 * @returns - a configurable renderer.
 */
export function createRenderer<V = any, C = PlainObject, R = any>(
    formatter: (v: V, obj?: C) => R
): (obj?: C) => (v: V) => R {
    return function (config) {
        const ret = (v: V) => formatter(v, config);
        ret[RENDERER_SOURCE] = {formatter, opts: config};
        return ret;
    };
}

/**
 * A renderer that always returns a string, for use as a grid `Column.textRenderer`.
 *
 * Styling that the markup-returning renderers apply inline (e.g. `colorSpec`, ledger alignment)
 * is carried as `cellClassRules`, which the grid applies to the cell by value. Rules should read
 * only `value` and `data` (the record) from their params, as autosize passes no others. They get
 * no `GridModel` or `Column`, and ag-Grid re-runs them only when it refreshes the cell.
 */
export type TextRenderer<V = any> = ((v: V, ...rest: any[]) => string) & {
    cellClassRules?: Record<string, ColumnCellClassRuleFn>;
};
