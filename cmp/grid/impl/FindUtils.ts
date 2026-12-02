/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {ColumnOrGroup, GridModel} from '@xh/hoist/cmp/grid';
import {Column} from '@xh/hoist/cmp/grid';
import type {Store, StoreRecord} from '@xh/hoist/data';
import {fmtDate} from '@xh/hoist/format';
import {stripTags} from '@xh/hoist/utils/js';
import {renderToStaticMarkup} from '@xh/hoist/utils/react';
import {filter, get, isEmpty, isFunction, isNil, toString, unescape} from 'lodash';
import {isValidElement} from 'react';

/** Reads text from a record for a find or filter field to match. @internal */
export type SearchTextGetter = (record: StoreRecord) => string;

/**
 * Functions that read the text to match for one field of a record. A record matches on the field
 * if any of them gives matching text. Shared by `StoreFilterField` and both modes of
 * `GridFindField`, so all match the same way.
 *
 * Each match what a cell shows. A searched column with a `textRenderer` reads its text, so a number
 * matches as formatted. Other columns show the raw value, which is read once for all of them.
 *
 * @param columns - the grid's searched columns for the field, or null if not bound to a grid.
 *      Without a grid, or with no searched column for the field, the raw value is read, and a date
 *      reads as `YYYY-MM-DD`.
 * @internal
 */
export function getSearchTextGetters(
    fieldName: string,
    store: Store,
    columns: Column[]
): SearchTextGetter[] {
    const textColumns = filter(columns, it => !!it.textRenderer && !it.renderer),
        ret: SearchTextGetter[] = textColumns.map(column => rec => getCellText(column, rec));
    if (isEmpty(columns) || textColumns.length < columns.length) {
        ret.push(getRawTextGetter(fieldName, store));
    }
    return ret;
}

/**
 * True if a column's header, or that of any group above it, matches the regex.
 *
 * @param colId - the column to test.
 * @param groupIds - ids of the column groups above it, innermost first.
 * @param regex - the query, as built by `getFilterRegex()`.
 * @internal
 */
export function isHeaderMatch(
    gridModel: GridModel,
    colId: string,
    groupIds: string[],
    regex: RegExp
): boolean {
    const column = gridModel.getColumn(colId);
    if (!column) return false;

    const matches = (it: ColumnOrGroup) => !!it && regex.test(getHeaderText(it, gridModel));
    return matches(column) || groupIds.some(id => matches(gridModel.getColumnGroup(id)));
}

/**
 * The header text shown for a column or group. Markup from an element or a function's result is
 * rendered and stripped to its text. Empty if a `headerName` function throws.
 * @internal
 */
export function getHeaderText(colOrGroup: ColumnOrGroup, gridModel: GridModel): string {
    const {headerName} = colOrGroup;
    try {
        // Called with no `agParams`, as no header is rendering - a function that reads them throws.
        const value = isFunction(headerName)
            ? headerName(
                  colOrGroup instanceof Column
                      ? {column: colOrGroup, gridModel, agParams: null}
                      : {columnGroup: colOrGroup, gridModel, agParams: null}
              )
            : headerName;
        return toText(value, false);
    } catch {
        return '';
    }
}

/**
 * The text a cell shows for a record - its value, passed through the column's renderer or text
 * renderer. A renderer's markup is rendered and stripped to its text, as autosize does, while a
 * text renderer's output and a raw value are used as they are. Empty if the value cannot be read.
 * @internal
 */
export function getCellText(column: Column, record: StoreRecord): string {
    const {gridModel, field, renderer, resolvedRenderer} = column;
    try {
        const value = column.getValueFn({record, field, store: record.store, column, gridModel});
        return toText(
            resolvedRenderer ? resolvedRenderer(value, {record, column, gridModel}) : value,
            !!renderer
        );
    } catch {
        return '';
    }
}

//------------------------
// Implementation
//------------------------
function getRawTextGetter(fieldName: string, store: Store): SearchTextGetter {
    // Use expensive get() only when needed to support dot-separated paths.
    const read = fieldName.includes('.')
        ? (rec: StoreRecord) => get(rec.data, fieldName)
        : (rec: StoreRecord) => rec.data[fieldName];

    // A Date otherwise reads as a long string, with the day and time zone names in it.
    if (store.getField(fieldName)?.type !== 'date') return rec => toString(read(rec));
    return rec => {
        const value = read(rec);
        return value instanceof Date ? (fmtDate(value, 'YYYY-MM-DD') as string) : toString(value);
    };
}

// Plain text for a header or cell value. A React element is always rendered and stripped of its
// tags, and a string only when it holds a renderer's markup.
function toText(value: unknown, isMarkup: boolean): string {
    if (isNil(value)) return '';
    if (isValidElement(value)) {
        value = renderToStaticMarkup(value);
        isMarkup = true;
    }
    const ret = toString(value);
    return isMarkup ? unescape(stripTags(ret)) : ret;
}
