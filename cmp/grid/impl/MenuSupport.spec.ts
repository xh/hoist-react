/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {type GridConfig, GridModel} from '@xh/hoist/cmp/grid';
import type {
    GetMainMenuItemsParams,
    MenuItemDef,
    PostProcessPopupParams
} from '@xh/hoist/kit/ag-grid';
import {Icon} from '@xh/hoist/icon';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';
import {getAgGridMenuItems, setMenuTestId} from './MenuSupport';

/**
 * Resolution of grid menu tokens into ag-Grid menu items, for the column header context menu.
 * Header items act on the clicked column with no row in context, so the row-specific guards and
 * the per-column hiding rules are what apps rely on when they configure `headerContextMenu`.
 */
describe('Grid header context menu', () => {
    beforeAll(() => initTestAppAsync());

    it('builds the default items for a clicked column', () => {
        const gridModel = createGridModel(),
            items = headerItems(gridModel, 'pnl');

        expect(texts(items)).toEqual([
            'Sort Ascending',
            'Sort Descending',
            'Sort Descending (Abs)',
            'separator',
            'Pin Column',
            'Hide Column',
            'Autosize Column',
            'separator',
            'Restore Grid Defaults',
            'separator',
            'Autosize Columns'
        ]);
    });

    it('hides the clicked-column items over a column group header', () => {
        const gridModel = createGridModel(),
            items = headerItems(gridModel, null);

        expect(texts(items)).toEqual(['Restore Grid Defaults', 'separator', 'Autosize Columns']);
    });

    it('offers the column chooser only when the grid has one', () => {
        expect(texts(headerItems(createGridModel(), 'pnl'))).not.toContain('Columns...');
        expect(texts(headerItems(createGridModel({colChooserModel: true}), 'pnl'))).toContain(
            'Columns...'
        );
    });

    it('offers the sorts the column has, ordered asc then desc with each abs variant after its standard sort', () => {
        const gridModel = createGridModel({
            columns: [
                {field: 'name'},
                {field: 'qty', sortingOrder: ['desc', 'asc']},
                {field: 'pnl', absSort: true},
                {
                    field: 'ret',
                    absSort: true,
                    sortingOrder: [{sort: 'desc', abs: true}, 'desc', {sort: 'asc', abs: true}]
                }
            ]
        });

        const sortItems = colId =>
            texts(headerItems(gridModel, colId)).filter(it => it.startsWith('Sort'));
        expect(sortItems('name')).toEqual(['Sort Ascending', 'Sort Descending']);
        expect(sortItems('qty')).toEqual(['Sort Ascending', 'Sort Descending']);
        expect(sortItems('pnl')).toEqual([
            'Sort Ascending',
            'Sort Descending',
            'Sort Descending (Abs)'
        ]);
        expect(sortItems('ret')).toEqual([
            'Sort Ascending (Abs)',
            'Sort Descending',
            'Sort Descending (Abs)'
        ]);
    });

    it('sorts by the clicked column', () => {
        const gridModel = createGridModel(),
            items = headerItems(gridModel, 'pnl');

        action(items, 'Sort Descending (Abs)')();
        expect(gridModel.sortBy.map(it => it.toString())).toEqual(['pnl|desc|abs']);

        action(items, 'Sort Descending')();
        expect(gridModel.sortBy.map(it => it.toString())).toEqual(['pnl|desc']);

        action(items, 'Sort Ascending')();
        expect(gridModel.sortBy.map(it => it.toString())).toEqual(['pnl|asc']);
    });

    it('shows a direction icon on each sort item, with no mark for the sort in effect', () => {
        const gridModel = createGridModel({sortBy: 'pnl|desc|abs'}),
            items = headerItems(gridModel, 'pnl');

        expect(icon(items, 'Sort Ascending')).toEqual(Icon.sortAsc());
        expect(icon(items, 'Sort Descending')).toEqual(Icon.sortDesc());
        expect(icon(items, 'Sort Descending (Abs)')).toEqual(Icon.sortAbsDesc());
    });

    it('hides the sort items for a column that is not sortable', () => {
        const gridModel = createGridModel({
                columns: [{field: 'name'}, {field: 'region', sortable: false}]
            }),
            items = headerItems(gridModel, 'region');

        expect(texts(items)).not.toContain('Sort Ascending');
        expect(texts(items)).not.toContain('Sort Descending');
    });

    it('pins and unpins the clicked column', () => {
        const gridModel = createGridModel();

        let pin = subMenu(headerItems(gridModel, 'pnl'), 'Pin Column');
        expect(texts(pin)).toEqual(['Left', 'Right']);

        action(pin, 'Left')();
        expect(gridModel.getColumnPinned('pnl')).toBe('left');

        pin = subMenu(headerItems(gridModel, 'pnl'), 'Pin Column');
        expect(texts(pin)).toEqual(['Left', 'Right', 'Unpin']);

        action(pin, 'Unpin')();
        expect(gridModel.getColumnPinned('pnl')).toBeNull();
    });

    it('omits the pin item when column pinning is disabled', () => {
        const gridModel = createGridModel({enableColumnPinning: false});
        expect(texts(headerItems(gridModel, 'pnl'))).not.toContain('Pin Column');
    });

    it('omits the pin item for a column that is not movable', () => {
        const gridModel = createGridModel({
            columns: [{field: 'name'}, {field: 'pnl', movable: false}]
        });
        expect(texts(headerItems(gridModel, 'pnl'))).not.toContain('Pin Column');
        expect(texts(headerItems(gridModel, 'name'))).toContain('Pin Column');
    });

    it('hides the clicked column, unless it is not hideable', () => {
        const gridModel = createGridModel({
            columns: [{field: 'name', hideable: false}, {field: 'region'}]
        });

        expect(texts(headerItems(gridModel, 'name'))).not.toContain('Hide Column');

        action(headerItems(gridModel, 'region'), 'Hide Column')();
        expect(gridModel.isColumnVisible('region')).toBe(false);
    });

    it('shows no header menu when configured false', () => {
        const gridModel = createGridModel({headerContextMenu: false});
        expect(gridModel.headerContextMenu).toEqual([]);
    });

    it('shows no header menu by default when the context menu is disabled', () => {
        expect(createGridModel({contextMenu: false}).headerContextMenu).toEqual([]);
        expect(createGridModel({contextMenu: null}).headerContextMenu).toEqual([]);
        expect(
            createGridModel({contextMenu: false, headerContextMenu: ['colChooser']})
                .headerContextMenu
        ).toEqual(['colChooser']);
    });

    it('passes the clicked column to a header menu function', () => {
        const gridModel = createGridModel({
                headerContextMenu: (params, model) => [
                    {text: `Column ${params.column.getColId()} of ${model.columns.length}`}
                ]
            }),
            items = headerItems(gridModel, 'pnl');

        expect(texts(items)).toEqual(['Column pnl of 3']);
    });
});

describe('Grid menu testIds', () => {
    beforeAll(() => initTestAppAsync());

    it('marks the cell and header context menus with ids derived from the grid testId', () => {
        const mark = (type: string, gridTestId: string) => {
            const ePopup = document.createElement('div');
            setMenuTestId({type, ePopup} as unknown as PostProcessPopupParams, gridTestId);
            return ePopup.getAttribute('data-testid');
        };

        expect(mark('contextMenu', 'positions')).toBe('positions-context-menu');
        expect(mark('columnMenu', 'positions')).toBe('positions-header-context-menu');
        expect(mark('tooltip', 'positions')).toBeNull();
        expect(mark('contextMenu', undefined)).toBeNull();
    });

    it('passes a heading testId through to its menu item', () => {
        const gridModel = createGridModel({
                contextMenu: [
                    {heading: 'Actions', testId: 'actions-heading'},
                    {text: 'Approve', actionFn: () => {}}
                ]
            }),
            params = {node: null, column: null} as unknown as GetMainMenuItemsParams,
            [heading] = getAgGridMenuItems(
                params,
                gridModel,
                gridModel.contextMenu
            ) as MenuItemDef[];

        expect(heading.menuItemParams.heading.testId).toBe('actions-heading');
    });
});

//------------------------
// Helpers
//------------------------
describe('Grid context menu row expansion', () => {
    beforeAll(() => initTestAppAsync());

    it('offers "Expand to..." for a single grouped level', () => {
        const items = (config: GridConfig) => {
            const gridModel = createGridModel(config),
                params = {node: null, column: null} as unknown as GetMainMenuItemsParams;
            return texts(getAgGridMenuItems(params, gridModel, gridModel.contextMenu) ?? []);
        };

        expect(items({groupBy: 'region', levelLabels: ['Total', 'Region']})).toContain(
            'Expand to...'
        );
    });
});

function createGridModel(config: GridConfig = {}): GridModel {
    const ret = new GridModel({
        columns: [{field: 'name'}, {field: 'region'}, {field: 'pnl', absSort: true}],
        ...config
    });
    onTestFinished(() => ret.destroy());
    return ret;
}

/** Items for a right-click on the header of `colId`, or on a column group header when null. */
function headerItems(gridModel: GridModel, colId: string): Array<string | MenuItemDef> {
    const params = {
        column: colId ? {getColId: () => colId} : null,
        columnGroup: null,
        defaultItems: []
    } as unknown as GetMainMenuItemsParams;
    return getAgGridMenuItems(params, gridModel, gridModel.headerContextMenu) ?? [];
}

function texts(items: Array<string | MenuItemDef>): string[] {
    return items.map(it => (typeof it === 'string' ? it : it.menuItemParams.displaySpec.text));
}

function item(items: Array<string | MenuItemDef>, text: string): MenuItemDef {
    const ret = items.find(it => typeof it !== 'string' && texts([it])[0] === text);
    expect(ret, `menu item '${text}'`).toBeDefined();
    return ret as MenuItemDef;
}

function icon(items: Array<string | MenuItemDef>, text: string) {
    return item(items, text).menuItemParams.displaySpec.icon;
}

function action(items: Array<string | MenuItemDef>, text: string): () => void {
    return () => item(items, text).action(null);
}

function subMenu(items: Array<string | MenuItemDef>, text: string): Array<string | MenuItemDef> {
    return item(items, text).subMenu as Array<string | MenuItemDef>;
}
