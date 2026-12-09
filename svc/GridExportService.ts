/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {ExcelFormat} from '@xh/hoist/cmp/grid';
import type {CallContext, PlainObject, TrackOptions} from '@xh/hoist/core';
import {HoistService, XH} from '@xh/hoist/core';
import {fmtDate} from '@xh/hoist/format';
import {Icon} from '@xh/hoist/icon';
import {isLocalDate, SECONDS} from '@xh/hoist/utils/datetime';
import {checkMinVersion, downloadBlob, throwIf, withDefault} from '@xh/hoist/utils/js';
import {
    castArray,
    countBy,
    isEmpty,
    isFunction,
    isNil,
    isString,
    pickBy,
    sortBy,
    compact,
    findIndex,
    keys,
    isBoolean,
    isDate,
    isNumber,
    some,
    sum,
    sumBy
} from 'lodash';
import {span, a} from '@xh/hoist/cmp/layout';
import {wait} from '@xh/hoist/promise';
import type {GridModel, Column} from '@xh/hoist/cmp/grid';
import type {FieldType, StoreRecord} from '@xh/hoist/data';

/**
 * Minimum hoist-core version for {@link GridExportService.exportWorkbookAsync}, the first that
 * renders the multi-sheet `sheets` payload.
 */
export const WORKBOOK_MIN_HOIST_CORE_VERSION = '46.0.0-SNAPSHOT';

/**
 * Exports Grid data to either Excel or CSV via Hoist's server-side export capabilities.
 * See the Column API for options to control exported values and formats.
 */
export class GridExportService extends HoistService {
    override telemetryPrefix = 'xh.client';

    override xhImpl = true;

    static instance: GridExportService;

    /**
     * Export the data within a GridModel to a file. Typically called via `GridModel.exportAsync()`.
     */
    async exportAsync(gridModel: GridModel, opts: ExportOptions = {}) {
        return this.runner()
            .span('gridExport')
            .run(ctx => this.doExportAsync(gridModel, opts, ctx));
    }

    /**
     * Build one grid's sheet for {@link exportWorkbookAsync}, without exporting it.
     *
     * Applies `gridModel.exportOptions` as {@link GridModel.exportAsync} does, with `opts` taking
     * precedence. The sheet holds the same columns, values, formats and rows as that grid's own
     * Excel export.
     *
     * The type follows the grid's `exportOptions.type`, as its export button does. The grid's
     * "Export to Excel" context menu item always uses 'excelTable', so a grid that sets
     * `exportOptions.type: 'excel'` gets a plain sheet here but a table from that menu item. Pass
     * `opts.type` to choose.
     *
     * @returns the sheet, or null if the grid has no records or no exportable columns.
     */
    getExportSheet(gridModel: GridModel, opts: ExportSheetOptions = {}): ExportSheet {
        const {exportOptions} = gridModel,
            type = withDefault<ExportOptions['type']>(opts.type, exportOptions.type, 'excelTable'),
            columns = withDefault(opts.columns, exportOptions.columns, 'VISIBLE');

        throwIf(
            type === 'csv',
            `A workbook sheet must be of type 'excel' or 'excelTable'. This grid exports CSV by default - pass a type to getExportSheet().`
        );

        const sheet = this.buildSheet(gridModel, type, columns);
        if (!sheet || isEmpty(sheet.meta)) return null;
        return {
            name: opts.name ?? null,
            type: type as ExcelExportType,
            report: opts.report ?? null,
            ...sheet
        };
    }

    /**
     * Export several grids to one Excel workbook, one sheet per grid, in the order given.
     *
     * Each sheet matches what its grid's own Excel export produces. Pass sheets built with
     * {@link getExportSheet}, or specs that name a GridModel. Null entries and grids with nothing to
     * export are skipped. If no sheet has data, no file is produced.
     *
     * Requires at least the hoist-core version in {@link WORKBOOK_MIN_HOIST_CORE_VERSION}.
     */
    async exportWorkbookAsync(
        sheets: Array<ExportSheet | ExportSheetSpec>,
        opts: ExportWorkbookOptions = {}
    ) {
        return this.runner()
            .span('gridExportWorkbook')
            .run(ctx => this.doExportWorkbookAsync(sheets, opts, ctx));
    }

    private async doExportAsync(
        gridModel: GridModel,
        {
            filename = 'export',
            type = 'excelTable',
            columns = 'VISIBLE',
            track = false,
            timeout = 30 * SECONDS
        }: ExportOptions,
        ctx: CallContext
    ) {
        if (isFunction(filename)) filename = filename(gridModel);

        const sheet = this.buildSheet(gridModel, type, columns);
        if (!sheet) {
            XH.warningToast('No data found to export.');
            return;
        }

        // A single grid keeps the original payload, which every hoist-core version accepts.
        const {meta, rows} = sheet;
        await this.postExportAsync(
            {
                params: {filename, type, meta, rows},
                filename,
                fileExt: this.getFileExtension(type),
                sheets: [sheet],
                trackData: {rows: rows.length, columns: meta.length},
                track,
                timeout
            },
            ctx
        );
    }

    private async doExportWorkbookAsync(
        sheets: Array<ExportSheet | ExportSheetSpec>,
        {filename = 'export', track = false, timeout = 30 * SECONDS}: ExportWorkbookOptions,
        ctx: CallContext
    ) {
        const hcVersion = XH.environmentService.get('hoistCoreVersion');
        throwIf(
            !checkMinVersion(hcVersion, WORKBOOK_MIN_HOIST_CORE_VERSION),
            `Exporting a workbook requires hoist-core >= ${WORKBOOK_MIN_HOIST_CORE_VERSION}. Version ${hcVersion} detected.`
        );

        const exportSheets = compact(sheets).flatMap(it =>
            'gridModel' in it ? compact([this.getExportSheet(it.gridModel, it)]) : [it]
        );
        exportSheets.forEach(({type}) =>
            throwIf(
                type !== 'excel' && type !== 'excelTable',
                `A workbook sheet must be of type 'excel' or 'excelTable', not '${type}'.`
            )
        );

        if (isEmpty(exportSheets)) {
            XH.warningToast('No data found to export.');
            return;
        }

        await this.postExportAsync(
            {
                params: {filename, sheets: exportSheets},
                filename,
                fileExt: '.xlsx',
                sheets: exportSheets,
                trackData: {
                    sheets: exportSheets.length,
                    rows: sumBy(exportSheets, it => it.rows.length)
                },
                track,
                timeout
            },
            ctx
        );
    }

    // Post a payload to `xh/export` and download the file, with progress toasts and tracking.
    private async postExportAsync(
        {
            params,
            filename,
            fileExt,
            sheets,
            trackData,
            track,
            timeout
        }: {
            params: PlainObject;
            filename: string;
            fileExt: string;
            sheets: Array<{meta: unknown[]; rows: unknown[]}>;
            trackData: PlainObject;
            track: ExportOptions['track'];
            timeout: number;
        },
        ctx: CallContext
    ) {
        // Show separate 'started' toasts for larger (i.e. slower) exports. The server decides
        // whether to stream each sheet, and drop its formatting, from that sheet's own cell count.
        const config = XH.configService.get('xhExportConfig', {}),
            sheetCellCounts = sheets.map(({meta, rows}) => meta.length * rows.length);

        let startToast = null;
        if (some(sheetCellCounts, it => it > withDefault(config.streamingCellThreshold, 100000))) {
            startToast = XH.toast({
                message:
                    'Your export is being prepared. Due to its size, formatting will be removed.',
                icon: Icon.download(),
                intent: 'warning',
                timeout: null
            });
        } else if (sum(sheetCellCounts) > withDefault(config.toastCellThreshold, 3000)) {
            startToast = XH.toast({
                message: 'Your export is being prepared and will download when complete...',
                icon: Icon.download(),
                timeout: null
            });
        }

        // Toast will be dismissed when export completes, but commit to showing for at least 2s to
        // avoid an annoying flash if download is ready immediately.
        const dismissStartToast = startToast
            ? this.minWait(2 * SECONDS, () => startToast.dismiss())
            : () => null;

        // POST the data as a file (using multipart/form-data) to work around size limits when using application/x-www-form-urlencoded.
        // This allows the data to be split into multiple parts and streamed, allowing for larger excel exports.
        // The content of the "file" is a JSON encoded string, which will be streamed and decoded on the server.
        // Note: It may be necessary to set maxFileSize and maxRequestSize in application.groovy to facilitate very large exports.
        const formData = new FormData();
        formData.append('params', JSON.stringify(params));

        try {
            const response = await XH.fetch(
                {
                    url: 'xh/export',
                    method: 'POST',
                    body: formData,
                    // Note: We must explicitly unset Content-Type headers to allow the browser to set its own multipart/form-data boundary.
                    // See https://stanko.github.io/uploading-files-using-fetch-multipart-form-data/ for further explanation.
                    headers: {
                        'Content-Type': null
                    },
                    timeout
                },
                ctx
            );

            const blob = response.status === 204 ? null : await response.blob();

            if (blob) downloadBlob(blob, `${filename}${fileExt}`);
            await dismissStartToast();
            XH.successToast('Export complete.');

            if (track) {
                const trackOpts = track !== true ? track : null;
                XH.track({
                    category: 'Export',
                    message: `Downloaded ${filename}${fileExt}`,
                    data: trackData,
                    logData: true,
                    ...trackOpts
                });
            }
        } catch (e) {
            XH.exceptionHandler.handleException(e, {showAlert: false});
            await dismissStartToast();
            this.showFailToast(e);
        }
    }

    // Build the column metadata and rows for one grid, or null if it has nothing to export.
    private buildSheet(
        gridModel: GridModel,
        type: ExportOptions['type'],
        columns: ExportOptions['columns']
    ): {meta: ExportColumnMeta[]; rows: ExportRow[]} {
        const exportColumns = this.getExportableColumns(gridModel, columns),
            {summaryRecords, rootRecords} = gridModel.store;

        if (isEmpty(rootRecords)) return null;

        // If the grid includes summary rows, add them to the export payload as root-level nodes.
        const rows = [
            this.getHeaderRow(exportColumns, type, gridModel),
            ...(gridModel.showSummary && !isEmpty(summaryRecords)
                ? summaryRecords.map(summaryRecord =>
                      this.getRecordRow(gridModel, summaryRecord, exportColumns, type, 0)
                  )
                : []),

            ...this.getRecordRows(gridModel, exportColumns, type)
        ];

        return {meta: this.getColumnMetadata(exportColumns), rows};
    }

    /**
     * Get the exportable value for a given cell.
     * Used internally by this service + public to support Grid's "copy cell" context menu action.
     */
    getExportableValueForCell({
        gridModel,
        record,
        column,
        node,
        forExcel = false
    }: {
        gridModel: GridModel;
        record: StoreRecord;
        column: Column;
        node?: any;
        forExcel?: boolean;
    }): any {
        const {field, exportValue, getValueFn, defaultGetValueFn} = column,
            aggData = node && gridModel.treeMode && !isEmpty(record.children) ? node.aggData : null,
            hasCustomGetValueFn = getValueFn !== defaultGetValueFn;

        // 0) Main processing
        let value = getValueFn({
            record,
            field,
            column,
            gridModel,
            store: record.store
        });
        // Modify value using exportValue
        if (isString(exportValue) && record.data[exportValue] !== null) {
            // If exportValue points to a different field
            value = record.data[exportValue];
        } else if (isFunction(exportValue)) {
            // If export value is a function that transforms the value
            value = exportValue(value, {record, column, gridModel});
        } else if (aggData && !isNil(aggData[field])) {
            // If we found aggregate data calculated by agGrid
            value = aggData[field];
        }

        if (isNil(value)) return null;

        // 1) Support per-cell excelFormat and data types
        let {excelFormat} = column;
        let cellHasExcelFormat = false;
        if (isFunction(excelFormat)) {
            cellHasExcelFormat = true;
            excelFormat = excelFormat(value, {record, column, gridModel}) ?? ExcelFormat.DEFAULT;
        }

        const exportFieldType = this.getExportFieldType(column);

        let cellSpecificType = null;
        if (exportFieldType === 'auto' || isFunction(exportValue) || hasCustomGetValueFn) {
            cellSpecificType = this.getCellSpecificType(value, exportFieldType);
        }

        // 2) Dates: Provide the date data string expected by the server endpoint
        // Also functions as a consistent human-friendly date format for CSV and clipboard
        if (exportFieldType === 'date' || cellSpecificType === 'date') {
            value = fmtDate(value, 'YYYY-MM-DD HH:mm:ss');
        }

        value = value.toString();

        // Send format and/or type with the cell in an object only if it varies within the column
        if (!forExcel || (!cellSpecificType && !cellHasExcelFormat)) return value;

        const ret: any = {value};
        if (cellHasExcelFormat) ret.format = excelFormat;
        if (cellSpecificType) ret.type = cellSpecificType;
        return ret;
    }
    //-----------------------
    // Implementation
    //-----------------------
    private showFailToast(e) {
        const failToast = XH.dangerToast({
            message: span(
                'Export failed ',
                a({
                    children: '(show details...)',
                    onClick: () => {
                        failToast?.dismiss();
                        XH.exceptionHandler.showExceptionDetails(e);
                    }
                })
            ),
            timeout: null
        });
    }

    private getExportableColumns(gridModel, columns) {
        if (isFunction(columns)) {
            return compact(columns(gridModel).map(it => gridModel.getColumn(it)));
        }

        const toExport = castArray(columns),
            includeAll = toExport.includes('ALL'),
            includeViz = toExport.includes('VISIBLE');

        return sortBy(gridModel.getLeafColumns(), ({colId}) => {
            const index = findIndex(gridModel.columnState, {colId});
            return index !== -1 ? index : toExport.indexOf(colId);
        }).filter(col => {
            const {colId, excludeFromExport} = col;
            return (
                toExport.includes(colId) ||
                (!excludeFromExport &&
                    (includeAll || (includeViz && gridModel.isColumnVisible(colId))))
            );
        });
    }

    // Extract fieldtype from store for the column's export field (which may differ via exportValue)
    // Default to 'AUTO' (for non-store fields like 'id')
    private getExportFieldType(column) {
        const {field, exportValue, gridModel} = column,
            typeField = isString(exportValue) ? exportValue : field;

        return gridModel.store.getField(typeField)?.type ?? 'auto';
    }

    private getColumnMetadata(columns) {
        return columns.map(column => {
            let {field, excelWidth, excelFormat} = column,
                type = this.getExportFieldType(column);

            // Set default excelFormat for dates and localDates on the client
            if (isNil(excelFormat) || excelFormat === ExcelFormat.DEFAULT) {
                switch (type) {
                    case 'localDate':
                        excelFormat = ExcelFormat.DATE_FMT;
                        break;
                    case 'date':
                        excelFormat = ExcelFormat.DATETIME_FMT;
                        break;
                    default:
                        excelFormat = ExcelFormat.DEFAULT;
                }
            }

            // If using the function form to support per-cell formats, replace with
            // ExcelFormat.DEFAULT as a placeholder at the column level. The cell-level data for
            // this column will be shipped with the calculated formats.
            if (isFunction(excelFormat)) excelFormat = ExcelFormat.DEFAULT;

            return {field, type, format: excelFormat, width: excelWidth};
        });
    }

    private getHeaderRow(columns, type, gridModel) {
        const headers = columns.map(it => {
            let ret = isFunction(it.exportName)
                ? it.exportName({column: it, gridModel})
                : it.exportName;

            if (!isString(ret)) {
                this.logWarn(
                    `Tried to export column '${it.colId}' with an invalid "exportName", probably caused by setting "headerName" to a React element. Please specify an appropriate "exportName". Defaulting to '${it.colId}'`
                );
                ret = it.colId;
            }
            return ret;
        });

        // Excel does not like duplicate (case-insensitive) header names in tables and will prompt
        // the user to "repair" the file when opened if present.
        const headerCounts = countBy(headers.map(it => it.toLowerCase())),
            dupeHeaders = keys(pickBy(headerCounts, it => it > 1));
        if (type === 'excelTable' && !isEmpty(dupeHeaders)) {
            this.logWarn(
                'Excel tables require unique headers on each column. Consider using the "exportName" property to ensure unique headers. Duplicate headers: ',
                dupeHeaders
            );
        }
        return {data: headers, depth: 0};
    }

    // Rows in rendered order - roots at depth 1, below the depth 0 header row.
    private getRecordRows(gridModel, columns, type) {
        return gridModel
            .getSortedRecords()
            .map(record => this.getRecordRow(gridModel, record, columns, type, record.depth + 1));
    }

    private getRecordRow(gridModel, record, columns, type, depth) {
        const node = gridModel.agApi?.getRowNode(record.agId),
            forExcel = type !== 'csv',
            data = columns.map(column => {
                return this.getExportableValueForCell({gridModel, record, column, node, forExcel});
            });
        return {data, depth};
    }

    private getFileExtension(type) {
        switch (type) {
            case 'excelTable':
            case 'excel':
                return '.xlsx';
            case 'csv':
                return '.csv';
        }
    }

    // Return an async function that will block until a minimum time has passed.
    private minWait(time, fn) {
        const minDelay = wait(time);
        return async () => {
            await minDelay;
            fn();
        };
    }

    // Return a value's data type if different from the type specified
    private getCellSpecificType(v, colType) {
        const ifTypeNot = (allowedTypes, retType) =>
            allowedTypes.includes(colType) ? null : retType;

        if (isBoolean(v)) return ifTypeNot(['bool'], 'bool');
        if (isNumber(v)) return ifTypeNot(['number', 'int'], 'number');
        if (isLocalDate(v)) return ifTypeNot(['localDate'], 'localDate');
        if (isDate(v)) return ifTypeNot(['date'], 'date');
        if (isString(v)) return ifTypeNot(['pwd', 'string', 'auto'], 'auto');

        return null;
    }
}

export interface ExportOptions {
    /**
     * Name for export file, or closure to generate.
     * Do not include the file extension - that will be appended based on the specified type.
     */
    filename?: string | ((g: GridModel) => string);

    /** Type of export. */
    type?: 'excel' | 'excelTable' | 'csv';

    /**
     *  Columns to include in export. Supports tokens 'VISIBLE' (default - all currently visible cols),
     *  'ALL', or specific column IDs to include (can be used in conjunction with VISIBLE to export
     *  all visible and enumerated columns). Also supports a function returning column IDs to include.
     */
    columns?: 'VISIBLE' | 'ALL' | string[] | ((g: GridModel) => string[]);

    /** True to enable activity tracking of exports (default false). */
    track?: boolean | Partial<TrackOptions>;

    /** Timeout (in ms) for export request - defaults to 30 seconds. */
    timeout?: number;
}

/** Excel export types, which a workbook sheet can use. */
export type ExcelExportType = 'excel' | 'excelTable';

/**
 * One sheet of an Excel workbook, as built by {@link GridExportService.getExportSheet} and
 * rendered by hoist-core's `xh/export` endpoint. This is a contract with the server: hoist-core
 * documents the same shape on `GridExportImplService.renderWorkbook()`.
 */
export interface ExportSheet {
    /**
     * Sheet name. The server makes it safe for Excel and unique within the workbook, and names a
     * blank sheet `Sheet N`.
     */
    name?: string;

    /** Export type for this sheet. */
    type: ExcelExportType;

    /**
     * Report this sheet belongs to. Sheets of one report share a tab colour. In a workbook with
     * more than one report, the server also names each of its sheets `Report - Name`, shortening a
     * long report to fit Excel's 31 character limit.
     */
    report?: string;

    /** One entry per exported column, in column order. */
    meta: ExportColumnMeta[];

    /**
     * The header row at depth 0, then any summary rows at depth 0, then every record that passes
     * the store's filter, in sorted order, at `record.depth + 1`.
     */
    rows: ExportRow[];
}

/** Column metadata for one column of an {@link ExportSheet}. */
export interface ExportColumnMeta {
    field: string;

    /** Type of the column's export field. */
    type: FieldType;

    /** Excel number format - see {@link ExcelFormat}. */
    format: string;

    /** Column width in Excel units. The server sizes the column to fit when not set. */
    width: number;
}

/** One row of an {@link ExportSheet}. */
export interface ExportRow {
    /** One value per column, in the order of the sheet's `meta`. */
    data: ExportCellValue[];

    /** Outline depth. The header and summary rows are 0, root records are 1. */
    depth: number;
}

/**
 * The exported value of one cell, as a string, with dates as `YYYY-MM-DD HH:mm:ss`. A cell whose
 * format or type differs from its column's is sent as an {@link ExportCell}.
 */
export type ExportCellValue = string | ExportCell;

/** A cell value with its own format or type. */
export interface ExportCell {
    value: string;
    format?: string;
    type?: FieldType;
}

/** Options for {@link GridExportService.getExportSheet}. */
export interface ExportSheetOptions {
    /** Sheet name. */
    name?: string;

    /** Report the sheet belongs to - see {@link ExportSheet.report}. */
    report?: string;

    /**
     * Export type. Defaults to the grid's `exportOptions.type`, then 'excelTable'. The grid's
     * "Export to Excel" context menu item always uses 'excelTable', whatever its `exportOptions`.
     */
    type?: ExcelExportType;

    /** Columns to include. Defaults to the grid's `exportOptions.columns`, then 'VISIBLE'. */
    columns?: ExportOptions['columns'];
}

/** A grid to export as one sheet of a workbook, with its sheet options. */
export interface ExportSheetSpec extends ExportSheetOptions {
    gridModel: GridModel;
}

/** Options for {@link GridExportService.exportWorkbookAsync}. */
export interface ExportWorkbookOptions {
    /** Name for the workbook file, without the extension. Defaults to 'export'. */
    filename?: string;

    /** True to enable activity tracking of exports (default false). */
    track?: boolean | Partial<TrackOptions>;

    /** Timeout (in ms) for export request - defaults to 30 seconds. */
    timeout?: number;
}
