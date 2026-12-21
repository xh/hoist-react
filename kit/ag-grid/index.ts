/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

import {checkVersion, logError} from '@xh/hoist/utils/js';
import type {Component} from 'react';

/**
 * The exports below are ag-Grid components provided at runtime by applications.
 *
 * This allows applications to provide Hoist with their duly imported and licensed
 * versions of ag-Grid.  In particular, note that many (but not all) users of Hoist
 * will be expected to have the enterprise version of ag-Grid.
 */
export let AgGridReact = null;
export let agGridVersion = null;

/**
 * However Hoist does import the following community-only TYPES to help validate its internal
 * implementations, plus a few unlicensed community VALUES: the React hooks below, and `themeBalham`.
 * All ag-Grid imports route through this module.
 */
export type {
    GridOptions,
    GridApi,
    Theme,
    ThemeDefaultParams,
    SortDirection,
    ColDef,
    ColGroupDef,
    GetContextMenuItemsParams,
    GetMainMenuItemsParams,
    GridReadyEvent,
    IHeaderGroupParams,
    IHeaderParams,
    ProcessCellForExportParams,
    CellClassParams,
    CellStyle,
    HeaderClassParams,
    HeaderValueGetterParams,
    ICellRendererParams,
    ITooltipParams,
    IRowNode,
    RowClassParams,
    RowStyle,
    ValueFormatterParams,
    ValueGetterParams,
    ValueSetterParams,
    MenuItemDef,
    DefaultMenuItem,
    CellPosition,
    CellRange,
    CellSelectionChangedEvent,
    RowPosition,
    NavigateToNextCellParams,
    PostProcessPopupParams,
    ColumnEvent,
    ColumnState as AgColumnState,
    Column as AgColumn,
    ColumnGroup as AgColumnGroup,
    AgProvidedColumnGroup,
    RowDoubleClickedEvent,
    RowClickedEvent,
    RowHeightParams,
    RowDropZoneEvents,
    CellClickedEvent,
    CellContextMenuEvent,
    CellDoubleClickedEvent,
    CellEditingStartedEvent,
    CellEditingStoppedEvent,
    RowDragEndEvent,
    RowDragEnterEvent,
    RowDragLeaveEvent,
    RowDragMoveEvent,
    RowDragCancelEvent,
    IsRowValidDropPositionParams,
    IsRowValidDropPositionResult,
    RowDropTargetPosition,
    RowDropZoneParams
} from 'ag-grid-community';

export type {
    CustomCellEditorProps,
    CustomCellRendererProps,
    CustomMenuItemProps
} from 'ag-grid-react';
export {useGridCellEditor, useGridMenuItem} from 'ag-grid-react';
export {themeBalham} from 'ag-grid-community';

const MIN_VERSION = '37.0.0';
const MAX_VERSION = '37.*.*';

/**
 * Expose application versions of ag-Grid to Hoist.
 * Typically called in the Bootstrap.js. of the application.
 */
export function installAgGrid(ComponentReactWrapper: Component, version: string) {
    if (!checkVersion(version, MIN_VERSION, MAX_VERSION)) {
        logError(
            `This version of Hoist requires an ag-Grid version between ${MIN_VERSION} and ` +
                `${MAX_VERSION}. Version ${version} detected. ag-Grid will be unavailable.`
        );
        return;
    }

    AgGridReact = ComponentReactWrapper;
    agGridVersion = version;
}
