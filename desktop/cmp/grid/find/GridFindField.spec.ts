/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {grid, type GridConfig, GridModel} from '@xh/hoist/cmp/grid';
import {vbox} from '@xh/hoist/cmp/layout';
import {HoistModel, type PlainObject, XH} from '@xh/hoist/core';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {installAgGridForTests} from '@xh/hoist/test-support/agGrid';
import {act, fireEvent, render, waitFor} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';
import {gridFindField, type GridFindFieldProps} from './GridFindField';
import {GridCellFindImplModel} from './impl/GridCellFindImplModel';

/**
 * `GridFindField` finds matching rows and selects them, or with `mode: 'cells'`, finds matching
 * column headers and cells and moves between them as Excel's Find does. These tests pin down the
 * order of matches and how steps move between them.
 *
 * Mode `cells` selects each matching cell as a cell range, which needs ag-Grid Enterprise's
 * `CellSelectionModule`. hoist-react depends only on ag-Grid Community, so the range selection,
 * and steps from a range the user selects, are not covered here.
 */
describe('GridFindField', () => {
    beforeAll(async () => {
        await initTestAppAsync();
        installAgGridForTests();
    });

    describe('cells mode', () => {
        it('logs an error, and finds nothing, without GridConfig.cellSelectionModel', async () => {
            const error = vi.spyOn(console, 'error').mockImplementation(() => {});
            onTestFinished(() => error.mockRestore());

            await renderAsync({cellSelectionModel: false}, {}, false);
            expect(error.mock.calls.flat().join(' ')).toContain(
                "Mode 'cells' requires GridConfig.cellSelectionModel."
            );
        });

        it('finds nothing while cell selection is off, as without ag-Grid Enterprise', async () => {
            const {gridModel, find} = await renderAsync();
            act(() => gridModel.cellSelectionModel.setEnabled(false));

            fireEvent.change(find.input, {target: {value: 'a'}});
            await act(() => new Promise(resolve => setTimeout(resolve, 10)));
            find.press('Enter');
            expect(find.countLabel()).toBeNull();
            expect(activeMatch(gridModel)).toBeNull();
        });

        it('finds matching headers first, then cells row by row, left to right', async () => {
            const {gridModel, find} = await renderAsync();

            await find.typeAsync('a');
            expect(find.countLabel()).toBe('1/6');
            expect(gridModel._findActiveHeader).toBe('name');

            const order = [];
            for (let i = 0; i < 6; i++) {
                order.push(activeMatch(gridModel));
                find.press('Enter');
            }
            expect(order).toEqual([
                'header:name',
                '1:name', // Alpha
                '1:city', // Paris
                '2:name', // Beta
                '3:name', // Gamma
                '3:city' // Madrid
            ]);
        });

        it('skips headers unless includeHeaders is set', async () => {
            const {gridModel, find} = await renderAsync({}, {includeHeaders: false});

            await find.typeAsync('a');
            expect(find.countLabel()).toBe('1/5');
            expect(activeMatch(gridModel)).toBe('1:name');
        });

        it('wraps at either end, stepping back with Shift+Enter', async () => {
            const {gridModel, find} = await renderAsync();

            await find.typeAsync('a');
            expect(activeMatch(gridModel)).toBe('header:name');

            find.press('Enter', {shiftKey: true});
            expect(activeMatch(gridModel)).toBe('3:city');
            expect(find.countLabel()).toBe('6/6');
            find.press('Enter');
            expect(activeMatch(gridModel)).toBe('header:name');
        });

        it('stays on the active match while the query is refined', async () => {
            const {gridModel, find} = await renderAsync();

            await find.typeAsync('a');
            find.press('Enter');
            find.press('Enter');
            expect(activeMatch(gridModel)).toBe('1:city');

            await find.typeAsync('ar');
            expect(activeMatch(gridModel)).toBe('1:city');
        });

        it('outlines a header match, and nothing for a cell match', async () => {
            const {container, find} = await renderAsync();

            await find.typeAsync('a');
            await waitFor(() =>
                expect(
                    container.querySelector('.ag-header-cell.xh-column-header--find-active')
                        ?.textContent
                ).toBe('Name')
            );

            find.press('Enter');
            await waitFor(() =>
                expect(container.querySelector('.xh-column-header--find-active')).toBeNull()
            );
        });

        it('matches raw values, not the text a renderer shows', async () => {
            const {find} = await renderAsync({
                columns: [{field: 'name'}, {field: 'qty', renderer: QTY_RENDERER}]
            });

            await find.typeAsync('1234');
            expect(find.countLabel()).toBe('1/1');
            await find.typeAsync('1,234');
            expect(find.countLabel()).toBe('0/0');
        });

        it('matches the text a text renderer shows, with or without its commas', async () => {
            const {find} = await renderAsync({
                columns: [{field: 'name'}, {field: 'qty', textRenderer: QTY_TEXT}]
            });

            await find.typeAsync('1,234');
            expect(find.countLabel()).toBe('1/1');
            await find.typeAsync('1234');
            expect(find.countLabel()).toBe('1/1');
        });

        it('matches raw values with matchRawValues', async () => {
            const {find} = await renderAsync(
                {columns: [{field: 'name'}, {field: 'qty', textRenderer: QTY_TEXT}]},
                {matchRawValues: true}
            );

            await find.typeAsync('1234');
            expect(find.countLabel()).toBe('1/1');
            await find.typeAsync('1,234');
            expect(find.countLabel()).toBe('0/0');
        });

        it('searches only the store fields of visible columns, as rows mode does', async () => {
            const {find} = await renderAsync({
                columns: [
                    {field: 'name', headerName: 'Name'},
                    {colId: 'town', headerName: 'Town', getValueFn: () => 'Townsville'}
                ]
            });

            await find.typeAsync('town');
            expect(find.countLabel()).toBe('0/0');
        });

        it('searches only the columns for includeFields', async () => {
            const {gridModel, find} = await renderAsync({}, {includeFields: ['city']});

            await find.typeAsync('a');
            expect(find.countLabel()).toBe('1/2');
            expect(activeMatch(gridModel)).toBe('1:city');
        });

        it('steps between cells in a grid without selection', async () => {
            const {gridModel, find} = await renderAsync({selModel: 'disabled'});

            await find.typeAsync('a');
            find.press('Enter');
            expect(activeMatch(gridModel)).toBe('1:name');
            expect(gridModel.selectedId).toBeNull();
        });

        it('scrolls to a header match after expanding its column group', async () => {
            const {gridModel, find} = await renderAsync({columns: GROUPED_COLUMNS}),
                agApi = gridModel.agApi,
                ensureColumnVisible = agApi.ensureColumnVisible.bind(agApi),
                displayedAtScroll: string[][] = [];
            agApi.ensureColumnVisible = (colId, position) => {
                displayedAtScroll.push(displayedColIds(gridModel));
                ensureColumnVisible(colId, position);
            };

            await find.typeAsync('city');
            expect(activeMatch(gridModel)).toBe('header:city');
            await waitFor(() => expect(displayedAtScroll).toHaveLength(1));
            expect(displayedAtScroll[0]).toContain('city');
        });

        it('steps on from the active match after a re-sort', async () => {
            const {gridModel, find} = await renderAsync();

            await find.typeAsync('a');
            find.press('Enter');
            expect(activeMatch(gridModel)).toBe('1:name');

            act(() => gridModel.setSortBy('name|desc'));
            await waitFor(() => expect(gridModel.agApi.getDisplayedRowAtIndex(0).id).toBe('ag_3'));

            find.press('Enter');
            expect(activeMatch(gridModel)).toBe('1:city');
        });

        it('keeps the active match as data updates, and drops matches no longer found', async () => {
            const {gridModel, find} = await renderAsync();

            await find.typeAsync('a');
            find.press('Enter');
            find.press('Enter');
            expect(activeMatch(gridModel)).toBe('1:city');

            act(() => gridModel.store.modifyRecords({id: 3, name: 'Delta'}));
            await waitFor(() => expect(find.countLabel()).toBe('3/6'));
            expect(activeMatch(gridModel)).toBe('1:city');

            act(() => gridModel.store.modifyRecords({id: 1, city: 'Oslo'}));
            await waitFor(() => expect(find.countLabel()).toBe('0/5'));
            expect(activeMatch(gridModel)).toBeNull();
        });

        it('clears the search on Esc, and focuses the matched cell', async () => {
            const {gridModel, find} = await renderAsync();

            await find.typeAsync('beta');
            find.press('Escape');

            await waitFor(() => expect(find.input.value).toBe(''));
            expect(activeMatch(gridModel)).toBeNull();
            expect(gridModel.agApi.getFocusedCell()).toMatchObject({rowIndex: 1});
            expect(gridModel.agApi.getFocusedCell().column.getColId()).toBe('name');
        });

        it('leaves Esc to a parent when there is nothing to clear', async () => {
            const {find} = await renderAsync();
            expect(fireEvent.keyDown(find.input, {key: 'Escape'})).toBe(true); // not prevented
        });

        it('ignores a model prop, which the text input would otherwise bind to', async () => {
            const {gridModel, find} = await renderAsync({}, {model: new OtherModel()});

            await find.typeAsync('beta');
            expect(activeMatch(gridModel)).toBe('2:name');
        });
    });

    describe('rows mode', () => {
        it('selects the first matching record by default', async () => {
            const {gridModel, find} = await renderAsync({selModel: 'single'}, {mode: undefined});

            await find.typeAsync('gam');
            await waitFor(() => expect(gridModel.selectedId).toBe(3));
        });

        it('matches columns in a collapsed column group', async () => {
            const {gridModel, find} = await renderAsync(
                {selModel: 'single', columns: GROUPED_COLUMNS},
                {mode: undefined}
            );

            await find.typeAsync('madrid');
            await waitFor(() => expect(gridModel.selectedId).toBe(3));
        });
    });

    describe('step buttons', () => {
        it('never take focus, so the input keeps it and its keys keep working', async () => {
            const {container, find} = await renderAsync();
            await find.typeAsync('a');

            const buttons = container.querySelectorAll('.xh-grid-find-field__controls button');
            expect(buttons).toHaveLength(2);
            buttons.forEach(it => {
                expect(it.getAttribute('tabindex')).toBe('-1');
                expect(fireEvent.mouseDown(it)).toBe(false); // default, which moves focus, prevented
            });
        });
    });
});

//------------------------
// Helpers
//------------------------
const DATA: PlainObject[] = [
    {id: 1, name: 'Alpha', qty: 10, city: 'Paris'},
    {id: 2, name: 'Beta', qty: 1234, city: 'Oslo'},
    {id: 3, name: 'Gamma', qty: 7, city: 'Madrid'}
];

const QTY_TEXT = (v: number) => v.toLocaleString('en-US'),
    QTY_RENDERER = (v: number) => `<b>${QTY_TEXT(v)}</b>`;

// City shows only while the group is expanded, and qty only while it is collapsed, as it starts.
const GROUPED_COLUMNS: GridConfig['columns'] = [
    {field: 'name', headerName: 'Name'},
    {
        groupId: 'details',
        collapsed: true,
        children: [
            {field: 'qty', headerName: 'Qty', groupShowMode: 'collapsed'},
            {field: 'city', headerName: 'City', groupShowMode: 'expanded'}
        ]
    }
];

class OtherModel extends HoistModel {
    @bindable accessor query: string = null;
}

async function renderAsync(
    config: GridConfig = {},
    findProps: GridFindFieldProps = {},
    waitForRows = true
) {
    const gridModel = new GridModel({
        columns: [
            {field: 'name', headerName: 'Name'},
            {field: 'qty', headerName: 'Qty'},
            {field: 'city', headerName: 'City'}
        ],
        cellSelectionModel: true,
        ...config
    });
    onTestFinished(() => gridModel.destroy());
    gridModel.loadData(DATA);

    const {container} = render(
        vbox({
            width: 600,
            height: 400,
            children: [
                // Most tests check where header matches fall, so turn them on by default.
                gridFindField({
                    gridModel,
                    mode: 'cells',
                    includeHeaders: true,
                    queryBuffer: 0,
                    ...findProps
                }),
                grid({model: gridModel, flex: 1})
            ]
        })
    );
    if (waitForRows) {
        await waitFor(() => expect(container.querySelectorAll('.ag-row')).toHaveLength(3));
    }
    // Find needs cell selection on, which needs ag-Grid Enterprise. Turn it on regardless - ag-Grid
    // Community makes no ranges, so each step moves on from the active match.
    act(() => gridModel.cellSelectionModel?.setEnabled(true));

    const input = container.querySelector('.xh-grid-find-field input') as HTMLInputElement,
        find = {
            input,
            countLabel: () =>
                container.querySelector('.xh-grid-find-field__count-label')?.textContent ?? null,
            press: (key: string, opts: KeyboardEventInit = {}) =>
                act(() => {
                    fireEvent.keyDown(input, {key, ...opts});
                }),
            typeAsync: async (value: string) => {
                fireEvent.change(input, {target: {value}});
                await waitFor(() =>
                    expect(
                        container.querySelector('.xh-grid-find-field__count-label')
                    ).not.toBeNull()
                );
                // Let the buffered search run.
                await act(() => new Promise(resolve => setTimeout(resolve, 10)));
            }
        };
    return {gridModel, container, find};
}

// The active match as `header:colId`, or `recordId:colId` for a cell.
function activeMatch(gridModel: GridModel): string {
    const match = XH.getModels<GridCellFindImplModel>(GridCellFindImplModel).find(
        it => it.innerGridModel === gridModel
    )?.activeMatch;
    if (!match) return null;
    return match.record ? `${match.record.id}:${match.colId}` : `header:${match.colId}`;
}

function displayedColIds(gridModel: GridModel): string[] {
    return gridModel.agApi.getAllDisplayedColumns().map(it => it.getColId());
}
