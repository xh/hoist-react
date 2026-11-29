/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {ColumnRenderer, ColumnOrGroup, GridModel, GroupRowRenderer} from '@xh/hoist/cmp/grid';
import {Column} from '@xh/hoist/cmp/grid';
import type {StoreRecord} from '@xh/hoist/data';
import type {HeaderClassParams} from '@xh/hoist/kit/ag-grid';
import {logWarn} from '@xh/hoist/utils/js';
import {castArray, forOwn, isFunction} from 'lodash';

/**
 * Wrap a renderer so that a throw shows '#ERROR' in its one cell. The wrapper keeps
 * the function's `cellClassRules`.
 * @internal
 */
export function withErrorCell<T extends ColumnRenderer | GroupRowRenderer>(
    fn: T,
    identifier: string
): T {
    if (!fn) return fn;
    const ret = (v, ctx) => {
        try {
            return (fn as any)(v, ctx);
        } catch (e) {
            logWarn([`Renderer for '${identifier}' has thrown an error`, e]);
            return '#ERROR';
        }
    };
    if ('cellClassRules' in fn) ret.cellClassRules = fn.cellClassRules;
    return ret as unknown as T;
}

/**
 * Classes that a cell function's `cellClassRules` (e.g. `colorSpec`) give a value.
 * @internal
 */
export function getCellClasses(
    resolvedRenderer: ColumnRenderer,
    value: any,
    record: StoreRecord
): string[] {
    const ret: string[] = [];
    forOwn(resolvedRenderer?.cellClassRules, (fn, cls) => {
        if (fn({value, data: record} as any)) ret.push(cls);
    });
    return ret;
}

/**
 *   Generate CSS classes for headers.
 *   Default alignment classes are mixed in with any provided custom classes.
 *
 *   @internal
 */
export function getAgHeaderClassFn(column: ColumnOrGroup): (params: HeaderClassParams) => string[] {
    const {headerClass, headerAlign, gridModel} = column;

    return agParams => {
        let r = [];
        if (headerClass) {
            r = castArray(
                isFunction(headerClass) ? headerClass({column, gridModel, agParams}) : headerClass
            );
        }

        if (headerAlign === 'center' || headerAlign === 'right') {
            r.push('xh-column-header-align-' + headerAlign);
        }

        if (column instanceof Column && column.isTreeColumn && column.headerHasExpandCollapse) {
            r.push('xh-column-header--with-expand-collapse');
        }

        if (gridModel.headerMenuDisplay === 'hover') {
            r.push('xh-column-header--hoverable');
        }

        return r;
    };
}

/**
 * Describe the step {@link GridModel.cycleExpandLevel} will take next, for use as a tooltip.
 * @internal
 */
export function nextExpandStepTitle(gridModel: GridModel): string {
    const {nextExpandLevel: level, maxDepth, resolvedLevelLabels} = gridModel;
    if (level === 0) return 'Collapse all';
    if (level >= maxDepth) return 'Expand all';

    const label = resolvedLevelLabels?.[level];
    return label ? `Expand to ${label}` : 'Expand one level';
}

/**
 * Wrap an icon's HTML as an ag-Grid icon function that returns a clone of one parsed element.
 *
 * ag-Grid parses a string icon into a new element each time it renders one, and the group cell
 * renderer builds its expand and collapse icons for every group row. A function that returns an
 * element is used as is, so this parses the HTML only once.
 * @internal
 */
export function agIcon(html: string): () => Node {
    let el: Node = null;
    return () => {
        if (!el) {
            const template = document.createElement('template');
            template.innerHTML = html.trim();
            el = template.content.firstChild;
        }
        return el.cloneNode(true);
    };
}
