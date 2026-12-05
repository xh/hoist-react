/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {AgGrid} from '@xh/hoist/cmp/ag-grid';
import {grid, type GridConfig, GridModel, type GridProps} from '@xh/hoist/cmp/grid';
import type {PlainObject} from '@xh/hoist/core';
import {numberTextRenderer} from '@xh/hoist/format';
import {wait} from '@xh/hoist/promise';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {installAgGridForTests} from '@xh/hoist/test-support/agGrid';
import {act, render, waitFor} from '@testing-library/react';
import type {GridApi} from 'ag-grid-community';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * What the Grid component hands to ag-Grid, and what ag-Grid renders from it. Row and header
 * heights and the per-cell rendering path are the contracts that decide a grid's rendering cost.
 */
describe('Grid', () => {
    beforeAll(async () => {
        await initTestAppAsync();
        installAgGridForTests();
    });

    const rowHeights = (AgGrid as any).ROW_HEIGHTS,
        headerHeights = (AgGrid as any).HEADER_HEIGHTS;

    it('publishes its row and header heights to ag-Grid as theme variables', async () => {
        const {gridModel, frame} = await renderGridAsync({sizingMode: 'compact'});
        expect(frame.style.getPropertyValue('--ag-row-height')).toBe(`${rowHeights.compact}px`);
        expect(frame.style.getPropertyValue('--ag-header-height')).toBe(
            `${headerHeights.compact}px`
        );

        gridModel.sizingMode = 'large';
        await waitFor(() =>
            expect(frame.style.getPropertyValue('--ag-row-height')).toBe(`${rowHeights.large}px`)
        );
        expect(frame.style.getPropertyValue('--ag-header-height')).toBe(`${headerHeights.large}px`);
    });

    it('raises the row height variable to the tallest visible Column.rowHeight', async () => {
        const {frame} = await renderGridAsync({
            columns: [{field: 'name', rowHeight: rowHeights.standard + 30}, {field: 'qty'}]
        });
        expect(frame.style.getPropertyValue('--ag-row-height')).toBe(
            `${rowHeights.standard + 30}px`
        );
    });

    it('hands ag-Grid the header height for its sizing mode, and 0 to hide headers', async () => {
        const {gridModel} = await renderGridAsync({sizingMode: 'standard'}),
            {agApi} = gridModel;
        expect(agApi.getGridOption('headerHeight')).toBe(headerHeights.standard);

        gridModel.hideHeaders = true;
        await waitFor(() => expect(agApi.getGridOption('headerHeight')).toBe(0));
    });

    // AG Grid redraws every rendered row for each pinned row option it is passed.
    it.each(['top', 'bottom'] as const)(
        'passes AG Grid only the %s pinned rows when the summary changes',
        async showSummary => {
            const {gridModel} = await renderGridAsync({showSummary}),
                {agApi, store} = gridModel,
                updateGridOptions = vi.spyOn(agApi, 'updateGridOptions'),
                key = showSummary === 'top' ? 'pinnedTopRowData' : 'pinnedBottomRowData',
                pinnedKeys = () =>
                    updateGridOptions.mock.calls.flatMap(([opts]) =>
                        Object.keys(opts).filter(k => k.startsWith('pinned'))
                    ),
                rows = [
                    {id: 1, name: 'Alpha', qty: 1},
                    {id: 2, name: 'Beta', qty: 2}
                ];

            gridModel.loadData(rows, {id: 'sum', qty: 3});
            await waitFor(() => expect(pinnedKeys()).toEqual([key]));

            // A data change that keeps the summary record passes no pinned rows.
            store.setFilter({field: 'name', op: '=', value: 'Alpha'});
            await waitFor(() => expect(agApi.getDisplayedRowCount()).toBe(1));
            expect(pinnedKeys()).toEqual([key]);

            gridModel.loadData(rows, {id: 'sum', qty: 4});
            await waitFor(() => expect(pinnedKeys()).toEqual([key, key]));
        }
    );

    it('moves the summary row when showSummary changes side', async () => {
        const {gridModel} = await renderGridAsync({showSummary: 'top'}),
            {agGridModel} = gridModel,
            pinned = () =>
                [agGridModel.getPinnedTopRowData(), agGridModel.getPinnedBottomRowData()].map(
                    rows => rows.map(it => (it.isSummary ? 'summary' : it.id))
                );

        gridModel.loadData([{id: 1, name: 'Alpha', qty: 1}], {id: 'sum', qty: 1});
        await waitFor(() => expect(pinned()).toEqual([['summary'], []]));

        gridModel.showSummary = 'bottom';
        await waitFor(() => expect(pinned()).toEqual([[], ['summary']]));
    });

    it('leaves the visibility of a grouped column to ag-Grid', async () => {
        const {gridModel} = await renderGridAsync({
                columns: [{field: 'name'}, {field: 'qty'}, {field: 'region'}]
            }),
            {agApi} = gridModel,
            agState = (colId: string) => agApi.getColumnState().find(it => it.colId === colId),
            agHidden = (colId: string) => agState(colId).hide;
        stubAgGrouping(agApi);

        act(() => gridModel.setGroupBy('name'));
        await waitFor(() => expect(agHidden('name')).toBe(true));

        // Column state changes must not show the grouped column, or record it as hidden.
        act(() => {
            gridModel.setColumns([{field: 'name'}, {field: 'qty'}, {field: 'region'}]);
            gridModel.updateColumnState([{colId: 'qty', width: 150}]);
            gridModel.noteAgColumnStateChanged(agApi.getColumnState());
        });
        await waitFor(() => expect(agState('qty').width).toBe(150));
        expect(agHidden('name')).toBe(true);
        expect(gridModel.isColumnVisible('name')).toBe(true);

        act(() => gridModel.setGroupBy(null));
        await waitFor(() => expect(agHidden('name')).toBe(false));
    });

    // A suppressed ag-Grid transaction would flag the next refresh of any kind to rebuild the tree.
    it('writes value-only updates in tree grids to the row nodes, without a model refresh', async () => {
        const {gridModel, container, onRowDataUpdated} = await renderTreeWithRowDataUpdatedAsync(),
            {agApi, store} = gridModel;

        store.modifyRecords({id: 1, qty: 5});
        await waitFor(() => expect(qtyText(container, 'ag_1')).toBe('5'));
        expect(agApi.getRowNode('ag_1').data).toBe(store.getById(1));

        // ag-Grid delivers the event on a timeout - one more lets any event from the update land.
        await wait();
        expect(onRowDataUpdated).not.toHaveBeenCalled();

        // An add still fires it, showing the spy is live.
        store.addRecords({id: 3, name: 'Gamma', qty: 3});
        await waitFor(() => expect(onRowDataUpdated).toHaveBeenCalledOnce());
    });

    it('applies value-only updates in flat grids as ag-Grid transactions', async () => {
        const {gridModel, container, onRowDataUpdated} = await renderWithRowDataUpdatedAsync();

        gridModel.store.modifyRecords({id: 1, qty: 5});
        await waitFor(() => expect(onRowDataUpdated).toHaveBeenCalledOnce());
        expect(qtyText(container, 'ag_1')).toBe('5');
    });

    it('refreshes the model for value-only updates in tree grids with ag-Grid aggregation', async () => {
        const {gridModel, container, onRowDataUpdated} = await renderTreeWithRowDataUpdatedAsync(),
            {agApi, store} = gridModel;
        // Stands in for an Enterprise aggFunc - community ag-Grid never activates aggregation.
        vi.spyOn(agApi.getColumn('qty'), 'isValueActive').mockReturnValue(true);

        store.modifyRecords({id: 1, qty: 5});
        await waitFor(() => expect(onRowDataUpdated).toHaveBeenCalledOnce());
        expect(qtyText(container, 'ag_1')).toBe('5');
    });

    it('refreshes the model for value-only updates in tree grids with getGroupRowAgg', async () => {
        const {gridModel, container, onRowDataUpdated} = await renderTreeWithRowDataUpdatedAsync({
            getGroupRowAgg: () => ({})
        });

        gridModel.store.modifyRecords({id: 1, qty: 5});
        await waitFor(() => expect(onRowDataUpdated).toHaveBeenCalledOnce());
        expect(qtyText(container, 'ag_1')).toBe('5');
    });

    it('renders columns without a renderer as plain text, and others through the wrapper', async () => {
        const {container} = await renderGridAsync({
                columns: [{field: 'name'}, {field: 'qty', renderer: v => `${v}!`}]
            }),
            [name, qty] = container.querySelectorAll('.ag-row[row-id="ag_1"] .ag-cell');

        expect(name.classList.contains('xh-cell--plain')).toBe(true);
        expect(name.querySelector('.xh-cell-inner-wrapper')).toBeNull();
        expect(name.textContent).toBe('Alpha');

        expect(qty.classList.contains('xh-cell--plain')).toBe(false);
        expect(qty.querySelector('.xh-cell-inner-wrapper').textContent).toBe('1!');
    });

    it("writes a text renderer's text into a plain cell, styled by its cellClassRules", async () => {
        const {container} = await renderGridAsync({
                columns: [
                    {field: 'name'},
                    {field: 'qty', textRenderer: numberTextRenderer({colorSpec: true})}
                ]
            }),
            [, qty] = container.querySelectorAll('.ag-row[row-id="ag_1"] .ag-cell');

        expect(qty.classList.contains('xh-cell--plain')).toBe(true);
        expect(qty.querySelector('.xh-cell-inner-wrapper')).toBeNull();
        expect(qty.textContent).toBe('1');
        expect(qty.classList.contains('xh-pos-val')).toBe(true);
    });

    it("shows '#ERROR' in the cell of a text renderer that throws, and renders the other cells", async () => {
        const {container} = await renderGridAsync({
                columns: [
                    {field: 'name'},
                    {
                        field: 'qty',
                        textRenderer: v => {
                            if (v === 1) throw new Error('bad value');
                            return `${v}!`;
                        }
                    }
                ]
            }),
            cells = (rowId: string) =>
                Array.from(container.querySelectorAll(`.ag-row[row-id="${rowId}"] .ag-cell`)).map(
                    it => it.textContent
                );

        expect(cells('ag_1')).toEqual(['Alpha', '#ERROR']);
        expect(cells('ag_2')).toEqual(['Beta', '2!']);
    });

    // The cell class rules of a `strictZero: false` text renderer format the value too, to test for a
    // rounded zero. A string such as 'N/A' formats as NaN, which is neither zero nor signed.
    it('shows NaN, with no sign class, for a string a strictZero: false text renderer cannot parse', async () => {
        const {container} = await renderGridAsync(
                {
                    columns: [
                        {field: 'name'},
                        {
                            field: 'qty',
                            textRenderer: numberTextRenderer({strictZero: false, colorSpec: true})
                        }
                    ]
                },
                [
                    {id: 1, name: 'Alpha', qty: 'N/A'},
                    {id: 2, name: 'Beta', qty: -2}
                ]
            ),
            qtyCell = (rowId: string) =>
                container.querySelectorAll(`.ag-row[row-id="${rowId}"] .ag-cell`)[1];

        expect(qtyCell('ag_1').textContent).toBe('NaN');
        expect(qtyCell('ag_1').className).not.toMatch(/xh-(pos|neg|neutral)-val/);
        expect(qtyCell('ag_2').textContent).toBe('-2');
        expect(qtyCell('ag_2').classList.contains('xh-neg-val')).toBe(true);
    });
});

// Stands in for ag-Grid Enterprise row grouping: hide each grouped column, re-show each ungrouped.
function stubAgGrouping(agApi: GridApi) {
    let grouped: string[] = [];
    vi.spyOn(agApi, 'setRowGroupColumns').mockImplementation((colIds: string[]) => {
        const state = [
            ...grouped.filter(it => !colIds.includes(it)).map(colId => ({colId, hide: false})),
            ...colIds.map(colId => ({colId, hide: true}))
        ];
        grouped = colIds;
        agApi.applyColumnState({state});
    });
}

function qtyText(container: HTMLElement, rowId: string) {
    return container.querySelectorAll(`.ag-row[row-id="${rowId}"] .ag-cell`)[1]?.textContent;
}

// Renders a grid with an `onRowDataUpdated` spy, cleared of the initial load's call.
async function renderWithRowDataUpdatedAsync(agOptions: GridProps['agOptions'] = {}) {
    const onRowDataUpdated = vi.fn(),
        rendered = await renderGridAsync({}, undefined, {...agOptions, onRowDataUpdated});
    await waitFor(() => expect(onRowDataUpdated).toHaveBeenCalled());
    onRowDataUpdated.mockClear();
    return {...rendered, onRowDataUpdated};
}

// Community ag-Grid cannot render tree data - flag the model only, which is all the
// transaction manager reads.
async function renderTreeWithRowDataUpdatedAsync(agOptions: GridProps['agOptions'] = {}) {
    const rendered = await renderWithRowDataUpdatedAsync(agOptions);
    rendered.gridModel.treeMode = true;
    return rendered;
}

async function renderGridAsync(
    config: GridConfig = {},
    data: PlainObject[] = [
        {id: 1, name: 'Alpha', qty: 1},
        {id: 2, name: 'Beta', qty: 2}
    ],
    agOptions: GridProps['agOptions'] = {}
) {
    const gridModel = new GridModel({columns: [{field: 'name'}, {field: 'qty'}], ...config});
    onTestFinished(() => gridModel.destroy());
    gridModel.loadData(data);

    const {container} = render(grid({model: gridModel, width: 600, height: 400, agOptions}));
    await waitFor(() => expect(container.querySelectorAll('.ag-row')).toHaveLength(2));
    return {gridModel, container, frame: container.querySelector('.xh-ag-grid') as HTMLElement};
}
