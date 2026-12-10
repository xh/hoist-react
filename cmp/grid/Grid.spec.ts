/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {AgGrid} from '@xh/hoist/cmp/ag-grid';
import {grid, type GridConfig, GridModel} from '@xh/hoist/cmp/grid';
import {div, fragment} from '@xh/hoist/cmp/layout';
import {hoistCmp, type PlainObject, uses} from '@xh/hoist/core';
import {numberTextRenderer} from '@xh/hoist/format';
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

    it('remounts on its GridModel without updating observers while rendering, and reloads its rows', async () => {
        const {gridModel, container, rerender} = await renderGridAsync(),
            consoleError = vi.spyOn(console, 'error');
        onTestFinished(() => consoleError.mockRestore());

        rerender(gridWithStatus(gridModel, 'remount'));
        await waitFor(() => expect(container.querySelectorAll('.ag-row')).toHaveLength(2));

        expect(consoleError.mock.calls.flat().join(' ')).not.toMatch(/while rendering/);
        expect(container.querySelector('.synced-status').textContent).toBe('true');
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

    describe('cellStyle and rowStyle', () => {
        const cell = (container: HTMLElement, rowId: string, idx: number) =>
                container.querySelectorAll<HTMLElement>(`.ag-row[row-id="${rowId}"] .ag-cell`)[idx],
            row = (container: HTMLElement, rowId: string) =>
                container.querySelector<HTMLElement>(`.ag-row[row-id="${rowId}"]`);

        it("styles each cell with a column's cellStyle object", async () => {
            const {container} = await renderGridAsync({
                columns: [{field: 'name', cellStyle: {fontWeight: 'bold'}}, {field: 'qty'}]
            });

            expect(cell(container, 'ag_1', 0).style.fontWeight).toBe('bold');
            expect(cell(container, 'ag_1', 1).style.fontWeight).toBe('');
        });

        it('styles each cell from a cellStyle function of its value and record', async () => {
            const {container} = await renderGridAsync({
                columns: [
                    {field: 'name'},
                    {
                        field: 'qty',
                        cellStyle: (v, {record}) => ({
                            color: v > 1 ? 'red' : null,
                            fontStyle: record.data.name === 'Alpha' ? 'italic' : null
                        })
                    }
                ]
            });

            expect(cell(container, 'ag_1', 1).style.fontStyle).toBe('italic');
            expect(cell(container, 'ag_1', 1).style.color).toBe('');
            expect(cell(container, 'ag_2', 1).style.color).toBe('red');
        });

        it('clears its styles when a cellStyle function returns null on refresh', async () => {
            let limit = 1;
            const {container, gridModel} = await renderGridAsync({
                columns: [
                    {field: 'name'},
                    {field: 'qty', cellStyle: v => (v > limit ? {color: 'red'} : null)}
                ]
            });
            expect(cell(container, 'ag_2', 1).style.color).toBe('red');

            limit = 5;
            await act(async () => gridModel.agApi.refreshCells({force: true}));

            expect(cell(container, 'ag_2', 1).style.color).toBe('');
        });

        it('styles each row from rowStyle, and clears a property it sets to null when the row refreshes', async () => {
            let limit = 1;
            const {container, gridModel} = await renderGridAsync({
                rowStyle: record => ({fontWeight: record.data.qty > limit ? 'bold' : null})
            });
            expect(row(container, 'ag_2').style.fontWeight).toBe('bold');
            expect(row(container, 'ag_1').style.fontWeight).toBe('');

            limit = 5;
            await act(async () => {
                const node = gridModel.agApi.getRowNode('ag_2');
                node.setData(node.data);
            });

            expect(row(container, 'ag_2').style.fontWeight).toBe('');
        });

        it('takes a fixed rowStyle object', async () => {
            const {container} = await renderGridAsync({rowStyle: {fontStyle: 'italic'}});
            expect(row(container, 'ag_1').style.fontStyle).toBe('italic');
        });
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

async function renderGridAsync(
    config: GridConfig = {},
    data: PlainObject[] = [
        {id: 1, name: 'Alpha', qty: 1},
        {id: 2, name: 'Beta', qty: 2}
    ]
) {
    const gridModel = new GridModel({columns: [{field: 'name'}, {field: 'qty'}], ...config});
    onTestFinished(() => gridModel.destroy());
    gridModel.loadData(data);

    const {container, rerender} = render(gridWithStatus(gridModel, 'first'));
    await waitFor(() => expect(container.querySelectorAll('.ag-row')).toHaveLength(2));
    return {
        gridModel,
        container,
        rerender,
        frame: container.querySelector('.xh-ag-grid') as HTMLElement
    };
}

// A grid keyed to force a remount, beside a component that observes its data sync.
function gridWithStatus(gridModel: GridModel, key: string) {
    return fragment(
        syncedStatus({model: gridModel}),
        grid({key, model: gridModel, width: 600, height: 400})
    );
}

const syncedStatus = hoistCmp.factory<GridModel>({
    model: uses(GridModel),
    render: ({model}) => div({className: 'synced-status', children: String(model.isDataSynced)})
});
