/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {type ColumnSpec, GridModel} from '@xh/hoist/cmp/grid';
import {span} from '@xh/hoist/cmp/layout';
import {getFilterRegex} from '@xh/hoist/data';
import {dateRenderer, dateTextRenderer, numberRenderer, numberTextRenderer} from '@xh/hoist/format';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';
import {getCellText, getSearchTextGetters, isHeaderMatch, SearchTextCache} from './FindUtils';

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

    it('gives the text a renderer carries, without rendering its markup', () => {
        const renderer = numberRenderer({precision: 2, ledger: true, withSignGlyph: true});
        expect(cellText({field: 'qty', renderer}, {qty: -1234.5})).toBe('(1,234.50)');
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
    const qtyCol = {field: 'qty', renderer: v => span(`${v}`)},
        qtyGlyphCol = {
            field: 'qty',
            renderer: numberRenderer({precision: 2, withSignGlyph: true, labelCls: 'units'})
        },
        qtyTextCol = {field: 'qty', textRenderer: numberTextRenderer({precision: 2})},
        dateCol = {field: 'tradeDate', renderer: v => span(`${v}`)},
        dateTooltipCol = {
            field: 'tradeDate',
            renderer: dateRenderer({fmt: 'D MMM YYYY', tooltip: () => 'Trade date'})
        },
        dateTextCol = {field: 'tradeDate', textRenderer: dateTextRenderer({fmt: 'D MMM YYYY'})},
        data = {qty: 1234.5, tradeDate: new Date(2026, 0, 15), note: null};

    it('reads the text a text renderer shows, not the raw value', () => {
        expect(searchTexts('qty', [qtyTextCol], data)).toEqual(['1,234.50', '1234.50']);
        expect(searchTexts('tradeDate', [dateTextCol], data)[0]).toBe('15 Jan 2026');
    });

    it('reads the text a renderer carries, for a format with markup', () => {
        expect(searchTexts('qty', [qtyGlyphCol], data)).toEqual(['1,234.50', '1234.50']);
        expect(searchTexts('tradeDate', [dateTooltipCol], data)[0]).toBe('15 Jan 2026');
    });

    it('also reads text without commas between digits, so 1234 finds 1,234', () => {
        expect(searchTexts('qty', [qtyTextCol], data)[1]).toBe('1234.50');
        const label = {field: 'note', textRenderer: () => 'Smith,John 1,000'};
        expect(searchTexts('note', [label], data)[1]).toBe('Smith,John 1000');
    });

    it('reads the raw value for a column without text, once for all of them', () => {
        expect(searchTexts('qty', [qtyCol, {...qtyCol, colId: 'qty2'}], data)).toEqual(['1234.5']);
        expect(searchTexts('qty', [qtyTextCol, {...qtyCol, colId: 'qty2'}], data)).toEqual([
            '1,234.50',
            '1234.50',
            '1234.5'
        ]);
    });

    it('reads the raw value without a grid, or without a column for the field', () => {
        expect(searchTexts('qty', [qtyTextCol], data, false)).toEqual(['1234.5']);
        expect(searchTexts('qty', [], data)).toEqual(['1234.5']);
    });

    it('reads a raw date as YYYY-MM-DD', () => {
        expect(searchTexts('tradeDate', [dateCol], data)).toEqual(['2026-01-15']);
        expect(searchTexts('tradeDate', [], data, false)).toEqual(['2026-01-15']);
    });

    it('reads a missing value as empty', () => {
        expect(searchTexts('note', [{field: 'note'}], data)).toEqual(['']);
    });
});

describe('SearchTextCache', () => {
    it('renders each cell once until cleared, and a changed record again', () => {
        const textRenderer = vi.fn((v: number) => `${v} units`),
            gridModel = createGridModel(
                [{field: 'qty', textRenderer}],
                [{name: 'qty', type: 'number'}]
            );
        gridModel.loadData([{id: 1, qty: 5}]);
        const column = gridModel.getColumn('qty'),
            cache = new SearchTextCache(),
            read = () => cache.getCellTexts(column, gridModel.store.getById(1))[0];

        expect([read(), read()]).toEqual(['5 units', '5 units']);
        expect(textRenderer).toHaveBeenCalledTimes(1);

        cache.clear();
        read();
        expect(textRenderer).toHaveBeenCalledTimes(2);

        gridModel.store.modifyRecords({id: 1, qty: 6});
        expect(read()).toBe('6 units');
        expect(textRenderer).toHaveBeenCalledTimes(3);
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
            withGrid ? gridModel.getLeafColumns().filter(it => it.field === field) : null,
            new SearchTextCache()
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
