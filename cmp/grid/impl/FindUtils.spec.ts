/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {type ColumnSpec, GridModel} from '@xh/hoist/cmp/grid';
import {span} from '@xh/hoist/cmp/layout';
import {getFilterRegex} from '@xh/hoist/data';
import {dateRenderer, numberRenderer} from '@xh/hoist/format';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';
import {getCellText, getSearchTextGetters, isHeaderMatch} from './FindUtils';

/**
 * Text matching shared by `StoreFilterField` and `GridFindField` - the text each field of a record
 * matches on, the text a cell shows, and which columns a query finds by header.
 */
beforeAll(() => initTestAppAsync());

describe('isHeaderMatch', () => {
    const any = (query: string) => getFilterRegex(query, 'any');

    it('matches part of the header text, ignoring case', () => {
        const gridModel = createHeaderGridModel();
        expect(isHeaderMatch(gridModel, 'tradeDate', [], any('date'))).toBe(true);
        expect(isHeaderMatch(gridModel, 'tradeDate', [], any('TRADE D'))).toBe(true);
        expect(isHeaderMatch(gridModel, 'tradeDate', [], any('volume'))).toBe(false);
    });

    it('applies the match mode', () => {
        const gridModel = createHeaderGridModel();
        expect(isHeaderMatch(gridModel, 'tradeDate', [], getFilterRegex('ate', 'startWord'))).toBe(
            false
        );
        expect(isHeaderMatch(gridModel, 'tradeDate', [], getFilterRegex('dat', 'startWord'))).toBe(
            true
        );
    });

    it('matches the text of a header given as a function or an element', () => {
        const gridModel = createHeaderGridModel();
        expect(isHeaderMatch(gridModel, 'pnl', [], any('p&l'))).toBe(true);
        expect(isHeaderMatch(gridModel, 'qty', [], any('quantity'))).toBe(true);
    });

    it('matches every column under a matching column group', () => {
        const gridModel = createHeaderGridModel();
        expect(isHeaderMatch(gridModel, 'q3Rev', ['q3'], any('q3'))).toBe(true);
        expect(isHeaderMatch(gridModel, 'q3Cost', ['q3'], any('q3'))).toBe(true);
        expect(isHeaderMatch(gridModel, 'tradeDate', [], any('q3'))).toBe(false);
    });

    it('matches nothing for a header function that throws', () => {
        const gridModel = createGridModel([
            {
                field: 'qty',
                headerName: () => {
                    throw new Error('boom');
                }
            }
        ]);
        expect(isHeaderMatch(gridModel, 'qty', [], any('qty'))).toBe(false);
    });

    it('matches nothing for an unknown column', () => {
        const gridModel = createHeaderGridModel();
        expect(isHeaderMatch(gridModel, 'missing', [], any('date'))).toBe(false);
    });
});

describe('getCellText', () => {
    it('gives a plain column its raw value, as text', () => {
        expect(cellText({field: 'qty'}, {qty: 1234.5})).toBe('1234.5');
        expect(cellText({field: 'qty'}, {qty: null})).toBe('');
    });

    it('gives the text a renderer shows, stripped of markup', () => {
        expect(cellText({field: 'name', renderer: v => `<b>${v}</b> &amp; co`}, {name: 'a'})).toBe(
            'a & co'
        );
        expect(
            cellText({field: 'qty', renderer: numberRenderer({precision: 2})}, {qty: 1234.5})
        ).toBe('1,234.50');
    });

    it('gives the text a text renderer returns, as it is', () => {
        expect(cellText({field: 'name', textRenderer: v => `<${v}>`}, {name: 'a'})).toBe('<a>');
    });

    it('gives the text of a value from getValueFn', () => {
        expect(
            cellText({colId: 'calc', getValueFn: ({record}) => record.data.qty * 2}, {qty: 2})
        ).toBe('4');
    });

    it('gives the error text a cell shows for a renderer that throws', () => {
        const thrower = () => {
            throw new Error('boom');
        };
        expect(cellText({field: 'name', renderer: thrower}, {name: 'a'})).toBe('#ERROR');
    });

    it('is empty for a renderer that returns nothing, or a getValueFn that throws', () => {
        const thrower = () => {
            throw new Error('boom');
        };
        expect(cellText({field: 'name', renderer: () => null}, {name: 'a'})).toBe('');
        expect(cellText({colId: 'calc', getValueFn: thrower}, {name: 'a'})).toBe('');
    });
});

describe('getSearchTextGetters', () => {
    const qtyCol = {field: 'qty', renderer: numberRenderer({precision: 2})},
        dateCol = {field: 'tradeDate', renderer: dateRenderer()},
        data = {qty: 1234.5, tradeDate: new Date(2026, 0, 15), note: null, label: 'Big'};

    it('reads the raw value, not the text a renderer shows', () => {
        expect(searchTexts('qty', [qtyCol], data)).toEqual(['1234.5']);
    });

    it("reads a column's searchValue, given as a function or a field name", () => {
        const fmt = (v: number) => 'USD ' + v.toFixed(2);
        expect(searchTexts('qty', [{...qtyCol, searchValue: fmt}], data)).toEqual(['USD 1234.50']);
        expect(searchTexts('qty', [{...qtyCol, searchValue: 'label'}], data)).toEqual(['Big']);
    });

    it('falls back to the value when a searchValue field is empty', () => {
        expect(searchTexts('qty', [{...qtyCol, searchValue: 'note'}], data)).toEqual(['1234.5']);
    });

    it('reads each column for a field, without repeating the raw value', () => {
        const cols = [
            qtyCol,
            {...qtyCol, colId: 'qty2'},
            {...qtyCol, colId: 'qty3', searchValue: 'label'}
        ];
        expect(searchTexts('qty', cols, data)).toEqual(['1234.5', 'Big']);
    });

    it('reads a date as the text shown, unless its column sets a searchValue', () => {
        expect(searchTexts('tradeDate', [dateCol], data)).toEqual(['2026-01-15']);
        expect(searchTexts('tradeDate', [{...dateCol, searchValue: () => 'Jan'}], data)).toEqual([
            'Jan'
        ]);
        expect(searchTexts('tradeDate', [], data)).toEqual([]);
    });

    it('reads the raw value without a grid, or without a column for the field', () => {
        expect(searchTexts('qty', [qtyCol], data, false)).toEqual(['1234.5']);
        expect(searchTexts('qty', [], data)).toEqual(['1234.5']);
    });

    it('reads a missing value, or a searchValue function that throws, as empty', () => {
        const thrower = () => {
            throw new Error('boom');
        };
        expect(searchTexts('note', [{field: 'note'}], data)).toEqual(['']);
        expect(searchTexts('qty', [{...qtyCol, searchValue: thrower}], data)).toEqual(['']);
    });
});

//------------------
// Helpers
//------------------
function searchTexts(
    field: string,
    columns: ColumnSpec[],
    data: object,
    withGrid = true
): string[] {
    const gridModel = createGridModel(columns, [
        {name: 'qty', type: 'number'},
        {name: 'tradeDate', type: 'date'},
        'note',
        'label'
    ]);
    gridModel.loadData([{id: 1, ...data}]);
    const record = gridModel.store.getById(1),
        getters = getSearchTextGetters(
            field,
            gridModel.store,
            withGrid ? gridModel.getLeafColumns().filter(it => it.field === field) : null
        );
    return getters.map(fn => fn(record));
}

function createHeaderGridModel(): GridModel {
    return createGridModel([
        {field: 'tradeDate', headerName: 'Trade Date'},
        {field: 'pnl', headerName: () => span('P&L')},
        {field: 'qty', headerName: span('Quantity')},
        {
            groupId: 'q3',
            headerName: 'Q3 Results',
            children: [
                {field: 'q3Rev', headerName: 'Revenue'},
                {field: 'q3Cost', headerName: 'Cost'}
            ]
        }
    ]);
}

function cellText(spec: ColumnSpec, data: object): string {
    const gridModel = createGridModel([spec], Object.keys(data));
    gridModel.loadData([{id: 1, ...data}]);
    const column = gridModel.getLeafColumns()[0];
    return getCellText(column, gridModel.store.getById(1));
}

function createGridModel(columns: any[], fields: any[] = []): GridModel {
    const ret = new GridModel({columns, store: {fields}});
    onTestFinished(() => ret.destroy());
    return ret;
}
