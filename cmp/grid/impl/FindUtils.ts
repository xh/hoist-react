/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {ColumnOrGroup, GridModel} from '@xh/hoist/cmp/grid';
import {Column} from '@xh/hoist/cmp/grid';
import type {Store, StoreRecord} from '@xh/hoist/data';
import {stripTags} from '@xh/hoist/utils/js';
import {renderToStaticMarkup} from '@xh/hoist/utils/react';
import {get, isEmpty, isFunction, isNil, toString, uniq, unescape} from 'lodash';
import {isValidElement} from 'react';

/** Reads text from a record for a find or filter field to match. @internal */
export type SearchTextGetter = (record: StoreRecord) => string;

/**
 * Functions that read the text to match for one field of a record. A record matches on the field
 * if any of them gives matching text. Shared by `StoreFilterField` and both modes of
 * `GridFindField`, so all match the same way.
 *
 * Each searched column for the field reads its `searchValue` if set. Otherwise it reads the raw
 * value, or for a date, the text the column shows, as a raw date does not read as one.
 *
 * @param columns - the grid's searched columns for the field, or null if not bound to a grid.
 *      Without a grid, or with no searched column for the field, the raw value is read - except
 *      for a date with a grid, which cannot match without a column to show it.
 * @internal
 */
export function getSearchTextGetters(
    fieldName: string,
    store: Store,
    columns: Column[]
): SearchTextGetter[] {
    // Use expensive get() only when needed to support dot-separated paths.
    const getValue = fieldName.includes('.')
            ? (rec: StoreRecord) => get(rec.data, fieldName)
            : (rec: StoreRecord) => rec.data[fieldName],
        raw: SearchTextGetter = rec => toString(getValue(rec));
    if (!columns) return [raw];

    const type = store.getField(fieldName)?.type,
        isDate = type === 'date' || type === 'localDate';
    if (isEmpty(columns)) return isDate ? [] : [raw];

    return uniq(
        columns.map((column): SearchTextGetter => {
            const {searchValue} = column;
            if (searchValue) return rec => getSearchValueText(column, getValue(rec), rec);
            return isDate ? rec => getCellText(column, rec) : raw;
        })
    );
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
// A column's `searchValue`, read as `sortValue` is - a field name, falling back to the value, or a
// function. Empty if the function throws.
function getSearchValueText(column: Column, value: unknown, record: StoreRecord): string {
    const {searchValue, gridModel} = column;
    try {
        return toString(
            isFunction(searchValue)
                ? searchValue(value, {record, column, gridModel})
                : (record.data[searchValue] ?? value)
        );
    } catch {
        return '';
    }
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
