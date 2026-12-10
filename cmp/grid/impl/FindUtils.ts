/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {ColumnOrGroup, ColumnTextRenderer, GridModel} from '@xh/hoist/cmp/grid';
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
 * Each match what a cell shows. A searched column with a `textRenderer`, or a `renderer` carrying
 * one, reads its text, so a number matches as formatted - and also without commas between digits,
 * so `1234` finds `1,234`. Other columns read the raw value, once for all of them.
 *
 * @param columns - the grid's searched columns for the field, or null if not bound to a grid.
 *      Without a grid, or with no searched column for the field, the raw value is read, and a date
 *      reads as `YYYY-MM-DD`.
 * @param cache - the calling field's cache of text renderer output.
 * @internal
 */
export function getSearchTextGetters(
    fieldName: string,
    store: Store,
    columns: Column[],
    cache: SearchTextCache
): SearchTextGetter[] {
    const textColumns = filter(columns, it => !!getTextRenderer(it)),
        ret: SearchTextGetter[] = textColumns.flatMap(column => [
            rec => cache.getCellTexts(column, rec)[0],
            rec => cache.getCellTexts(column, rec)[1]
        ]);
    if (isEmpty(columns) || textColumns.length < columns.length) {
        ret.push(getRawTextGetter(fieldName, store));
    }
    return ret;
}

/**
 * Text renderer output by column and record, kept by a find or filter field across its searches,
 * which each read every record. The field clears it when it loses focus, so the next search reads
 * any change in how a column formats, such as a toggle the user clicked. A changed record is a new
 * instance, so is never read from the cache. Holds columns and records weakly.
 * @internal
 */
export class SearchTextCache {
    private textsByColumn = new WeakMap<Column, WeakMap<StoreRecord, CellTexts>>();

    /** A cell's text, and the same text without commas between digits. */
    getCellTexts(column: Column, record: StoreRecord): CellTexts {
        let texts = this.textsByColumn.get(column);
        if (!texts) {
            texts = new WeakMap();
            this.textsByColumn.set(column, texts);
        }
        let ret = texts.get(record);
        if (!ret) {
            const text = getCellText(column, record);
            ret = [text, text.replace(DIGIT_GROUP_COMMAS, '$1')];
            texts.set(record, ret);
        }
        return ret;
    }

    clear() {
        this.textsByColumn = new WeakMap();
    }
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
 * The text a cell shows for a record - its value, passed through the column's text renderer, or
 * the one its renderer carries. Without one, a renderer's markup is rendered and stripped to its
 * text, as autosize does. Empty if the value cannot be read.
 * @internal
 */
export function getCellText(column: Column, record: StoreRecord): string {
    const {gridModel, field, renderer} = column,
        textRenderer = getTextRenderer(column),
        fn = textRenderer ?? renderer;
    try {
        const value = column.getValueFn({record, field, store: record.store, column, gridModel});
        return toText(fn ? fn(value, {record, column, gridModel}) : value, !textRenderer && !!fn);
    } catch {
        return '';
    }
}

//------------------------
// Implementation
//------------------------
type CellTexts = [text: string, withoutDigitCommas: string];

// The column's text renderer, else the one its renderer carries.
function getTextRenderer(column: Column): ColumnTextRenderer {
    const {renderer} = column;
    return renderer ? renderer.textRenderer : column.textRenderer;
}

// A comma between two digits, as in `1,234` - not one between words.
const DIGIT_GROUP_COMMAS = /(\d),(?=\d)/g;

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
