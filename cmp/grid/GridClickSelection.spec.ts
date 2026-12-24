/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {grid, type GridConfig, GridModel} from '@xh/hoist/cmp/grid';
import {reaction} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {installAgGridForTests} from '@xh/hoist/test-support/agGrid';
import {wait} from '@xh/hoist/promise';
import {act, fireEvent, render, waitFor} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * How clicks on rows change a grid's selection. Apps drive detail panels from `selectedRecord` and
 * read it in double-click handlers, so clicking a selected row must not clear it.
 *
 * Guards against AG Grid 37, which by default deselects the only selected row on a plain click.
 */
describe('Grid click selection', () => {
    beforeAll(async () => {
        await initTestAppAsync();
        installAgGridForTests();
    });

    describe.each(['single', 'multiple'] as const)('with selModel mode %s', selModel => {
        it('keeps the only selected row selected on a plain click', async () => {
            const {gridModel, clickAsync} = await renderGridAsync({selModel});

            await clickAsync(1);
            expect(gridModel.selectedIds).toEqual([1]);

            await clickAsync(1);
            expect(gridModel.selectedIds).toEqual([1]);
        });

        it('moves the selection to another row on a plain click', async () => {
            const {gridModel, clickAsync} = await renderGridAsync({selModel});

            await clickAsync(1);
            await clickAsync(2);
            expect(gridModel.selectedIds).toEqual([2]);
        });

        it('keeps the selection steady through a double-click on a selected row', async () => {
            const handlerIds = [],
                {gridModel, clickAsync, doubleClickAsync} = await renderGridAsync({
                    selModel,
                    onRowDoubleClicked: () => handlerIds.push(gridModel.selectedId)
                });
            await clickAsync(1);

            const changes = [];
            onTestFinished(
                reaction(
                    () => gridModel.selectedId,
                    id => changes.push(id)
                )
            );
            await doubleClickAsync(1);

            expect(handlerIds).toEqual([1]);
            expect(changes).toEqual([]);
        });

        it.each(['ctrlKey', 'metaKey'])('toggles a row on a click with %s', async key => {
            const {gridModel, clickAsync} = await renderGridAsync({selModel});

            await clickAsync(1, {[key]: true});
            expect(gridModel.selectedIds).toEqual([1]);

            await clickAsync(1, {[key]: true});
            expect(gridModel.selectedIds).toEqual([]);
        });
    });

    it('adds and removes one row of several on a Ctrl+click', async () => {
        const {gridModel, clickAsync} = await renderGridAsync({selModel: 'multiple'});

        await clickAsync(1);
        await clickAsync(2, {ctrlKey: true});
        expect(gridModel.selectedIds).toEqual([1, 2]);

        await clickAsync(1, {ctrlKey: true});
        expect(gridModel.selectedIds).toEqual([2]);
    });

    it('reduces a multiple selection to the row clicked', async () => {
        const {gridModel, clickAsync} = await renderGridAsync({selModel: 'multiple'});

        await clickAsync(1);
        await clickAsync(3, {shiftKey: true});
        expect(gridModel.selectedIds).toEqual([1, 2, 3]);

        await clickAsync(2);
        expect(gridModel.selectedIds).toEqual([2]);
    });

    it('ignores clicks when agOptions turn click selection off', async () => {
        const {gridModel, clickAsync} = await renderGridAsync(
            {selModel: 'multiple'},
            {
                rowSelection: {enableClickSelection: false}
            }
        );
        await act(() => gridModel.selectAsync(1));

        await clickAsync(1, {ctrlKey: true});
        await clickAsync(2);
        expect(gridModel.selectedIds).toEqual([1]);
    });
});

//------------------------
// Helpers
//------------------------
async function renderGridAsync(config: GridConfig, agOptions = {}) {
    const gridModel = new GridModel({columns: [{field: 'name'}], ...config});
    onTestFinished(() => gridModel.destroy());
    gridModel.loadData([
        {id: 1, name: 'Alpha'},
        {id: 2, name: 'Beta'},
        {id: 3, name: 'Gamma'}
    ]);

    const {container} = render(grid({model: gridModel, agOptions, width: 600, height: 400}));
    await waitFor(() => expect(container.querySelectorAll('.ag-row')).toHaveLength(3));

    // AG Grid reports clicks and selection changes on later ticks, so each click waits for them.
    // `detail` is the browser's click count, which AG Grid reads to spot a double-click.
    const getCell = (id: number) =>
            container.querySelector(`.ag-row[row-index="${id - 1}"] .ag-cell`),
        clickAsync = (id: number, init: MouseEventInit = {}) =>
            act(async () => {
                fireEvent.click(getCell(id), {detail: 1, ...init});
                await wait(50);
            }),
        doubleClickAsync = async (id: number) => {
            await clickAsync(id);
            await act(async () => {
                fireEvent.click(getCell(id), {detail: 2});
                fireEvent.doubleClick(getCell(id), {detail: 2});
                await wait(50);
            });
        };

    return {gridModel, clickAsync, doubleClickAsync};
}
