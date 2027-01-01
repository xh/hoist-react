/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {grid, type GridConfig, GridModel} from '@xh/hoist/cmp/grid';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {installAgGridForTests} from '@xh/hoist/test-support/agGrid';
import {render, waitFor} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * Cell range selection on GridModel (#4920) is opt-in, and needs ag-Grid Enterprise. These tests
 * pin down that grids without the flag are unchanged, and that a grid with it stays off where it
 * is not supported.
 *
 * Range behavior itself needs ag-Grid Enterprise's `CellSelectionModule`. hoist-react depends only
 * on ag-Grid Community, so that behavior is not covered here.
 */
describe('GridCellSelectionModel', () => {
    beforeAll(async () => {
        await initTestAppAsync();
        installAgGridForTests();
    });

    it('leaves grids without the flag unchanged', async () => {
        const {gridModel} = await renderGridAsync({cellSelectionModel: false}),
            {agApi} = gridModel;

        expect(gridModel.cellSelectionModel).toBeNull();
        expect(agApi.getGridOption('cellSelection')).toBeUndefined();
        expect(agApi.getGridOption('rowSelection')).toMatchObject({
            enableClickSelection: 'enableSelection',
            copySelectedRows: true
        });
    });

    it("takes a mode, where true means 'multipleRanges' and false 'disabled'", () => {
        const modeOf = (cellSelectionModel: GridConfig['cellSelectionModel']) => {
            const gridModel = new GridModel({columns: [{field: 'name'}], cellSelectionModel});
            onTestFinished(() => gridModel.destroy());
            return gridModel.cellSelectionModel?.mode ?? null;
        };
        expect(modeOf('singleRange')).toBe('singleRange');
        expect(modeOf('multipleRanges')).toBe('multipleRanges');
        expect(modeOf(true)).toBe('multipleRanges');
        expect(modeOf('disabled')).toBeNull();
        expect(modeOf(false)).toBeNull();
    });

    it("is supported with selModel mode 'multiple'", () => {
        const gridModel = new GridModel({
            columns: [{field: 'name'}],
            selModel: 'multiple',
            cellSelectionModel: true
        });
        onTestFinished(() => gridModel.destroy());
        expect(gridModel.cellSelectionModel).not.toBeNull();
    });

    it("stays off, with a warning, without ag-Grid's CellSelectionModule", async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        onTestFinished(() => warn.mockRestore());

        const {gridModel, container} = await renderGridAsync({cellSelectionModel: true}),
            {agApi, cellSelectionModel} = gridModel;
        await waitFor(() =>
            expect(warn.mock.calls.flat().join(' ')).toContain('CellSelectionModule')
        );

        expect(cellSelectionModel.isEnabled).toBe(false);
        expect(agApi.getGridOption('cellSelection')).toBeUndefined();
        expect(agApi.getGridOption('rowSelection')).toMatchObject({
            enableClickSelection: 'enableSelection',
            copySelectedRows: true
        });
        expect(container.querySelector('.xh-grid--cell-selection')).toBeNull();
    });

    it('turns off when its grid unmounts', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        onTestFinished(() => warn.mockRestore());

        const {gridModel, unmount} = await renderGridAsync({cellSelectionModel: true}),
            {cellSelectionModel} = gridModel;
        // Stand in for CellSelectionModule, which ag-Grid Community does not have.
        cellSelectionModel.setEnabled(true);

        unmount();
        expect(cellSelectionModel.isEnabled).toBe(false);
        expect(cellSelectionModel.isEmpty).toBe(true);
    });
});

//------------------------
// Helpers
//------------------------
async function renderGridAsync(config: GridConfig) {
    const gridModel = new GridModel({columns: [{field: 'name'}, {field: 'qty'}], ...config});
    onTestFinished(() => gridModel.destroy());
    gridModel.loadData([
        {id: 1, name: 'Alpha', qty: 1},
        {id: 2, name: 'Beta', qty: 2}
    ]);

    const {container, unmount} = render(grid({model: gridModel, width: 600, height: 400}));
    await waitFor(() => expect(container.querySelectorAll('.ag-row')).toHaveLength(2));
    return {gridModel, container, unmount};
}
