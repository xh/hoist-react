/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {GridApi, AgColumnState, CellSelectionChangedEvent} from '@xh/hoist/kit/ag-grid';

import {agGrid} from '@xh/hoist/cmp/ag-grid';
import type {ColumnGroupState, ColumnState} from '@xh/hoist/cmp/grid';
import {getTreeStyleClasses} from '@xh/hoist/cmp/grid';
import {getAgGridMenuItems, setMenuTestId} from '@xh/hoist/cmp/grid/impl/MenuSupport';
import {div, fragment, frame, hframe} from '@xh/hoist/cmp/layout';
import type {
    HoistProps,
    LayoutProps,
    PlainObject,
    ReactionSpec,
    TestSupportProps
} from '@xh/hoist/core';
import {hoistCmp, HoistModel, lookup, managed, useLocalModel, uses, XH} from '@xh/hoist/core';
import type {Filter} from '@xh/hoist/data';
import type {RecordSet, RecordSetDelta} from '@xh/hoist/data/impl/RecordSet';
import {GridTransactionManager} from '@xh/hoist/cmp/grid/impl/GridTransactionManager';
import {DeferredWorkScheduler} from '@xh/hoist/cmp/grid/impl/DeferredWorkScheduler';
import {
    colChooser as desktopColChooser,
    dockedColChooser as desktopDockedColChooser,
    gridFilterDialog,
    ModalSupportModel,
    DashContainerViewModel
} from '@xh/hoist/dynamics/desktop';
import {colChooser as mobileColChooser} from '@xh/hoist/dynamics/mobile';
import type {DockedColChooserModel} from '@xh/hoist/desktop/cmp/grid/impl/colchooser/DockedColChooserModel';
import {Icon} from '@xh/hoist/icon';

import type {
    ColDef,
    ColGroupDef,
    GetContextMenuItemsParams,
    GetMainMenuItemsParams,
    GridOptions,
    GridReadyEvent,
    ProcessCellForExportParams,
    RowClickedEvent
} from '@xh/hoist/kit/ag-grid';
import {computed, observer, runInAction, untracked} from '@xh/hoist/mobx';
import {wait} from '@xh/hoist/promise';
import {shallowEqualArrays} from '@xh/hoist/utils/impl';
import {consumeEvent, isDisplayed, warnIf} from '@xh/hoist/utils/js';
import {useComposedRefs, createObservableRef, getLayoutProps} from '@xh/hoist/utils/react';
import classNames from 'classnames';
import {
    compact,
    debounce,
    get,
    isBoolean,
    isEmpty,
    isEqual,
    isNil,
    isPlainObject,
    merge
} from 'lodash';
import type {MouseEvent, PointerEvent} from 'react';
import type {PartialDeep} from 'type-fest';
import './Grid.scss';
import {GridModel} from './GridModel';
import {columnGroupHeader} from './impl/ColumnGroupHeader';
import {columnHeader} from './impl/ColumnHeader';
import {RowHeightSupport} from './impl/RowHeightSupport';
import {RowKeyNavSupport} from './impl/RowKeyNavSupport';
import {agIcon} from './impl/Utils';

/**
 * Deep-partial ag-Grid options. DOM-typed options are excluded from the recursion - TS 6+ cannot
 * assign a real `HTMLElement` to its deep-partial form.
 */
type DomGridOptions = 'popupParent' | 'advancedFilterParent' | 'themeStyleContainer';
type GridAgOptions = PartialDeep<Omit<GridOptions, DomGridOptions>> &
    Pick<GridOptions, DomGridOptions>;

export interface GridProps<M extends GridModel = GridModel>
    extends HoistProps<M>, LayoutProps, TestSupportProps {
    /**
     * Options for ag-Grid's API.
     *
     * This constitutes an 'escape hatch' for applications that need to get to the underlying
     * ag-Grid API. It should be used with care. Settings made here might be overwritten and/or
     * interfere with the implementation of this component and its use of the ag-Grid API.
     *
     * Note that changes to these options after the component's initial render will be ignored.
     */
    agOptions?: GridAgOptions;

    /**
     * Callback when the grid has initialized. The component will call this with the ag-Grid
     * event after running its internal handler to associate the ag-Grid APIs with its model.
     */
    onGridReady?: (e: GridReadyEvent) => void;
}

/**
 * The primary rich data grid component within the Hoist toolkit.
 * It is a highly managed wrapper around ag-Grid and is the main display component for GridModel.
 *
 * Applications should typically configure and interact with Grids via a GridModel, which provides
 * support for specifying the Grid's data Store, Column definitions, sorting and grouping state,
 * selection API, and more.
 *
 * For advanced ag-Grid use-cases that are not well supported by this component, note that the
 * {@link AgGrid} Hoist component provides much thinner and less opinionated wrapper around ag-Grid
 * while still retaining consistent styling and some additional conveniences. However a number of
 * core Hoist integrations and features will *not* be available with that thinner wrapper.
 *
 * @see {@link https://www.ag-grid.com/javascript-grid-reference-overview/|ag-Grid Docs}
 * @see GridModel
 */
export const [Grid, grid] = hoistCmp.withFactory<GridProps>({
    displayName: 'Grid',
    model: uses(GridModel),
    className: 'xh-grid',

    render({model, className, testId, ...props}, ref) {
        const {store, treeMode, treeStyle, highlightRowOnClick, colChooserModel, filterModel} =
                model,
            impl = useLocalModel(GridLocalModel),
            platformColChooser = XH.isMobileApp ? mobileColChooser : desktopColChooser,
            maxDepth = impl.isHierarchical ? store.maxDepth : null;

        className = classNames(
            className,
            impl.isHierarchical
                ? `xh-grid--hierarchical xh-grid--max-depth-${maxDepth}`
                : 'xh-grid--flat',
            treeMode ? getTreeStyleClasses(treeStyle) : null,
            highlightRowOnClick ? 'xh-grid--highlight-row-on-click' : null,
            model.cellSelectionModel?.isEnabled ? 'xh-grid--cell-selection' : null,
            model.cellSelectionModel?.isCellMode ? 'xh-grid--cell-mode' : null
        );

        const gridContainer = frame({
            className,
            children: [
                agGrid({
                    model: model.agGridModel,
                    ...getLayoutProps(props),
                    ...impl.agOptions,
                    ...impl.rowHeightSupport.agGridProps
                })
            ],
            testId,
            onKeyDown: impl.onKeyDown,
            onKeyDownCapture: impl.onKeyDownCapture,
            onMouseDown: impl.onViewMouseDown,
            onPointerDown: impl.onViewPointerDown,
            ref: useComposedRefs(impl.viewRef, model.viewRef, ref)
        });

        const filterDialog = filterModel ? gridFilterDialog({model: filterModel}) : null;

        if (colChooserModel?.mode === 'docked') {
            // 1) docked chooser - laid out beside the grid rather than shown above it. Safe to use
            // the desktop component unconditionally, as GridModel never creates it on mobile.
            const chooser = desktopDockedColChooser({model: colChooserModel}),
                {side} = colChooserModel as DockedColChooserModel;

            return fragment(
                side === 'left' ? hframe(chooser, gridContainer) : hframe(gridContainer, chooser),
                filterDialog
            );
        } else if (colChooserModel) {
            // 2) modal chooser
            return fragment(
                gridContainer,
                platformColChooser({model: colChooserModel}),
                filterDialog
            );
        } else {
            // 3) no chooser
            return fragment(gridContainer, filterDialog);
        }
    }
});

(Grid as any).ZONEGRID_ROW_HEIGHT = 42;

//------------------------
// Implementation
//------------------------
export class GridLocalModel extends HoistModel {
    override xhImpl = true;

    // Structural "empty" grid space.
    private static EMPTY_SPACE_SELECTOR =
        '.ag-grid-viewport, .ag-grid-scrollable-area, .ag-grid-scrolling-container, .ag-row';

    @lookup(GridModel)
    model: GridModel;
    agOptions: GridOptions;
    viewRef = createObservableRef<HTMLElement>();
    private rowKeyNavSupport: RowKeyNavSupport;
    @managed private transactionMgr: GridTransactionManager;
    @managed rowHeightSupport: RowHeightSupport;

    // State for the managed-autosize trigger - see `noteManagedAutosizeTrigger()`.
    private autosizedAsOfFilter: Filter = null;

    @managed
    private autosizeScheduler = new DeferredWorkScheduler({
        runFn: () => this.autosizeManagedAsync(),
        maxDeferral: GridModel.MAX_DEFERRED_AUTOSIZE,
        factorFn: () => this.model.experimental.deferredAutosizeFactor ?? 10
    });

    /** @returns true if any root-level records have children */
    @computed
    get isHierarchical(): boolean {
        const {model} = this;
        return model.treeMode && model.store.allRootCount !== model.store.allCount;
    }

    @computed
    get emptyText() {
        const {store, hideEmptyTextBeforeLoad, emptyText} = this.model;
        if (hideEmptyTextBeforeLoad && !store.lastLoaded) return null;
        return emptyText;
    }

    constructor() {
        super();
        GridLocalModel.addFocusFixListener();
    }

    // The grid that cell selection ran in is gone - don't rely on `cellSelectionReaction` to see
    // `agApi` cleared, as it is disposed with this model. Turn it off after this model's reactions
    // are disposed, so they don't run against the destroyed grid.
    override destroy() {
        const cellSelectionModel = this.model?.cellSelectionModel;
        super.destroy();
        cellSelectionModel?.setEnabled(false);
    }

    override onLinked() {
        // This mount's ag instance starts empty, regardless of what a prior mount applied.
        runInAction(() => (this.model._syncedRs = null));

        this.rowKeyNavSupport = XH.isDesktop ? new RowKeyNavSupport(this.model) : null;
        this.addReaction(
            this.selectionReaction(),
            this.sortReaction(),
            this.columnsReaction(),
            this.columnStateReaction(),
            this.columnGroupStateReaction(),
            this.dataReaction(),
            this.groupReaction(),
            this.expandLevelReaction(),
            this.groupRowCountsReaction(),
            this.sizingModeReaction(),
            this.validationDisplayReaction(),
            this.modalReaction(),
            this.dashContainerReaction(),
            this.cellSelectionReaction(),
            this.cellModeReaction()
        );

        this.agOptions = merge(this.createDefaultAgOptions(), this.componentProps.agOptions || {});
        warnIf(
            this.componentProps.agOptions?.groupDefaultExpanded != null,
            'agOptions.groupDefaultExpanded is ignored. Set GridModel.expandLevel instead.'
        );
        this.rowHeightSupport = new RowHeightSupport(this);
        this.transactionMgr = new GridTransactionManager(this.model);
    }

    private createDefaultAgOptions(): GridOptions {
        const {model} = this,
            {clicksToEdit, selModel} = model;

        let ret: GridOptions = {
            animateRows: false,
            suppressColumnVirtualisation: !model.useVirtualColumns,
            getRowId: ({data}) => data.agId,
            defaultColDef: {
                sortable: true,
                resizable: true,
                suppressHeaderMenuButton: true,
                menuTabs: ['filterMenuTab']
            },
            getMainMenuItems: () => [],
            popupParent: document.querySelector('body'),
            suppressAggFuncInHeader: true,
            icons: {
                groupExpanded: agIcon(
                    Icon.groupRowExpanded({asHtml: true, className: 'ag-group-expanded'})
                ),
                groupContracted: agIcon(
                    Icon.groupRowCollapsed({asHtml: true, className: 'ag-group-contracted'})
                ),
                clipboardCopy: agIcon(Icon.copy({asHtml: true}))
            },
            components: {
                agColumnHeader: props => columnHeader({...props, gridModel: model}),
                agColumnGroupHeader: props => columnGroupHeader({...props, gridModel: model})
            },
            // Both open after ~200ms: AG Grid adds 100ms when switching from an open tooltip.
            tooltipShowDelay: 200,
            tooltipSwitchShowDelay: 100,
            // Below the pointer, not above the cell as AG Grid defaults. The horizontal offset keeps
            // the tooltip from catching the pointer as the user scans down a column.
            tooltipAnchor: 'pointer',
            tooltipPosition: 'bottom-start',
            tooltipOffset: {vertical: 18, horizontal: 12},
            getRowClass: model.rowClassFn ? ({data}) => model.rowClassFn(data) : undefined,
            rowClassRules: model.rowClassRules,
            noRowsOverlayComponent: observer(() => div(this.emptyText)),
            onCellContextMenu: model.onCellContextMenu,
            onCellClicked: model.onCellClicked,
            onCellDoubleClicked: model.onCellDoubleClicked,
            onCellMouseDown: this.onCellMouseDown,
            onRowClicked: this.onRowClicked,
            onRowDoubleClicked: this.onRowDoubleClicked,
            onRowGroupOpened: this.onRowGroupOpened,
            onSelectionChanged: this.onSelectionChanged,
            onCellSelectionChanged: this.onCellSelectionChanged,
            onModelUpdated: this.onModelUpdated,
            onDragStopped: this.onDragStopped,
            onColumnResized: this.onColumnResized,
            onColumnRowGroupChanged: this.onColumnRowGroupChanged,
            onColumnPinned: this.onColumnPinned,
            onColumnVisible: this.onColumnVisible,
            onDisplayedColumnsChanged: this.onDisplayedColumnsChanged,
            onColumnGroupOpened: this.onColumnGroupOpened,
            onCellEditingStarted: model.onCellEditingStarted,
            onCellEditingStopped: model.onCellEditingStopped,
            navigateToNextCell: this.navigateToNextCell,
            processCellForClipboard: this.processCellForClipboard,
            initialGroupOrderComparator: model.groupSortFn ? this.groupSortComparator : undefined,
            isGroupOpenByDefault: this.isGroupOpenByDefault,
            groupDisplayType: 'groupRows',
            groupRowRendererParams: {
                innerRenderer: model.groupRowRenderer,
                suppressCount: !model.showGroupRowCounts
            },
            autoGroupColumnDef: {
                suppressSizeToFit: true // Without this the auto group col will get shrunk when we size to fit
            },
            editType: model.fullRowEditing ? 'fullRow' : 'singleCell',
            singleClickEdit: clicksToEdit === 1,
            suppressClickEdit: clicksToEdit !== 1 && clicksToEdit !== 2,
            stopEditingWhenCellsLoseFocus: true,
            suppressLastEmptyLineOnPaste: true,
            suppressClipboardApi: true,
            // Override AG-Grid's default behavior of automatically unpinning columns to make the center viewport visible
            processUnpinnedColumns: () => []
        };

        if (selModel.mode != 'disabled') {
            ret.rowSelection = {
                mode: selModel.mode == 'single' ? 'singleRow' : 'multiRow',
                // Not `true`, which deselects the only selected row on click.
                enableClickSelection: selModel.isEnabled ? 'enableSelection' : false,
                isRowSelectable: () => selModel.isEnabled,
                copySelectedRows: selModel.isEnabled,
                checkboxes: false,
                headerCheckbox: false
            };
        }

        // Platform specific defaults
        if (XH.isMobileApp) {
            ret = {
                ...ret,
                suppressContextMenu: true,
                allowContextMenuWithControlKey: false
            };
        } else {
            ret = {
                ...ret,
                // Ctrl+click is a right-click only on a Mac. Elsewhere it adds to the selection.
                allowContextMenuWithControlKey: XH.isMacOrIOS,
                getContextMenuItems: this.getContextMenuItems as any,
                getMainMenuItems: this.getHeaderContextMenuItems as any,
                postProcessPopup: params => setMenuTestId(params, this.componentProps.testId)
            };
        }

        // Tree grid defaults
        if (model.treeMode) {
            ret = {
                ...ret,
                groupDisplayType: 'custom',
                treeData: true,
                getDataPath: this.getDataPath
            };
        }

        return ret;
    }

    //------------------------
    // Support for defaults
    //------------------------
    getColumnDefs(): Array<ColDef | ColGroupDef> {
        return this.model.columns.map(col => col.getAgSpec());
    }

    getContextMenuItems = (params: GetContextMenuItemsParams) => {
        const {model} = this,
            {contextMenu} = model;
        if (!contextMenu || model.isEditing) return [];

        // Manipulate selection if needed - but not in cell mode, where no record is selected.
        const record = params.node?.data,
            {selModel, cellSelectionModel} = model;
        if (selModel.isEnabled && !cellSelectionModel?.isCellMode) {
            // Adjust selection to target record -- and sync to grid immediately.
            if (record && !selModel.selectedRecords.includes(record)) {
                selModel.select(record);
            }
            if (!record) selModel.clear();
        }

        return getAgGridMenuItems(params, model, contextMenu) ?? [];
    };

    // ag-Grid shows its column menu on header right-click, with these as its items.
    getHeaderContextMenuItems = (params: GetMainMenuItemsParams) => {
        const {model} = this,
            {headerContextMenu} = model;
        if (!headerContextMenu || model.isEditing) return [];
        return getAgGridMenuItems(params, model, headerContextMenu) ?? [];
    };

    //------------------------
    // Reactions to model
    //------------------------
    dataReaction() {
        const {model} = this,
            {store} = model;
        return {
            track: () => [model.isReady, store._filtered, model.showSummary, store.summaryRecords],
            run: () => {
                if (!this.isDestroyed && model.isReady) this.syncData();
            },
            // Sync in a fresh macrotask - lets pending UI paint first and coalesces rapid arrivals.
            debounce: 0
        };
    }

    selectionReaction() {
        const {model} = this;
        return {
            track: () => [model.isReady, model.selModel.selectedIds],
            run: () => {
                if (model.isReady) this.syncSelection();
            }
        };
    }

    sortReaction() {
        const {model} = this;
        return {
            track: () => [model.agApi, model.sortBy],
            run: ([agApi, sortBy]) => {
                if (agApi && !model.externalSort) {
                    model.agGridModel.applySortBy(sortBy);
                }
            }
        };
    }

    groupReaction() {
        const {model} = this;
        return {
            track: () => [model.agApi, model.groupBy],
            run: ([agApi, groupBy]) => {
                if (!agApi) return;

                // Sync first - new group rows read it once, and a view switch may change level too.
                this.syncGroupOpenByDefault();
                agApi.setRowGroupColumns(groupBy);

                // Re-assert configured visibility - AG Grid re-shows a column when ungrouped (#4473).
                const state = model.columnState
                    .filter(({colId}) => !model.isColumnHiddenByGrouping(colId))
                    .map(({colId, hidden}) => ({colId, hide: hidden}));
                agApi.applyColumnState({state});
            }
        };
    }

    columnsReaction() {
        const {model} = this;
        return {
            track: () => [model.agApi, model.columns],
            run: ([api]) => {
                if (!api) return;

                this.doWithPreservedState({expansion: false, filters: true}, () => {
                    api.updateGridOptions({columnDefs: this.getColumnDefs()});
                });
            }
        };
    }

    columnGroupStateReaction(): ReactionSpec<[GridApi, ColumnGroupState[]]> {
        const {model} = this;
        return {
            track: () => [model.agApi, model.columnGroupState],
            run: ([api, groupState]) => {
                if (!api || isEmpty(groupState)) return;

                // Pass the full set: ag-Grid skips any groupId it cannot resolve, and skips groups
                // already in the requested state, so this neither throws nor re-enters.
                api.setColumnGroupState(
                    groupState.map(({groupId, expanded}) => ({groupId, open: expanded}))
                );
            }
        };
    }

    columnStateReaction(): ReactionSpec<[GridApi, ColumnState[]]> {
        const {model} = this;
        return {
            track: () => [model.agApi, model.columnState],
            run: ([api, colState]) => {
                if (!api) return;

                const agColState = api.getColumnState(),
                    agColStateMap = new Map(agColState.map(c => [c.colId, c]));

                // Insert the auto group col state if it exists, since we won't have it in our
                // column state list. Work on a local copy - the tracked `colState` is the model's
                // own observable array and must never be mutated in place.
                const autoColState = agColStateMap.get('ag-Grid-AutoColumn');
                if (autoColState) {
                    const {colId, width, hide, pinned} = autoColState;
                    colState = [...colState];
                    colState.splice(agColState.indexOf(autoColState), 0, {
                        colId,
                        width,
                        hidden: hide,
                        pinned: isBoolean(pinned) ? (pinned ? 'left' : null) : pinned
                    });
                }

                // Determine if column order has changed
                const applyOrder = !isEqual(
                    colState.map(c => c.colId),
                    agColState.map(c => c.colId)
                );

                // Build a list of column state changes
                colState = compact(
                    colState.map(({colId, width, hidden, pinned}) => {
                        const agCol: AgColumnState = agColStateMap.get(colId) || {colId},
                            ret: any = {colId};

                        let hasChanges = applyOrder;

                        if (agCol.width !== width) {
                            ret.width = width;
                            hasChanges = true;
                        }

                        if (agCol.hide !== hidden && !model.isColumnHiddenByGrouping(colId)) {
                            ret.hide = hidden;
                            hasChanges = true;
                        }

                        if (agCol.pinned !== pinned) {
                            ret.pinned = pinned;
                            hasChanges = true;
                        }

                        return hasChanges ? ret : null;
                    })
                );

                if (isEmpty(colState)) return;

                this.doWithPreservedState({expansion: false}, () => {
                    api.applyColumnState({state: colState, applyOrder});
                });
            }
        };
    }

    groupRowCountsReaction() {
        const {model} = this;
        return {
            track: () => [model.agApi, model.showGroupRowCounts] as const,
            run: ([agApi, show]) => {
                const params = agApi?.getGridOption('groupRowRendererParams');
                if (!params || params.suppressCount === !show) return;
                // ag-Grid redraws its rows when this option changes.
                agApi.setGridOption('groupRowRendererParams', {...params, suppressCount: !show});
            }
        };
    }

    sizingModeReaction() {
        const {model} = this;

        return {
            track: () => model.sizingMode,
            run: () => {
                const {mode} = model.autosizeOptions;
                if (mode === 'managed' || mode === 'onSizingModeChange') {
                    model.autosizeAsync({showMask: true});
                }
            }
        };
    }

    validationDisplayReaction() {
        const {model} = this,
            {store} = model;

        return {
            track: () => [model.isReady, store.validator.errors],
            run: () => {
                const {isReady, agApi} = model;
                if (!isReady) return;

                const refreshCols = model
                    .getLeafColumns()
                    .filter(c => c.editor || c.rendererIsComplex);
                if (!isEmpty(refreshCols)) {
                    const colIds = refreshCols.map(c => c.colId);
                    agApi.refreshCells({columns: colIds, force: true});
                }
            },
            debounce: 0
        };
    }

    modalReaction() {
        // Force Grid to redraw rows when switching between inline and modal views
        const modalSupportModel = ModalSupportModel ? this.lookupModel(ModalSupportModel) : null;
        if (!modalSupportModel) return null;

        return {
            track: () => (modalSupportModel as any).isModal,
            run: () => this.model.agApi.redrawRows(),
            debounce: 0
        };
    }

    // Cell selection needs ag-Grid's enterprise CellSelectionModule, which can only be checked once
    // the grid exists. Turn it on then.
    cellSelectionReaction(): ReactionSpec<GridApi> {
        const {model} = this,
            {cellSelectionModel} = model;
        if (!cellSelectionModel) return null;

        return {
            track: () => model.agApi,
            run: agApi => {
                if (!agApi) return;
                if (!agApi.isModuleRegistered('CellSelectionModule')) {
                    this.logWarn(
                        'GridConfig.cellSelectionModel requires ag-Grid Enterprise with CellSelectionModule registered. Cell selection is off.'
                    );
                    return;
                }

                agApi.setGridOption('cellSelection', {
                    suppressMultiRanges: cellSelectionModel.mode === 'singleRange'
                });
                cellSelectionModel.setEnabled(true);
            },
            fireImmediately: true
        };
    }

    // A click selects rows in row mode only, as `agOptions` set it.
    cellModeReaction(): ReactionSpec<boolean> {
        const {model} = this,
            {cellSelectionModel, selModel} = model;
        if (!cellSelectionModel || !selModel.isEnabled) return null;

        return {
            track: () => cellSelectionModel.isCellMode,
            run: isCellMode => {
                const rowSelection = model.agApi?.getGridOption('rowSelection');
                if (!isPlainObject(rowSelection)) return;
                model.agApi.setGridOption('rowSelection', {
                    ...(rowSelection as Exclude<GridOptions['rowSelection'], string>),
                    enableClickSelection: isCellMode
                        ? false
                        : get(this.agOptions.rowSelection, 'enableClickSelection')
                });
            }
        };
    }

    dashContainerReaction() {
        // Force Grid to redraw rows when parent DashContainer view ref changes
        const dashContainerViewModel = DashContainerViewModel
            ? this.lookupModel(DashContainerViewModel)
            : null;
        if (!dashContainerViewModel) return null;

        return {
            track: () => (dashContainerViewModel as any).viewRef.current,
            run: elem => {
                if (elem) this.model.agApi.redrawRows();
            },
            debounce: 0
        };
    }

    expandLevelReaction() {
        const {model} = this;
        return {
            track: () => [model.agApi, model.expandLevel],
            run: ([agApi]) => {
                if (agApi) this.syncGroupOpenByDefault();
            }
        };
    }

    /** @returns true if the pinned rows changed. */
    updatePinnedSummaryRowData(): boolean {
        const {model} = this,
            {showSummary, agGridModel} = model,
            {summaryRecords} = model.store,
            {agApi} = agGridModel,
            filterSummaryFn = record => !record.isSummary,
            prevTop = agGridModel.getPinnedTopRowData(),
            prevBot = agGridModel.getPinnedBottomRowData(),
            top = prevTop.filter(filterSummaryFn),
            bot = prevBot.filter(filterSummaryFn);

        if (showSummary && !isEmpty(summaryRecords)) {
            showSummary === 'bottom' ? bot.push(...summaryRecords) : top.unshift(...summaryRecords);
        }

        // Pass only the side that changed - AG Grid redraws all rows for each pinned option passed.
        const opts: GridOptions = {};
        if (!shallowEqualArrays(top, prevTop)) opts.pinnedTopRowData = top;
        if (!shallowEqualArrays(bot, prevBot)) opts.pinnedBottomRowData = bot;
        if (isEmpty(opts)) return false;
        agApi.updateGridOptions(opts);
        return true;
    }

    syncData() {
        const {model} = this,
            {agGridModel, store, agApi} = model,
            newRs = store._filtered,
            prevRs = model._syncedRs;

        const start = performance.now(),
            transaction = newRs.diffFrom(prevRs);
        model.diagnostics.noteGenTransaction(transaction, newRs, prevRs, start);

        const applyStart = performance.now();
        if (!this.transactionIsEmpty(transaction)) {
            this.transactionMgr.apply(transaction, prevRs, newRs);
        } else if (!prevRs) {
            // AG Grid needs rowData (even if empty) to exit its initial loading state.
            agApi.updateGridOptions({rowData: []});
        }

        if (model.externalSort) {
            agGridModel.applySortBy(model.sortBy);
        }

        const summaryChanged = this.updatePinnedSummaryRowData();

        if (!isEmpty(transaction.update)) {
            const visibleCols = model.getVisibleLeafColumns();

            // Refresh cells in columns with complex renderers
            const refreshCols = visibleCols.filter(c => c.rendererIsComplex);
            if (!isEmpty(refreshCols)) {
                const rowNodes = transaction.update
                        .map(r => agApi.getRowNode(r.agId))
                        .filter(n => n != null),
                    columns = refreshCols.map(c => c.colId);
                agApi.refreshCells({rowNodes, columns, force: true});
            }
        }

        if (!isEmpty(transaction.add) || !isEmpty(transaction.remove)) {
            wait().then(() => this.syncSelection());
        }

        if (model.autosizeOptions.mode === 'managed') {
            this.noteManagedAutosizeTrigger();
        }

        if (this.transactionCouldChangeStructure(transaction, prevRs)) {
            model.noteAgExpandStateChange();
        }

        // `onModelUpdated` re-read the ranges as the transaction applied. Re-read once more only if
        // the summary rows changed after it, so ranges over them hold the new summary records.
        if (summaryChanged) model.cellSelectionModel?.noteAgRowsChanged();

        model._syncedRs = newRs;
        this.rowHeightSupport.noteRecordsAdded(transaction.add);

        model.diagnostics.noteApplyTransaction(transaction, newRs, applyStart);
    }

    syncSelection() {
        const {agGridModel, selModel, isReady} = this.model;
        const selectedIds = selModel.selectedRecords.map(r => r.agId);
        if (isReady && !isEqual(selectedIds, agGridModel.getSelectedRowNodeIds())) {
            agGridModel.setSelectedRowNodeIds(selectedIds);
        }
    }

    transactionIsEmpty(t: RecordSetDelta): boolean {
        return isEmpty(t.update) && isEmpty(t.add) && isEmpty(t.remove);
    }

    transactionCouldChangeStructure(t: RecordSetDelta, prevRs: RecordSet): boolean {
        const {model} = this;
        if (!isEmpty(model.groupBy) || !prevRs || !isEmpty(t.add) || !isEmpty(t.remove)) {
            return true;
        }
        return (
            model.treeMode &&
            t.update.some(rec => rec.parentId !== prevRs.getById(rec.id)?.parentId)
        );
    }

    //------------------------
    // Event Handlers on AG Grid.
    //------------------------
    getDataPath = record => {
        return record.treePath;
    };

    /**
     * Loads and filter changes autosize immediately - the visible dataset changed. Data updates
     * instead pace off autosize's own cost, so a streaming grid isn't re-measuring every tick.
     */
    private noteManagedAutosizeTrigger() {
        const {store} = this.model,
            {filter} = store,
            // Store stamps lastLoaded and lastUpdated together on load, then bumps lastUpdated
            // alone per update - so equality means the latest change was a load. `setFilter` moves
            // neither, hence the separate filter check.
            isLoad = store.lastUpdated === store.lastLoaded;

        if (!isLoad && filter === this.autosizedAsOfFilter) {
            this.autosizeScheduler.scheduleAsync();
            return;
        }

        this.autosizedAsOfFilter = filter;
        this.autosizeScheduler.clearBackoff();
        this.autosizeScheduler.runNow();
    }

    private async autosizeManagedAsync() {
        const {model} = this,
            columns = model.columnState.filter(it => !it.manuallySized).map(it => it.colId);
        await model.autosizeAsync({columns});
    }

    // Debounced to coalesce the (up to two) events fired by `AgGridModel.setSelectedRowNodeIds()`
    // bulk delta application, plus rapid user-driven selection changes.
    onSelectionChanged = debounce(() => {
        this.model.noteAgSelectionStateChanged();
        this.syncSelection();
    }, 0);

    onCellSelectionChanged = ({started, finished}: CellSelectionChangedEvent) => {
        this.model.cellSelectionModel?.noteAgRangesChanged({started, finished});
    };

    // Rows can move on any model refresh, including a deferred re-sort of live updates.
    onModelUpdated = () => {
        this.model.cellSelectionModel?.noteAgRowsChanged();
    };

    // Catches column re-ordering, resizing AND pinning via user drag-and-drop interaction.
    onDragStopped = ev => {
        this.model.noteAgColumnStateChanged(ev.api.getColumnState());
    };

    // Catches column resizing on call to autoSize API.
    onColumnResized = ev => {
        if (!isDisplayed(this.viewRef.current) || !ev.finished) return;
        if (ev.source === 'uiColumnResized') {
            const colId = ev.columns[0].colId,
                width = ev.api.getColumnState().find(it => it.colId === colId)?.width;
            this.model.noteColumnManuallySized(colId, width);
        } else if (ev.source === 'autosizeColumns') {
            this.model.noteAgColumnStateChanged(ev.api.getColumnState());
        }
    };

    // Catches row group changes triggered from ag-grid ui components
    onColumnRowGroupChanged = ev => {
        if (ev.source !== 'api' && ev.source !== 'uiColumnDragged') {
            this.model.setGroupBy(ev.api.getRowGroupColumns().map(it => it.colId));
        }
    };

    onRowGroupOpened = () => {
        this.model.noteAgExpandStateChange();
    };

    // Catches column pinning changes triggered from ag-grid ui components
    onColumnPinned = ev => {
        if (ev.source !== 'api' && ev.source !== 'uiColumnDragged') {
            this.model.noteAgColumnStateChanged(ev.api.getColumnState());
        }
    };

    // Catches column visibility changes triggered from ag-grid ui components
    onColumnVisible = ev => {
        if (ev.source !== 'api' && ev.source !== 'uiColumnDragged') {
            this.model.noteAgColumnStateChanged(ev.api.getColumnState());
        }
    };

    // Cell class rules such as column group borders can depend on column position - re-evaluate.
    onDisplayedColumnsChanged = ev => ev.api.refreshCells();

    // Fires for our own writes too (no `source` on this event) - model's equality check stops the loop.
    onColumnGroupOpened = ev => {
        this.model.noteAgColumnGroupStateChanged(ev.api.getColumnGroupState());
    };

    // Unset at level 0, where ag-Grid's default `groupDefaultExpanded` of 0 opens nothing. With the
    // option set, ag-Grid's state module, when registered, walks every row after each data update.
    get isGroupOpenByDefault() {
        return this.model.expandLevel !== 0 ? this._isGroupOpenByDefault : undefined;
    }

    // Untracked - ag-Grid can resolve a row's expanded state inside a MobX derivation.
    private _isGroupOpenByDefault = ({level}) => untracked(() => this.model.isLevelExpanded(level));

    private syncGroupOpenByDefault() {
        // Let app escape hatch win.
        if (!this.componentProps.agOptions?.isGroupOpenByDefault) {
            this.model.agApi.setGridOption('isGroupOpenByDefault', this.isGroupOpenByDefault);
        }
    }

    groupSortComparator = ({nodeA, nodeB}) => {
        const gridModel = this.model;
        return gridModel.groupSortFn(nodeA.key, nodeB.key, nodeA.field, {gridModel, nodeA, nodeB});
    };

    doWithPreservedState({filters}: PlainObject, fn) {
        const filterState = filters ? this.readFilterState() : null;
        fn();
        if (filterState) this.writeFilterState(filterState);
    }

    readFilterState() {
        return this.model.agGridModel.agApi.getFilterModel();
    }

    writeFilterState(filterState) {
        this.model.agGridModel.agApi.setFilterModel(filterState);
    }

    processCellForClipboard = ({value, node, column}: ProcessCellForExportParams) => {
        const record = node.data,
            {model} = this,
            colId = column.getColId(),
            xhColumn = !isNil(colId) ? model.getColumn(colId) : null;

        if (!record || !xhColumn) return value;

        return XH.gridExportService.getExportableValueForCell({
            gridModel: model,
            record,
            column: xhColumn,
            node
        });
    };

    navigateToNextCell = agParams => {
        return this.rowKeyNavSupport?.navigateToNextCell(agParams);
    };

    // `stopEditingWhenCellsLoseFocus` doesn't fire on clicks in empty grid space (focus stays in
    // the grid), so commit the active edit on those clicks ourselves. Require exact match on empty
    // space to avoid interfering with cell editors.
    onViewMouseDown = (evt: MouseEvent) => {
        const {model} = this,
            target = evt.target as HTMLElement;
        if (model.isEditing && target.matches(GridLocalModel.EMPTY_SPACE_SELECTOR)) {
            model.agApi?.stopEditing();
        }
    };

    // ag-Grid handles presses on cells at pointerdown, and cancels the mousedown after a Shift one.
    onViewPointerDown = (evt: PointerEvent) => {
        this.model.cellSelectionModel?.notePointerDown(evt.nativeEvent);
    };

    onCellMouseDown = evt => {
        const {model} = this;
        if (model.highlightRowOnClick) {
            model.agApi.flashCells({
                rowNodes: [evt.node],
                flashDuration: 100,
                fadeDuration: 100
            });
        }
    };

    onKeyDown = evt => {
        const {model} = this,
            {selModel} = model;

        // With cell selection on, `onKeyDownCapture` and ag-Grid handle Ctrl/Cmd+A.
        if (
            this.isSelectAllKey(evt) &&
            selModel.mode === 'multiple' &&
            !model.cellSelectionModel?.isEnabled
        ) {
            selModel.selectAll();
            return;
        }

        model.onKeyDown?.(evt);
    };

    // With both row and cell selection on, Esc leaves cell mode - and goes no further, so a dialog
    // around the grid stays open. In row mode, keys that ag-Grid would apply to cells select rows,
    // as they do without cell selection. Runs before ag-Grid.
    onKeyDownCapture = evt => {
        const {model, rowKeyNavSupport} = this,
            {selModel, cellSelectionModel} = model;
        if (!cellSelectionModel?.isEnabled || !selModel.isEnabled || model.isEditing) return;

        if (cellSelectionModel.isCellMode) {
            if (evt.key === 'Escape') {
                cellSelectionModel.exitCellMode();
                consumeEvent(evt);
            }
        } else if (this.isSelectAllKey(evt)) {
            selModel.selectAll();
            consumeEvent(evt);
        } else if (evt.shiftKey && (evt.key === 'ArrowUp' || evt.key === 'ArrowDown')) {
            rowKeyNavSupport?.extendRowSelection(evt.key === 'ArrowUp');
            consumeEvent(evt);
        }
    };

    private isSelectAllKey(evt: KeyboardEvent): boolean {
        return (evt.ctrlKey || evt.metaKey) && evt.key === 'a';
    }

    onRowClicked = evt => {
        const {model} = this,
            {node, event} = evt,
            {selModel, treeMode, clicksToExpand, agApi} = model;

        // Not in cell mode, where clicks select cells - including a Shift+click that extends a
        // range from a body row into a pinned row.
        if (evt.rowPinned && !model.cellSelectionModel?.isCellMode) {
            selModel.clear();
        }

        this.deselectOnModifierClick(evt);

        model.onRowClicked?.(evt);

        if (!event.defaultPrevented && treeMode && clicksToExpand === 1 && node?.allChildrenCount) {
            agApi.setRowNodeExpanded(node, !node.expanded);
            consumeEvent(event);
        }
    };

    onRowDoubleClicked = evt => {
        const {model} = this,
            {node, event} = evt,
            {treeMode, clicksToExpand, agApi} = model;

        model.onRowDoubleClicked?.(evt);

        if (!event.defaultPrevented && treeMode && clicksToExpand === 2 && node?.allChildrenCount) {
            agApi.setRowNodeExpanded(node, !node.expanded);
            consumeEvent(event);
        }
    };

    /**
     * Deselect a row on Ctrl/Cmd+click, which AG Grid skips under 'enableSelection'.
     * Checks `selModel`, which still holds the pre-click selection, not `node.isSelected()`.
     */
    private deselectOnModifierClick({
        node,
        data,
        event,
        isEventHandlingSuppressed
    }: RowClickedEvent) {
        const {agApi, selModel} = this.model,
            {ctrlKey, metaKey, shiftKey} = event as globalThis.MouseEvent,
            clickSelection = get(agApi.getGridOption('rowSelection'), 'enableClickSelection');

        if (
            clickSelection === 'enableSelection' &&
            (ctrlKey || metaKey) &&
            !shiftKey &&
            !isEventHandlingSuppressed &&
            selModel.selectedIds.includes(data?.id)
        ) {
            node.setSelected(false);
        }
    }

    /**
     * When a `Grid` context menu is open at the same time as a `Dialog` with `enforceFocus`,
     * the context menu will lose focus, causing menu items not to highlight on hover. Prevent this
     * by conditionally stopping the focus event from propagating.
     */
    private static didAddFocusFixListener = false;

    static addFocusFixListener() {
        if (this.didAddFocusFixListener) return;
        document.addEventListener(
            'focus',
            (e: FocusEvent) => {
                const {target} = e;
                if (target instanceof HTMLElement && target.classList.contains('ag-menu-option')) {
                    e.stopImmediatePropagation();
                }
            },
            true
        );
        this.didAddFocusFixListener = true;
    }
}
