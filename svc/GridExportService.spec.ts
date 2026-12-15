/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {type GridConfig, GridModel} from '@xh/hoist/cmp/grid';
import {XH} from '@xh/hoist/core';
import {hoistCore, initTestAppAsync, noContent, server, xhUrl} from '@xh/hoist/test-support';
import {http} from 'msw';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * The payload GridExportService sends to hoist-core's `xh/export`. Apps build workbooks from
 * `getExportSheet()` and server-side jobs render the same sheets, so its shape is a contract with
 * hoist-core. A single grid's export must keep the original top-level payload, which every
 * hoist-core version accepts.
 */
describe('GridExportService', () => {
    beforeAll(async () => {
        hoistCore.environment.hoistCoreVersion = '46.0.0';
        await initTestAppAsync();
    });

    describe('getExportSheet', () => {
        it('builds the header row, then summary rows, then records', () => {
            const gridModel = createGridModel({showSummary: true});
            gridModel.loadData(
                [
                    {id: 1, name: 'Alpha', qty: 10},
                    {id: 2, name: 'Beta', qty: 20}
                ],
                {id: 'sum', name: 'Total', qty: 30}
            );

            const sheet = XH.gridExportService.getExportSheet(gridModel, {name: 'Positions'});

            expect(sheet.name).toBe('Positions');
            expect(sheet.type).toBe('excelTable');
            expect(sheet.meta.map(it => it.field)).toEqual(['name', 'qty']);
            expect(sheet.rows).toEqual([
                {data: ['Name', 'Qty'], depth: 0},
                {data: ['Total', '30'], depth: 0},
                {data: ['Alpha', '10'], depth: 1},
                {data: ['Beta', '20'], depth: 1}
            ]);
        });

        it('places tree records at their depth below the header', () => {
            const gridModel = createGridModel({treeMode: true});
            gridModel.loadData([
                {id: 1, name: 'Parent', qty: 3, children: [{id: 2, name: 'Child', qty: 3}]}
            ]);

            const {rows} = XH.gridExportService.getExportSheet(gridModel);

            expect(rows.map(it => it.depth)).toEqual([0, 1, 2]);
        });

        it("applies the grid's exportOptions, with its own options taking precedence", () => {
            const gridModel = createGridModel({
                exportOptions: {type: 'excel', columns: ['name']}
            });
            gridModel.loadData([{id: 1, name: 'Alpha', qty: 10}]);

            const fromGrid = XH.gridExportService.getExportSheet(gridModel),
                overridden = XH.gridExportService.getExportSheet(gridModel, {
                    type: 'excelTable',
                    columns: ['qty']
                });

            expect(fromGrid.type).toBe('excel');
            expect(fromGrid.meta.map(it => it.field)).toEqual(['name']);
            expect(overridden.type).toBe('excelTable');
            expect(overridden.meta.map(it => it.field)).toEqual(['qty']);
        });

        it('returns null for a grid with no records or no exportable columns', () => {
            const empty = createGridModel(),
                noColumns = createGridModel({exportOptions: {columns: []}});
            noColumns.loadData([{id: 1, name: 'Alpha', qty: 10}]);

            expect(XH.gridExportService.getExportSheet(empty)).toBeNull();
            expect(XH.gridExportService.getExportSheet(noColumns)).toBeNull();
        });

        it('uses excelTable for a grid that exports CSV', () => {
            const gridModel = createGridModel({exportOptions: {type: 'csv'}});
            gridModel.loadData([{id: 1, name: 'Alpha', qty: 10}]);

            expect(XH.gridExportService.getExportSheet(gridModel).type).toBe('excelTable');
        });
    });

    describe('exportWorkbookAsync', () => {
        it('posts the sheets in order, skipping grids with no data', async () => {
            const posted = captureExports(),
                positions = createGridModel(),
                trades = createGridModel(),
                empty = createGridModel();
            positions.loadData([{id: 1, name: 'Alpha', qty: 10}]);
            trades.loadData([{id: 1, name: 'Beta', qty: 20}]);

            await XH.gridExportService.exportWorkbookAsync(
                [
                    XH.gridExportService.getExportSheet(positions, {
                        name: 'Positions',
                        tabColor: '#4472C4'
                    }),
                    {gridModel: empty, name: 'Empty'},
                    {gridModel: trades, name: 'Trades', type: 'excel'}
                ],
                {filename: 'daily-report'}
            );

            expect(posted).toHaveLength(1);
            const [params] = posted;
            expect(params.filename).toBe('daily-report');
            expect(params.meta).toBeUndefined();
            expect(params.sheets.map(it => [it.name, it.type, it.tabColor])).toEqual([
                ['Positions', 'excelTable', '#4472C4'],
                ['Trades', 'excel', null]
            ]);
            expect(params.sheets[1].rows[1]).toEqual({data: ['Beta', '20'], depth: 1});
        });

        it('sends no request and warns when no grid has data', async () => {
            const posted = captureExports(),
                warn = vi.spyOn(XH, 'warningToast');
            onTestFinished(() => warn.mockRestore());

            await XH.gridExportService.exportWorkbookAsync([
                {gridModel: createGridModel(), name: 'Empty'},
                null
            ]);

            expect(posted).toHaveLength(0);
            expect(warn).toHaveBeenCalledWith('No data found to export.');
        });

        it('throws without sending data when hoist-core is too old for workbooks', async () => {
            const posted = captureExports(),
                gridModel = createGridModel(),
                {environmentService} = XH,
                get = environmentService.get.bind(environmentService),
                spy = vi
                    .spyOn(environmentService, 'get')
                    .mockImplementation(key => (key === 'hoistCoreVersion' ? '45.0.0' : get(key)));
            onTestFinished(() => spy.mockRestore());
            gridModel.loadData([{id: 1, name: 'Alpha', qty: 10}]);

            await expect(
                XH.gridExportService.exportWorkbookAsync([{gridModel, name: 'Positions'}])
            ).rejects.toThrow(/requires hoist-core/);
            expect(posted).toHaveLength(0);
        });
    });

    describe('exportAsync', () => {
        it("posts a single grid's export as the original top-level payload", async () => {
            const posted = captureExports(),
                gridModel = createGridModel();
            gridModel.loadData([{id: 1, name: 'Alpha', qty: 10}]);

            await XH.gridExportService.exportAsync(gridModel, {filename: 'positions'});

            const [params] = posted;
            expect(Object.keys(params).sort()).toEqual(['filename', 'meta', 'rows', 'type']);
            expect(params.type).toBe('excelTable');
            expect(params.rows).toEqual([
                {data: ['Name', 'Qty'], depth: 0},
                {data: ['Alpha', '10'], depth: 1}
            ]);
        });
    });
});

//------------------------
// Helpers
//------------------------
function createGridModel(config: Partial<GridConfig> = {}): GridModel {
    const gridModel = new GridModel({
        store: {fields: [{name: 'name'}, {name: 'qty', type: 'number'}]},
        columns: [{field: 'name'}, {field: 'qty'}],
        ...config
    });
    onTestFinished(() => gridModel.destroy());
    return gridModel;
}

// Serve `xh/export` with an empty 204, so no file downloads, and collect each posted `params`.
function captureExports(): any[] {
    const ret = [];
    server.use(
        http.post(xhUrl('xh/export'), async ({request}) => {
            const formData = await request.formData();
            ret.push(JSON.parse(formData.get('params') as string));
            return noContent();
        })
    );
    return ret;
}
