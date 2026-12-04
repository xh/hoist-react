/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {AgGridThemeParams} from '@xh/hoist/cmp/ag-grid';
import {AgGridModel} from '@xh/hoist/cmp/ag-grid';
import type {
    ColumnCellClassRuleFn,
    ColumnGroupSpec,
    ColumnOrGroup,
    ColumnOrGroupSpec,
    ColumnSpec,
    GridAutosizeMode,
    GridFilterModelConfig,
    GridGroupSortFn,
    IColChooserModel,
    TreeStyle
} from '@xh/hoist/cmp/grid';
import {Column, ColumnGroup, isColumnSpec} from '@xh/hoist/cmp/grid';
import {GridFilterModel} from '@xh/hoist/cmp/grid/filter/GridFilterModel';
import {GridCellSelectionModel} from '@xh/hoist/cmp/grid/GridCellSelectionModel';
import {fragment, p} from '@xh/hoist/cmp/layout';
import type {
    Awaitable,
    HSide,
    LoadSpec,
    PlainObject,
    SizingMode,
    Some,
    Thunkable,
    VSide
} from '@xh/hoist/core';
import {HoistModel, managed, TaskObserver, XH} from '@xh/hoist/core';
import type {
    Field,
    FieldSpec,
    StoreConfig,
    StoreRecordId,
    StoreRecordOrId,
    StoreSelectionConfig,
    StoreTransaction
} from '@xh/hoist/data';
import {getFieldName, Store, StoreRecord, StoreSelectionModel} from '@xh/hoist/data';
import {
    DockedColChooserModel as DesktopDockedColChooserModel,
    ModalColChooserModel as DesktopModalColChooserModel
} from '@xh/hoist/dynamics/desktop';
import {ColChooserModel as MobileColChooserModel} from '@xh/hoist/dynamics/mobile';
import {Icon} from '@xh/hoist/icon';
import type {
    AgColumn,
    AgColumnState,
    CellClickedEvent,
    CellContextMenuEvent,
    CellDoubleClickedEvent,
    CellEditingStartedEvent,
    CellEditingStoppedEvent,
    RowClickedEvent,
    RowDoubleClickedEvent
} from '@xh/hoist/kit/ag-grid';
import type {RecordSet} from '@xh/hoist/data/impl/RecordSet';
import {
    action,
    bindable,
    observable,
    when,
    observableRef,
    computedStruct,
    bindableRef,
    computed
} from '@xh/hoist/mobx';
import {wait, waitFor} from '@xh/hoist/promise';
import type {ExportOptions} from '@xh/hoist/svc/GridExportService';
import {SECONDS} from '@xh/hoist/utils/datetime';
import {
    apiDeprecated,
    deepFreeze,
    executeIfFunction,
    sharePendingPromise,
    throwIf,
    warnIf,
    withDefault
} from '@xh/hoist/utils/js';
import equal from 'fast-deep-equal';
import {
    castArray,
    clone,
    cloneDeep,
    compact,
    defaults,
    defaultsDeep,
    every,
    find,
    first,
    forEach,
    isArray,
    isBoolean,
    isEmpty,
    isFunction,
    isNil,
    isString,
    isUndefined,
    keysIn,
    last,
    max,
    min,
    omit,
    pick,
    pull,
    take,
    uniqBy
} from 'lodash';
import type {CSSProperties, ReactNode, RefObject} from 'react';
import {createRef} from 'react';
import type {GridAutosizeOptions} from './GridAutosizeOptions';
import {GridModelDiagnostics} from './impl/GridModelDiagnostics';
import type {
    GridContextMenuItemLike,
    GridContextMenuSpec,
    GridHeaderContextMenuSpec
} from './GridContextMenu';
import type {GridSorterLike} from './GridSorter';
import {GridSorter} from './GridSorter';
import {computeSortedRecords} from './impl/RecordSortUtils';
import {initPersist} from './impl/InitPersist';
import {withErrorCell} from './impl/Utils';
import type {
    ColChooserConfig,
    ColChooserMode,
    ColumnGroupState,
    ColumnState,
    ColumnStateOptions,
    GridEnsureVisibleOptions,
    GridLikeModel,
    GridModelPersistOptions,
    GridSelectFirstOptions,
    GridSelectOptions,
    GroupRowRenderer,
    RowClassFn,
    RowClassRuleFn,
    RowStyleFn
} from './Types';

/**
 * Configuration for a {@link GridModel} - the primary model backing the Hoist Grid component.
 *
 * At minimum, provide `columns` (an array of {@link ColumnSpec} or {@link ColumnGroupSpec}
 * objects). A {@link Store} can be provided or will be auto-created with fields inferred
 * from the column configs. Use `colDefaults` to apply shared settings across all columns.
 *
 * @see GridModel
 * @see ColumnSpec
 */
export interface GridConfig {
    /** Columns for this grid. */
    columns?: ColumnOrGroupSpec[];

    /**
     * Column configs to be set on all columns. Merges deeply, except that a column with its own
     * `renderer`, `textRenderer` or `format` takes none of them from the defaults.
     */
    colDefaults?: Partial<ColumnSpec>;

    /**
     * A Store instance, or a config with which to create a Store. If not supplied,
     * store fields will be inferred from columns config.
     */
    store?: Store | StoreConfig;

    /** True if grid is a tree grid (default false). */
    treeMode?: boolean;

    /** Location for docked summary row(s). Requires `store.summaryRecords` to be populated. */
    showSummary?: boolean | VSide;

    /** Specification of selection behavior. Defaults to 'single' (desktop) and 'disabled' (mobile) */
    selModel?: StoreSelectionModel | StoreSelectionConfig | 'single' | 'multiple' | 'disabled';

    /** Config with which to create a GridFilterModel, or `true` to enable default. Desktop only.*/
    filterModel?: GridFilterModelConfig | boolean;

    /**
     * True to let users select ranges of cells, as in Excel, and copy them with Ctrl/Cmd+C.
     * Read the ranges from {@link GridModel.cellSelectionModel}. Default false.
     *
     * The selected record follows the active cell, where the newest range started. Requires
     * ag-Grid Enterprise with `CellSelectionModule` registered. Desktop only. Not supported with
     * `selModel` mode `multiple` - cell selection is turned off with a warning in that case. Ranges
     * and the focused cell are always outlined, overriding `showCellFocus: false`.
     */
    cellSelectionModel?: boolean;

    /**
     * Config for this grid's column chooser, a bare {@link ColChooserMode} to enable the default
     * config for that presentation, or boolean `true` for an all-default (modal) chooser. Note that
     * `mode: 'docked'` is desktop only and will throw in a mobile app.
     */
    colChooserModel?: Omit<ColChooserConfig, 'gridModel'> | ColChooserMode | boolean;

    /**
     * Function to be called when the user triggers GridModel.restoreDefaultsAsync(). This
     * function will be called after the built-in defaults have been restored, and can be
     * used to restore application specific defaults.
     */
    restoreDefaultsFn?: () => Awaitable<void>;

    /**
     * Confirmation warning to be presented to user before restoring default grid state. Set to
     * null to skip user confirmation.
     */
    restoreDefaultsWarning?: ReactNode;

    /** Options governing persistence. */
    persistWith?: GridModelPersistOptions;

    /**
     * Text/element to display if grid has no records. Defaults to null, in which case no empty
     * text will be shown.
     */
    emptyText?: ReactNode;

    /** True (default) to hide empty text until after the Store has been loaded at least once. */
    hideEmptyTextBeforeLoad?: boolean;

    /** Initial sort to apply to grid data. */
    sortBy?: Some<GridSorterLike>;

    /** Column ID(s) by which to do full-width grouping. */
    groupBy?: Some<string>;

    /**
     * Depth level to expand to on initial load. 0 = all collapsed, 1 = top level expanded, etc.,
     * and -1 = all levels expanded. Defaults to 0 for tree grids (i.e. treeMode = true), 1 for
     * standard grouped grids.
     */
    expandLevel?: number;

    /**
     * True (default) to show a count of group member rows within each full-width group row. Can be
     * changed on a mounted grid.
     */
    showGroupRowCounts?: boolean;

    /** Size of text in grid.  If undefined, will default and bind to `XH.sizingMode`. */
    sizingMode?: SizingMode;

    /** True to highlight the currently hovered row. */
    showHover?: boolean;

    /** True to render row borders. */
    rowBorders?: boolean;

    /** Specify treeMode-specific styling. */
    treeStyle?: TreeStyle;

    /** True to use alternating backgrounds for rows. */
    stripeRows?: boolean;

    /** True to render cell borders. */
    cellBorders?: boolean;

    /** True to highlight the focused cell with a border. */
    showCellFocus?: boolean;

    /** True to suppress display of the grid's header row. */
    hideHeaders?: boolean;

    /** AG Grid theme param overrides for this grid - see {@link AgGridModelConfig.theme}. */
    theme?: AgGridThemeParams;

    /** 'hover' to only show column header menu icons on hover. */
    headerMenuDisplay?: 'always' | 'hover';

    /** True to disallow moving columns outside of their groups. */
    lockColumnGroups?: boolean;

    /** True to allow the user to manually pin / unpin columns via UI affordances. */
    enableColumnPinning?: boolean;

    /** True to enable exporting this grid and install default context menu items. */
    enableExport?: boolean;

    /** Default export options. */
    exportOptions?: ExportOptions;

    /**
     * Closure to generate CSS class names for a row.
     * NOTE that, once added, classes will *not* be removed if the data changes.
     * Use `rowClassRules` instead if StoreRecord data can change across refreshes.
     */
    rowClassFn?: RowClassFn;

    /**
     * Object keying CSS class names to functions determining if they should be added or
     * removed from the row. See Ag-Grid docs on "row styles" for details.
     */
    rowClassRules?: Record<string, RowClassRuleFn>;

    /**
     * Inline styles for each row, or a function of the row's record to produce them. The grid
     * re-applies them as the row refreshes, and clears a property a later call leaves out or sets
     * to null.
     */
    rowStyle?: CSSProperties | RowStyleFn;

    /**
     * Height (in px) of a group row. Note that this will override `sizingMode` for group rows. Can
     * be changed on a mounted grid.
     */
    groupRowHeight?: number;

    /** Function used to render group rows. */
    groupRowRenderer?: GroupRowRenderer;

    /**
     * Function to use to sort full-row groups.  Called with two group values to compare
     * in the form of a standard JS comparator.  Default is an ascending string sort.
     * Set to `null` to prevent sorting of groups.
     */
    groupSortFn?: GridGroupSortFn;

    /**
     * Callback when a key down event is detected on the grid. Note that the ag-Grid API provides
     * limited ability to customize keyboard handling. This handler is designed to allow
     * applications to work around this.
     */
    onKeyDown?: (e: KeyboardEvent) => void;

    /**
     * Callback when a row is clicked. (Note that the event received may be null - e.g. for
     * clicks on full-width group rows.)
     */
    onRowClicked?: (e: RowClickedEvent) => void;

    /**
     * Callback when a row is double-clicked. (Note that the event received may be null - e.g.
     * for clicks on full-width group rows.)
     */
    onRowDoubleClicked?: (e: RowDoubleClickedEvent) => void;

    /**
     * Callback when any cell on the grid is clicked - inspect the event to determine the column.
     * Note that {@link ColumnSpec.onCellClicked} is a more targeted handler scoped to a single
     * column, which might be more convenient when clicks on only one column are of interest.
     */
    onCellClicked?: (e: CellClickedEvent) => void;

    /**
     * Callback when a cell is double-clicked.
     */
    onCellDoubleClicked?: (e: CellDoubleClickedEvent) => void;

    /**
     * Callback when the context menu is opened. Note that the event received can also be
     * triggered via a long press (aka tap and hold) on mobile devices.
     */
    onCellContextMenu?: (e: CellContextMenuEvent) => void;

    /**
     * Array of strings (or a function returning one) providing user-facing labels for each depth
     * level in a tree or grouped grid - e.g. `['Country', 'State', 'City']`. If set, the
     * expand/collapse options in the default context menu will be enhanced to allow users to
     * expand/collapse to a specific level. See {@link GroupingChooserModel.valueDisplayNames}
     * for a convenient getter that will satisfy this API when a GroupingChooser is in play.
     *
     * Labels are matched to levels top-down and need not cover the full depth of the grid - provide
     * a partial array to label only the top levels (e.g. when deeper levels should not be
     * expand-to targets). Deeper, unlabelled levels are omitted from the menu.
     */
    levelLabels?: Thunkable<string[]>;

    /**
     * Number of clicks required to expand / collapse a parent row in a tree grid. Defaults
     * to 2 for desktop, 1 for mobile. Any other value prevents clicks on row body from
     * expanding / collapsing (requires click on tree col affordance to expand/collapse).
     */
    clicksToExpand?: number;

    /**
     * Items for the context menu shown on right-click of a row or cell, as actions, headings and
     * tokens, or a function returning them, or false to show none. Desktop only. Defaults to
     * filter, copy, expand / collapse, export and column items - see `GridModel.defaults`.
     */
    contextMenu?: GridContextMenuSpec | false;

    /**
     * Items for the context menu shown on right-click of a column header, as for `contextMenu`,
     * or false to show none. Desktop only. Defaults to column-focused items for the clicked column
     * plus the column chooser, or to none when `contextMenu` is disabled.
     */
    headerContextMenu?: GridHeaderContextMenuSpec | false;

    /**
     * True (default) to render cells only for the columns within or near the visible scroll area,
     * as ag-Grid does by default - the cost of rendering and scrolling then follows the visible
     * column count rather than the total. Hoist's autosizing measures values without rendered
     * cells, so it is unaffected.
     *
     * Set false to render the cells of every column, e.g. for test automation that must find
     * offscreen cells in the DOM. Expect scrolling to slow with the total number of columns.
     */
    useVirtualColumns?: boolean;

    /** Default autosize options. */
    autosizeOptions?: GridAutosizeOptions;

    /** True to enable full row editing. Default false. */
    fullRowEditing?: boolean;

    /**
     * Number of clicks required to begin inline-editing a cell. May be 2 (default) or 1 - any
     * other value prevents user clicks from starting an edit.
     */
    clicksToEdit?: number;

    /**
     * Set to true to if application will be reloading data when the sortBy property changes on
     * this model (either programmatically, or via user-click.)  Useful for applications with large
     * data sets that are performing external, or server-side sorting and filtering.  Setting this
     * flag means that the grid should not immediately respond to user or programmatic changes to
     * the sortBy property, but will instead wait for the next load of data, which is assumed to be
     * pre-sorted. Default false.
     */
    externalSort?: boolean;

    /**
     * Set to true to highlight a row on click. Intended to provide feedback to users in grids
     * without selection. Note this setting overrides the styling used by Column.highlightOnChange,
     * and is not recommended for use alongside that feature. Default true for mobiles,
     * otherwise false.
     */
    highlightRowOnClick?: boolean;

    /**
     * @deprecated - no longer has any effect. As of ag-Grid v36, the grid natively renders a
     *      single horizontal scrollbar spanning the full width of all columns, including any
     *      pinned columns, so Hoist's custom full-width scrollbar is no longer required.
     */
    enableFullWidthScroll?: boolean;

    /**
     * Flags for experimental features. These features are designed for early client-access and
     * testing, but are not yet part of the Hoist API.
     */
    experimental?: GridExperimentalFlags;

    /** Extra app-specific data for the GridModel. */
    appData?: PlainObject;

    /** See {@link HoistBase.xhName}. */
    xhName?: string;

    /** @internal */
    xhImpl?: boolean;
}

interface GridExperimentalFlags {
    /**
     * Percentage [0-90] of changed rows above which a managed re-sort runs a full sort rather
     * than an ag-Grid delta sort. Delta cost is ~linear in changed rows while full cost is ~flat
     * in them, with measured break-even near 55% on nested cube grids - erring toward delta
     * yields smaller, smoother chunks. Default 50.
     */
    deltaSortRatio?: number;

    /**
     * Multiplier pacing the managed re-sort of updating grids - a re-sort costing E ms defers
     * the next for `E * factor`, bounding sort work to a fraction of main-thread time regardless
     * of grid size or hardware. Set 0 to disable deferral entirely and re-sort synchronously on
     * every change. Default 4.
     */
    deferredSortFactor?: number;

    /**
     * Multiplier pacing the managed re-autosize of updating grids, as `deferredSortFactor` does
     * for re-sorts - an autosize costing E ms defers the next for `E * factor`, bounding autosize
     * to ~`1/factor` of main-thread time. Loads and filter changes always autosize immediately.
     * Set 0 to autosize on every change. Higher than `deferredSortFactor` because stale column
     * widths are cosmetic where a stale sort is incorrect. Default 10.
     */
    deferredAutosizeFactor?: number;
}

export interface GridModelDefaults {
    autosizeMode?: GridAutosizeMode;
    cellBorders?: boolean;
    clicksToExpand?: number | null;
    colChooserModel?: Omit<ColChooserConfig, 'gridModel'> | ColChooserMode | boolean | null;
    colDefaults?: Partial<ColumnSpec> | null;
    contextMenu?: GridContextMenuItemLike[];
    headerContextMenu?: GridContextMenuItemLike[];
    emptyText?: ReactNode | null;
    enableColumnPinning?: boolean;
    enableExport?: boolean;
    /** @deprecated - no longer has any effect. See {@link GridConfig.enableFullWidthScroll}. */
    enableFullWidthScroll?: boolean;
    exportOptions?: ExportOptions;
    headerMenuDisplay?: 'always' | 'hover';
    lockColumnGroups?: boolean;
    restoreDefaultsWarning?: ReactNode;
    rowBorders?: boolean | null;
    showCellFocus?: boolean;
    showGroupRowCounts?: boolean;
    showHover?: boolean;
    sizingMode?: SizingMode | null;
    stripeRows?: boolean | null;
    treeStyle?: TreeStyle;
}

/**
 * Core Model for a {@link Grid}, specifying the grid's data store, column definitions,
 * sorting/grouping/selection state, and context menu configuration.
 *
 * This is the primary application entry-point for specifying Grid component options and behavior.
 *
 * This model also supports nested tree data. To show a tree:
 *   1) Bind this model to a store with hierarchical records.
 *   2) Set `treeMode: true` on this model.
 *   3) Include a single column with `isTreeColumn: true`. This column will provide expand /
 *      collapse controls and indent child columns in addition to displaying its own data.
 *
 * See the grid package README (`cmp/grid/README.md`) for full documentation including column
 * configuration, renderers, filtering, sorting, and common pitfalls.
 *
 * @see Grid
 * @see DataView
 *
 * @mcpHint model backing all grid components
 */
export class GridModel extends HoistModel implements GridLikeModel {
    /**
     * Ceilings (ms) on how long deferred grid work may be held back, calibrated to what going
     * stale costs the user: a deferred sort leaves row order wrong, while a deferred autosize
     * only leaves columns a little off. The autosize ceiling is rarely binding - reached only
     * above a 3s autosize. See `DeferredWorkScheduler`.
     * @internal
     */
    static readonly MAX_DEFERRED_SORT = 10 * SECONDS;
    /** @internal */
    static readonly MAX_DEFERRED_AUTOSIZE = 30 * SECONDS;

    /** App-level defaults for GridModel. Instance config takes precedence. */
    static defaults: GridModelDefaults = {
        autosizeMode: 'onSizingModeChange',
        cellBorders: false,
        clicksToExpand: null,
        colChooserModel: null,
        colDefaults: null,
        contextMenu: [
            'filter',
            '-',
            'copy',
            'copyWithHeaders',
            'copyCell',
            '-',
            'expandCollapse',
            '-',
            'exportExcel',
            'exportCsv',
            '-',
            'restoreDefaults',
            '-',
            'colChooser',
            'autosizeColumns'
        ],
        headerContextMenu: [
            'sort',
            '-',
            'pinColumn',
            'hideColumn',
            'autosizeColumn',
            '-',
            'restoreDefaults',
            '-',
            'colChooser',
            'autosizeColumns'
        ],
        emptyText: null,
        enableColumnPinning: true,
        enableExport: false,
        exportOptions: {},
        headerMenuDisplay: 'always',
        lockColumnGroups: true,
        restoreDefaultsWarning: fragment(
            p(
                'This action will clear any customizations you have made to this grid, including filters, column selection, ordering, and sizing.'
            ),
            p('OK to proceed?')
        ),
        rowBorders: null,
        showCellFocus: false,
        showGroupRowCounts: true,
        showHover: false,
        sizingMode: null,
        stripeRows: null,
        treeStyle: 'highlights'
    };

    //------------------------
    // Immutable public properties
    //------------------------
    store: Store;
    selModel: StoreSelectionModel;
    treeMode: boolean;
    colChooserModel: IColChooserModel;
    rowClassFn: RowClassFn;
    rowClassRules: Record<string, RowClassRuleFn>;
    rowStyle: CSSProperties | RowStyleFn;
    contextMenu: GridContextMenuSpec;
    headerContextMenu: GridHeaderContextMenuSpec;
    groupRowRenderer: GroupRowRenderer;
    groupSortFn: GridGroupSortFn;
    enableColumnPinning: boolean;
    enableExport: boolean;
    externalSort: boolean;
    exportOptions: ExportOptions;
    useVirtualColumns: boolean;
    autosizeOptions: GridAutosizeOptions;
    restoreDefaultsFn: () => Awaitable<void>;
    restoreDefaultsWarning: ReactNode;
    fullRowEditing: boolean;
    hideEmptyTextBeforeLoad: boolean;
    highlightRowOnClick: boolean;
    clicksToExpand: number;
    clicksToEdit: number;
    lockColumnGroups: boolean;
    headerMenuDisplay: 'always' | 'hover';
    colDefaults: Partial<ColumnSpec>;
    experimental: GridExperimentalFlags;
    onKeyDown: (e: KeyboardEvent) => void;
    onRowClicked: (e: RowClickedEvent) => void;
    onRowDoubleClicked: (e: RowDoubleClickedEvent) => void;
    onCellClicked: (e: CellClickedEvent) => void;
    onCellDoubleClicked: (e: CellDoubleClickedEvent) => void;
    onCellContextMenu: (e: CellContextMenuEvent) => void;
    levelLabels: Thunkable<string[]>;
    appData: PlainObject;

    @managed filterModel: GridFilterModel;

    /** Cell range selection state - null unless `GridConfig.cellSelectionModel` is set. */
    @managed cellSelectionModel: GridCellSelectionModel;
    @managed agGridModel: AgGridModel;
    viewRef: RefObject<HTMLDivElement> = createRef();

    //------------------------
    // Observable API
    //------------------------
    @observableRef accessor columns: ColumnOrGroup[] = [];
    @observableRef accessor columnState: ColumnState[] = [];
    @observableRef accessor columnGroupState: ColumnGroupState[] = [];
    @observableRef accessor expandState: any = {};
    @observableRef accessor sortBy: GridSorter[] = [];
    @observableRef accessor groupBy: string[] = null;
    @observable accessor expandLevel: number = 0;

    /**
     * True while {@link restoreDefaultsAsync} runs, through any `restoreDefaultsFn`. Observers that
     * treat changes to this grid's state as user changes can skip those the restore makes.
     */
    @observable accessor isRestoringDefaults: boolean = false;

    /** @internal - latest RecordSet applied to ag-Grid, maintained by the Grid component. */
    @observableRef accessor _syncedRs: RecordSet = null;

    /**
     * @internal - colId of the column whose header holds the active match of a `GridFindField` in
     * `cells` mode, which its header marks with a class.
     */
    _findActiveHeader: string = null;

    // Kept alive, as the primary reader `getColumn()` is often called outside of a reaction.
    @computed({keepAlive: true})
    private get leafColumnMap(): Map<string, Column> {
        return new Map(this.getLeafColumns().map(it => [it.colId, it]));
    }

    @computedStruct
    get persistableColumnState(): ColumnState[] {
        return this.cleanColumnState(this.columnState);
    }

    @bindable accessor showSummary: boolean | VSide = false;
    @bindable accessor showGroupRowCounts: boolean;
    @bindable accessor groupRowHeight: number;
    @bindableRef accessor emptyText: ReactNode;
    @bindable accessor treeStyle: TreeStyle;

    /**
     * Flag to track inline editing at a granular level. Will toggle each time row
     * or cell editing is activated or ended.
     */
    get isEditing(): boolean {
        return !!this.editingCell;
    }

    /**
     * Flag to track inline editing at a general level.
     * Will not change during transient navigation from cell to cell or row to row,
     * but rather is debounced such that grid editing will need to "settle" for a
     * short time before toggling.
     */
    @observable accessor isInEditingMode: boolean = false;

    @observableRef private accessor editingCell: {colId: string; rowIndex: number} = null;
    private _defaultState; // initial state provided to ctor - powers restoreDefaults().

    /**
     * Is autosizing enabled on this grid?
     * To disable autosizing, set autosizeOptions.mode to GridAutosizeMode.DISABLED.
     */
    get autosizeEnabled(): boolean {
        return this.autosizeOptions.mode !== 'disabled';
    }

    get maxDepth(): number {
        const {groupBy, store, treeMode} = this;
        return treeMode ? store.maxDepth : groupBy ? groupBy.length : 0;
    }

    get bodyViewport(): HTMLElement {
        return this.viewRef.current?.querySelector('.ag-grid-viewport') as HTMLElement;
    }

    /** Tracks execution of filtering operations.*/
    filterTask = TaskObserver.trackAll();

    /** Tracks execution of autosize operations. */
    autosizeTask = TaskObserver.trackAll();

    /** @internal */
    readonly diagnostics = new GridModelDiagnostics(this);

    constructor(config: GridConfig) {
        super();
        let {
            store,
            columns,
            colDefaults = {},
            treeMode = false,
            showSummary = false,
            selModel,
            filterModel,
            cellSelectionModel = false,
            colChooserModel = GridModel.defaults.colChooserModel,
            emptyText = GridModel.defaults.emptyText,
            hideEmptyTextBeforeLoad = true,
            sortBy = [],
            groupBy = null,
            showGroupRowCounts = GridModel.defaults.showGroupRowCounts,
            externalSort = false,
            persistWith,
            sizingMode = GridModel.defaults.sizingMode,
            showHover = GridModel.defaults.showHover,
            rowBorders = GridModel.defaults.rowBorders ?? XH.isMobileApp,
            rowClassFn = null,
            rowClassRules = {},
            rowStyle = null,
            cellBorders = GridModel.defaults.cellBorders,
            treeStyle = GridModel.defaults.treeStyle,
            stripeRows = GridModel.defaults.stripeRows ?? (!treeMode || treeStyle === 'none'),
            showCellFocus = GridModel.defaults.showCellFocus,
            hideHeaders = false,
            theme,
            headerMenuDisplay = GridModel.defaults.headerMenuDisplay,
            lockColumnGroups = GridModel.defaults.lockColumnGroups,
            enableColumnPinning = GridModel.defaults.enableColumnPinning,
            enableExport = GridModel.defaults.enableExport,
            exportOptions = {},
            groupRowHeight,
            groupRowRenderer,
            groupSortFn,
            onKeyDown,
            onRowClicked,
            onRowDoubleClicked,
            onCellClicked,
            onCellDoubleClicked,
            onCellContextMenu,
            clicksToExpand = GridModel.defaults.clicksToExpand ?? (XH.isMobileApp ? 1 : 2),
            contextMenu,
            headerContextMenu,
            useVirtualColumns = true,
            autosizeOptions = {},
            restoreDefaultsFn,
            restoreDefaultsWarning = GridModel.defaults.restoreDefaultsWarning,
            fullRowEditing = false,
            clicksToEdit = 2,
            expandLevel = treeMode ? 0 : 1,
            levelLabels,
            highlightRowOnClick = XH.isMobileApp,
            enableFullWidthScroll = GridModel.defaults.enableFullWidthScroll, // deprecated no-op
            experimental,
            appData,
            xhName = null,
            xhImpl,
            ...rest
        }: GridConfig = config;

        this.xhImpl = xhImpl;
        this.xhName = xhName;

        this._defaultState = {columns, sortBy, groupBy, expandLevel};

        this.treeMode = treeMode;
        this.treeStyle = treeStyle;
        this.showSummary = showSummary;
        this.emptyText = emptyText;
        this.hideEmptyTextBeforeLoad = hideEmptyTextBeforeLoad;
        this.headerMenuDisplay = headerMenuDisplay;
        this.rowClassFn = rowClassFn;
        this.rowClassRules = rowClassRules;
        this.rowStyle = rowStyle;
        this.groupRowHeight = groupRowHeight;
        this.groupRowRenderer = withErrorCell(groupRowRenderer, 'GROUP_ROW');
        this.groupSortFn = withDefault(groupSortFn, this.defaultGroupSortFn);
        this.showGroupRowCounts = showGroupRowCounts;
        this.contextMenu = this.parseContextMenu(contextMenu);
        this.headerContextMenu = this.parseHeaderContextMenu(headerContextMenu, contextMenu);
        this.useVirtualColumns = useVirtualColumns;
        this.externalSort = externalSort;
        apiDeprecated('GridModel.enableFullWidthScroll', {
            v: 'v90',
            test: enableFullWidthScroll,
            source: this,
            msg: 'It no longer has any effect - AG Grid 36 renders a full-width scrollbar natively.'
        });
        this.autosizeOptions = defaults(
            {...autosizeOptions},
            {
                mode: GridModel.defaults.autosizeMode,
                renderedRowsOnly: false,
                includeCollapsedChildren: false,
                showMask: false,
                // Larger buffer on mobile (perhaps counterintuitively) to minimize clipping due to
                // any autosize mis-calc. Manual col resizing on mobile is super annoying!
                bufferPx: XH.isMobileApp ? 10 : 5,
                fillMode: 'none'
            }
        );
        this.restoreDefaultsFn = restoreDefaultsFn;
        this.restoreDefaultsWarning = restoreDefaultsWarning;
        this.fullRowEditing = fullRowEditing;
        this.clicksToExpand = clicksToExpand;
        this.clicksToEdit = clicksToEdit;
        this.highlightRowOnClick = highlightRowOnClick;
        this.expandLevel = expandLevel;
        this.levelLabels = levelLabels;

        throwIf(
            autosizeOptions.fillMode &&
                !['all', 'left', 'right', 'none'].includes(autosizeOptions.fillMode),
            `Unsupported value for fillMode.`
        );

        this.lockColumnGroups = lockColumnGroups;
        this.enableColumnPinning = enableColumnPinning;
        this.enableExport = enableExport;
        this.exportOptions = defaultsDeep({}, exportOptions, GridModel.defaults.exportOptions);

        Object.assign(this, rest);

        this.colDefaults = this.withColDefaults(colDefaults, GridModel.defaults.colDefaults);
        this.parseAndSetColumnsAndStore(columns, store);

        this.setGroupBy(groupBy);
        this.setSortBy(sortBy);

        sizingMode = this.parseSizingMode(sizingMode);

        this.agGridModel = new AgGridModel({
            xhName: this.childXhName('agGridModel'),
            sizingMode,
            showHover,
            rowBorders,
            stripeRows,
            cellBorders,
            showCellFocus,
            hideHeaders,
            theme,
            xhImpl
        });

        this.colChooserModel = this.parseChooserModel(colChooserModel);
        this.selModel = this.parseSelModel(selModel);
        this.filterModel = this.parseFilterModel(filterModel);
        if (this.filterModel) this._defaultState.filter = this.filterModel.filter;
        this.cellSelectionModel = this.parseCellSelectionModel(cellSelectionModel);
        if (persistWith) initPersist(this, persistWith);
        this.experimental = this.parseExperimental(experimental);
        this.onKeyDown = onKeyDown;
        this.onRowClicked = onRowClicked;
        this.onRowDoubleClicked = onRowDoubleClicked;
        this.onCellClicked = onCellClicked;
        this.onCellDoubleClicked = onCellDoubleClicked;
        this.onCellContextMenu = onCellContextMenu;
        this.appData = appData ? clone(appData) : {};

        this.addReaction({
            track: () => this.isEditing,
            run: isEditing => (this.isInEditingMode = isEditing),
            debounce: 500
        });

        if (!isEmpty(rest)) {
            const keys = keysIn(rest);
            throw XH.exception(
                `Key(s) '${keys}' not supported in GridModel.  For custom data, use the 'appData' property.`
            );
        }
    }

    /**
     * Restore the column, sorting, and grouping configs as specified by the application at
     * construction time. This is the state without any saved grid state or user changes applied.
     * This method will clear the persistent grid state saved for this grid, if any.
     *
     * @returns true if defaults were restored
     */
    async restoreDefaultsAsync(): Promise<boolean> {
        if (this.restoreDefaultsWarning) {
            const confirmed = await XH.confirm({
                message: this.restoreDefaultsWarning,
                confirmProps: {
                    text: 'Yes, restore defaults',
                    icon: Icon.reset(),
                    intent: 'primary'
                }
            });
            if (!confirmed) return false;
        }

        this.setIsRestoringDefaults(true);
        try {
            const {columns, sortBy, groupBy, filter, expandLevel} = this._defaultState;
            this.setColumns(columns);
            this.setSortBy(sortBy);
            this.setGroupBy(groupBy);
            this.expandToLevel(expandLevel);

            this.filterModel?.setFilter(filter);

            if (this.autosizeOptions.mode === 'managed') {
                await this.autosizeAsync();
            }

            if (this.restoreDefaultsFn) {
                await this.restoreDefaultsFn();
            }
        } finally {
            this.setIsRestoringDefaults(false);
        }

        return true;
    }

    @action
    private setIsRestoringDefaults(v: boolean) {
        this.isRestoringDefaults = v;
    }

    /**
     * Export grid data using Hoist's server-side export.
     *
     * @param options - overrides of default export options to use for this export.
     */
    async exportAsync(options: ExportOptions = {}) {
        throwIf(!this.enableExport, 'Export not enabled for this grid. See GridModel.enableExport');
        return XH.gridExportService.exportAsync(this, {...this.exportOptions, ...options});
    }

    /**
     * Export grid data using ag-Grid's built-in client-side export.
     *
     * Cells export their raw value, as copy and {@link exportAsync} do.
     *
     * @param filename - name for exported file.
     * @param type - type of export - either 'excel' or 'csv'.
     * @param params - passed to agGrid's export functions.
     */
    localExport(filename: string, type: 'excel' | 'csv', params: PlainObject = {}) {
        const {agApi} = this.agGridModel;
        if (!agApi) return;
        params = defaults(
            {...params},
            {
                fileName: filename,
                // ag-Grid would otherwise apply a column's `valueFormatter`.
                processCellCallback: ({value}) => value
            }
        );

        if (type === 'excel') {
            agApi.exportDataAsExcel(params);
        } else if (type === 'csv') {
            agApi.exportDataAsCsv(params);
        }
    }

    /**
     * Select records in the grid.
     * @param records - one or more record(s) / ID(s) to select.
     * @param opts - additional post-selection options
     */
    async selectAsync(records: Some<StoreRecordOrId>, opts: GridSelectOptions = {}) {
        const {ensureVisible = true, ensureVisiblePosition = null, clearSelection = true} = opts;
        this.selModel.select(records, clearSelection);
        if (ensureVisible) {
            await this.ensureSelectionVisibleAsync({position: ensureVisiblePosition});
        }
    }

    /**
     * Select the first row in the grid.
     *
     * See {@link preSelectFirstAsync} for a useful variant of this method that will leave the
     * any pre-existing selection unchanged, which is what apps typically want when reloading an
     * already-populated grid.
     */
    async selectFirstAsync(opts: GridSelectFirstOptions = {}) {
        const {expandParentGroups = true, ensureVisible = true} = opts;
        await this.whenReadyAsync();
        if (!this.isReady) return;

        // Get first visible row with data - i.e. backed by a record, not a full-width group row.
        const {selModel} = this,
            row = this.agGridModel.getFirstSelectableRowNode();

        // If displayed, or potentially expandable to display, select it.
        if (row && (expandParentGroups || row.displayed)) {
            const id = row.data.id;
            if (id != null) {
                selModel.select(id);
                if (ensureVisible) await this.ensureSelectionVisibleAsync();
            }
        }
    }

    /**
     * Select the first row in the grid, if no other selection present.
     * This method delegates to {@link selectFirstAsync}.
     */
    async preSelectFirstAsync() {
        if (!this.hasSelection) return this.selectFirstAsync({expandParentGroups: false});
    }

    /** Deselect all rows. */
    clearSelection() {
        this.selModel.clear();
    }

    /**
     * Scroll to ensure the selected record or records are visible.
     *
     * If multiple records are selected, scroll to the first record and then the last. This will do
     * the minimum scrolling necessary to display the start of the selection and as much as
     * possible of the rest.
     *
     * Any selected records that are hidden because their parent rows are collapsed will first
     * be revealed by expanding their parent rows.
     *
     * @param opts - additional scrolling options
     */
    async ensureSelectionVisibleAsync(opts: GridEnsureVisibleOptions = {}) {
        await this.whenReadyAsync();
        if (!this.isReady) return;

        return this.ensureRecordsVisibleAsync(this.selectedRecords, opts);
    }

    /**
     * Scroll to ensure the provided record or records are visible.
     *
     * If multiple records are specified, scroll to the first record and then the last. This will do
     * the minimum scrolling necessary to display the start of the provided record and as much as
     * possible of the rest.
     *
     * Any provided records that are hidden because their parent rows are collapsed will first
     * be revealed by expanding their parent rows.
     *
     * @param records - one or more record(s) for which to ensure visibility.
     * @param opts - additional scrolling options
     */
    async ensureRecordsVisibleAsync(
        records: Some<StoreRecord>,
        opts: GridEnsureVisibleOptions = {}
    ) {
        const {position = null} = opts;

        await this.whenReadyAsync();
        if (!this.isReady) return;

        records = castArray(records);

        const {agApi} = this,
            indices = [];

        // 1) Expand any nodes that are collapsed
        const expandedRows = new Set<string>();
        records.forEach(({agId}) => {
            for (let row = agApi.getRowNode(agId)?.parent; row; row = row.parent) {
                if (!row.expanded) {
                    agApi.setRowNodeExpanded(row, true);
                    expandedRows.add(agId);
                }
            }
        });

        if (expandedRows.size) {
            await waitFor(() =>
                every([...expandedRows], it => !isNil(agApi.getRowNode(it).rowIndex))
            );
        }

        // 2) Scroll to all nodes
        records.forEach(({agId}) => {
            const rowIndex = agApi.getRowNode(agId)?.rowIndex;
            if (!isNil(rowIndex)) indices.push(rowIndex);
        });

        const indexCount = indices.length;
        if (indexCount !== records.length) {
            this.logWarn('Grid row nodes not found for all provided records.');
        }

        if (indexCount === 1) {
            agApi.ensureIndexVisible(indices[0], position);
        } else if (indexCount > 1) {
            // Scroll to last then first to show the range start - position applies to the first.
            agApi.ensureIndexVisible(max(indices));
            agApi.ensureIndexVisible(min(indices), position);
        }
    }

    /**
     * Scroll to ensure the given column is visible.
     *
     * A column hidden by a collapsed column group is first revealed by expanding the group, or for
     * a column shown only while its group is collapsed, by collapsing it.
     */
    async ensureColumnVisibleAsync(colId: string) {
        await this.whenReadyAsync();
        if (!this.isReady) return;

        const {agApi} = this,
            agColumn = agApi.getColumn(colId);
        if (!agColumn?.isVisible()) return;

        let child: AgColumn | ReturnType<AgColumn['getOriginalParent']> = agColumn,
            isChanged = false;
        for (let group = agColumn.getOriginalParent(); group; group = group.getOriginalParent()) {
            const show = child.getColumnGroupShow(),
                expand = show === 'open' ? true : show === 'closed' ? false : null;
            if (expand != null && group.isExpanded() !== expand) {
                this.setColumnGroupExpanded(group.getGroupId(), expand);
                isChanged = true;
            }
            child = group;
        }

        // Let the grid apply the column group change before scrolling.
        if (isChanged) await wait();
        agApi.ensureColumnVisible(colId);
    }

    /** True if any records are selected. */
    get hasSelection(): boolean {
        return !this.selModel.isEmpty;
    }

    /** Currently selected records. */
    get selectedRecords(): StoreRecord[] {
        return this.selModel.selectedRecords;
    }

    /** IDs of currently selected records. */
    get selectedIds(): StoreRecordId[] {
        return this.selModel.selectedIds;
    }

    /**
     * Single selected record, or null if multiple/no records selected.
     *
     * Note that this getter will also change if just the data of selected record is changed
     * due to store loading or editing.  Applications only interested in the identity
     * of the selection should use {@link selectedId} instead.
     */
    get selectedRecord(): StoreRecord {
        return this.selModel.selectedRecord;
    }

    /**
     * ID of selected record, or null if multiple/no records selected.
     *
     * Note that this getter will *not* change if just the data of selected record is changed
     * due to store loading or editing.  Applications also interested in the contents of the
     * selection should use the {@link selectedRecord} getter instead.
     */
    get selectedId(): StoreRecordId {
        return this.selModel.selectedId;
    }

    /** True if this grid has no records to show in its store. */
    get empty(): boolean {
        return this.store.empty;
    }

    get innerGridModel(): GridModel {
        return this;
    }

    /**
     * Records in the order this grid renders them - sorted by {@link groupBy} and {@link sortBy},
     * and flattened depth-first for tree grids. Leaf records only - group rows have no StoreRecord.
     */
    getSortedRecords(): StoreRecord[] {
        return computeSortedRecords(this);
    }

    get isReady(): boolean {
        return this.agGridModel.isReady;
    }

    get agApi() {
        return this.agGridModel.agApi;
    }

    get sizingMode(): SizingMode {
        return this.agGridModel.sizingMode;
    }

    set sizingMode(v: SizingMode) {
        this.agGridModel.sizingMode = v;
    }

    setSizingMode(v: SizingMode) {
        this.agGridModel.sizingMode = v;
    }

    get showHover(): boolean {
        return this.agGridModel.showHover;
    }

    set showHover(v: boolean) {
        this.agGridModel.showHover = v;
    }

    setShowHover(v: boolean) {
        this.agGridModel.showHover = v;
    }

    get rowBorders(): boolean {
        return this.agGridModel.rowBorders;
    }

    set rowBorders(v: boolean) {
        this.agGridModel.rowBorders = v;
    }

    setRowBorders(v: boolean) {
        this.agGridModel.rowBorders = v;
    }

    get stripeRows(): boolean {
        return this.agGridModel.stripeRows;
    }

    set stripeRows(v: boolean) {
        this.agGridModel.stripeRows = v;
    }

    setStripeRows(v: boolean) {
        this.agGridModel.stripeRows = v;
    }

    get cellBorders(): boolean {
        return this.agGridModel.cellBorders;
    }

    set cellBorders(v: boolean) {
        this.agGridModel.cellBorders = v;
    }

    setCellBorders(v: boolean) {
        this.agGridModel.cellBorders = v;
    }

    get showCellFocus(): boolean {
        return this.agGridModel.showCellFocus;
    }

    set showCellFocus(v: boolean) {
        this.agGridModel.showCellFocus = v;
    }

    setShowCellFocus(v: boolean) {
        this.agGridModel.showCellFocus = v;
    }

    get hideHeaders(): boolean {
        return this.agGridModel.hideHeaders;
    }

    set hideHeaders(v: boolean) {
        this.agGridModel.hideHeaders = v;
    }

    setHideHeaders(v: boolean) {
        this.agGridModel.hideHeaders = v;
    }

    /**
     * Apply full-width row-level grouping to the grid for the given column ID(s).
     * This method will clear grid grouping if provided any ids without a corresponding column.
     * @param colIds - ID(s) for row grouping, null to ungroup.
     */
    @action
    setGroupBy(colIds: Some<string>) {
        colIds = isNil(colIds) ? [] : castArray(colIds);

        const invalidColIds = colIds.filter(it => !this.getColumn(it));
        if (invalidColIds.length) {
            this.logWarn(
                'Unknown colId specified in groupBy - grid will not be grouped.',
                invalidColIds
            );
            colIds = [];
        }

        if (!equal(this.groupBy, colIds)) {
            this.groupBy = colIds;
        }
    }

    /** Expand all parent rows in grouped or tree grid. (Note, this is recursive for trees!) */
    expandAll() {
        this.expandToLevel(this.maxDepth);
    }

    /** Collapse all parent rows in grouped or tree grid. */
    collapseAll() {
        this.expandToLevel(0);
    }

    /** Expand all parent rows in grouped or tree grid to the specified level, or all for -1. */
    @action
    expandToLevel(level: number) {
        this.expandLevel = level;

        const {agApi} = this;
        if (!agApi) return;

        // Bulk approach per ag-Grid's `onGroupExpandedOrCollapsed()` docs.
        agApi.forEachNode(node => {
            if (node.group) node.expanded = this.isLevelExpanded(node.level);
        });
        agApi.onGroupExpandedOrCollapsed();
        this.noteAgExpandStateChange();
    }

    /**
     * Expand a grouped or tree grid one level past `expandLevel`, or collapse it if `expandLevel`
     * already opens every level. Repeated calls step through every level, then back to collapsed.
     *
     * Each call leaves the grid uniformly expanded. Steps are taken from `expandLevel`, which rows
     * opened or closed by hand do not change.
     */
    cycleExpandLevel() {
        this.expandToLevel(this.nextExpandLevel);
    }

    /** The level the next call to {@link cycleExpandLevel} will expand to, or 0 to collapse. */
    get nextExpandLevel(): number {
        const {expandLevel, maxDepth} = this;
        return expandLevel < 0 || expandLevel >= maxDepth ? 0 : expandLevel + 1;
    }

    /**
     * @internal - true if the current `expandLevel` opens a group row at the given depth. A
     * negative level opens every depth.
     */
    isLevelExpanded(depth: number): boolean {
        const {expandLevel} = this;
        return expandLevel < 0 || depth < expandLevel;
    }

    /**
     * Get the resolved level labels for the current state of the grid.
     * An over-long array is truncated to the current `maxDepth`.
     */
    get resolvedLevelLabels(): string[] {
        const {maxDepth, levelLabels} = this,
            ret = executeIfFunction(levelLabels);
        return !isEmpty(ret) ? take(ret, maxDepth + 1) : null;
    }

    /**
     * True if the given `resolvedLevelLabels` index is the grid's current expand level - used to
     * mark the active item in the "Expand to..." menu. The deepest labelled level counts as current
     * whenever the grid is expanded to or beyond it, including to all levels with -1.
     */
    isCurrentExpandLevel(idx: number): boolean {
        const {expandLevel, resolvedLevelLabels} = this,
            lastIdx = resolvedLevelLabels?.length - 1,
            expandedPastLast = expandLevel < 0 || expandLevel > lastIdx;
        return expandLevel === idx || (idx === lastIdx && expandedPastLast);
    }

    /**
     * Sort this grid.
     * This method is a no-op if provided any sorters without a corresponding column.
     */
    @action
    setSortBy(sorters: Some<GridSorterLike>) {
        if (!sorters) {
            this.sortBy = [];
            return;
        }

        sorters = castArray(sorters);
        const newSorters = sorters.map(it => GridSorter.parse(it));

        // Allow sorts associated with Hoist columns as well as ag-Grid dynamic grouping columns
        const invalidSorters = newSorters.filter(
            it => !it.colId?.startsWith('ag-Grid') && !this.getColumn(it.colId)
        );
        if (invalidSorters.length) {
            this.logWarn('GridSorter colId not found in grid columns', invalidSorters);
            return;
        }

        this.sortBy = newSorters;
    }

    override async doLoadAsync(loadSpec: LoadSpec) {
        // Delegate to any store that has load support
        return (this.store as any).loadSupport?.loadAsync(loadSpec);
    }

    /** Load the underlying store. */
    loadData(rawData: any[], rawSummaryData?: Some<PlainObject>) {
        return this.store.loadData(rawData, rawSummaryData);
    }

    /** Update the underlying store. */
    updateData(rawData: PlainObject[] | StoreTransaction) {
        return this.store.updateData(rawData);
    }

    /** Clear the underlying store, removing all rows. */
    clear() {
        this.store.clear();
    }

    /**
     * Replace the columns for this grid, rebuilding all `Column` instances from the configs
     * provided.
     *
     * Note this resets all column state - visibility, width, order, pinning, and column group
     * expand/collapse - to the defaults specified by the new configs. For a grid with persistence
     * enabled, that reset is itself persisted, discarding any state the user had saved. Use
     * {@link setColumnState}, {@link updateColumnState}, or {@link setColumnGroupState} to change
     * how the *existing* columns are displayed.
     */
    @action
    setColumns(colConfigs: ColumnOrGroupSpec[]) {
        colConfigs = this.enhanceColConfigsFromStore(colConfigs);

        const columns = compact(colConfigs.map(c => this.buildColumn(c)));
        this.validateColumns(columns);

        this.columns = columns;

        // Ag-grid will recycle state below -- reactions forced by ref change below guarantee sync
        this.columnState = this.getLeafColumns().map(it => this.getDefaultStateForColumn(it));
        this.columnGroupState = this.getColumnGroups().map(it => this.getDefaultStateForGroup(it));
    }

    /**
     * Replace the current column state wholesale with the state provided.
     *
     * Note that any columns missing from `colState` will be restored to their in-code default
     * state, or hidden if `opts.hideNewColumns` is set - this method does not patch the existing
     * state. Use {@link updateColumnState} to apply targeted changes to particular columns.
     */
    @action
    setColumnState(colState: ColumnState[], opts?: ColumnStateOptions) {
        this.columnState = this.cleanColumnState(colState, opts);
    }

    /**
     * Replace the current column group expand/collapse state with the state provided. Groups missing
     * from `groupState` fall back to their configured `collapsed` state, so an empty array restores
     * every group to its default.
     */
    @action
    setColumnGroupState(groupState: ColumnGroupState[]) {
        this.columnGroupState = this.cleanColumnGroupState(groupState);
    }

    /** Expand or collapse a single ColumnGroup. No-op if the groupId does not resolve to a group. */
    @action
    setColumnGroupExpanded(groupId: string, expanded: boolean) {
        this.columnGroupState = this.columnGroupState.map(it =>
            it.groupId === groupId ? {...it, expanded} : it
        );
    }

    /**
     * Is the given ColumnGroup currently expanded? Returns false if the groupId does not resolve to
     * a group in this grid.
     */
    isColumnGroupExpanded(groupId: string): boolean {
        return find(this.columnGroupState, {groupId})?.expanded ?? false;
    }

    /** @internal */
    @action
    noteAgColumnGroupStateChanged(agGroupState: Array<{groupId: string; open: boolean}>) {
        const expandedById = new Map(agGroupState.map(it => [it.groupId, it.open]));

        // Patch only the groups ag-Grid reported, leaving the rest as they are: its report also
        // covers the padding groups it mints to balance headers, which this model knows nothing
        // about, and rebuilding from it would reset anything it happened to leave out.
        const groupState = this.columnGroupState.map(it =>
            expandedById.has(it.groupId) ? {...it, expanded: expandedById.get(it.groupId)} : it
        );

        if (!equal(this.columnGroupState, groupState)) {
            this.columnGroupState = groupState;
        }
    }

    showColChooser() {
        this.colChooserModel?.open();
    }

    noteAgColumnStateChanged(agColState: AgColumnState[]) {
        const colStateChanges: Partial<ColumnState>[] = agColState.map(
            ({colId, width, hide, pinned}) => {
                const col = this.getColumn(colId);
                if (!col) return null;
                return {
                    colId,
                    pinned: isBoolean(pinned) ? (pinned ? 'left' : null) : pinned,
                    hidden: this.isColumnHiddenByGrouping(colId) ? null : !!hide,
                    width: col.flex ? undefined : width
                };
            }
        );

        pull(colStateChanges, null);
        this.updateColumnState(colStateChanges);
    }

    @action
    setExpandState(expandState) {
        this.agGridModel.setExpandState(expandState);
        this.noteAgExpandStateChange();
    }

    @action
    noteAgExpandStateChange() {
        const agModelState = this.agGridModel.getExpandState();

        if (!equal(this.expandState, agModelState)) {
            this.expandState = deepFreeze(agModelState);
        }
    }

    noteAgSelectionStateChanged() {
        const {selModel, agGridModel, isReady} = this;

        // Check required as we may be receiving stale message after unmounting
        if (isReady) {
            selModel.select(agGridModel.agApi.getSelectedRows().map(r => r.id));
        }
    }

    noteColumnManuallySized(colId, width) {
        const col = this.getColumn(colId);
        if (!width || !col || col.flex) return;
        const colStateChanges = [{colId, width, manuallySized: true}];
        this.updateColumnState(colStateChanges);
    }

    /**
     * This method will update the current column definition if it has changed.
     * Throws an exception if any of the columns provided in colStateChanges are not
     * present in the current column list.
     *
     * Note: Column ordering is determined by the individual (leaf-level) columns in state.
     * This means that if a column has been redefined to a new column group, that entire group may
     * be moved to a new index.
     *
     * @param colStateChanges - changes to apply to the columns. If all leaf
     *     columns are represented in these changes then the sort order will be applied as well.
     */
    @action
    updateColumnState(colStateChanges: Partial<ColumnState>[]): void {
        if (isEmpty(colStateChanges)) return;

        let columnState = cloneDeep(this.columnState);
        const stateById = new Map(columnState.map(it => [it.colId, it]));

        throwIf(
            colStateChanges.some(({colId}) => !stateById.has(colId)),
            'Invalid columns detected in column changes!'
        );

        // 1) Update any width, visibility or pinned changes
        colStateChanges.forEach(change => {
            const col = stateById.get(change.colId);

            if (!isNil(change.width)) col.width = change.width;
            if (!isNil(change.hidden)) col.hidden = change.hidden;
            if (!isUndefined(change.pinned)) col.pinned = change.pinned;
            if (!isNil(change.manuallySized)) col.manuallySized = change.manuallySized;
        });

        // 2) If the changes provided is a full list of leaf columns, synchronize the sort order
        if (colStateChanges.length === this.leafColumnMap.size) {
            columnState = colStateChanges.map(c => stateById.get(c.colId));
        }

        if (!equal(this.columnState, columnState)) {
            this.columnState = columnState;
        }
    }

    getColumn(colId: string): Column {
        return this.leafColumnMap.get(colId) ?? null;
    }

    /**
     * @returns the current GridSorter for the given column, or null if it is not sorted.
     * Optimized for hot loops, should be a search in a collection of 1-3.
     */
    getSorter(colId: string): GridSorter {
        for (const it of this.sortBy) {
            if (it.colId === colId) return it;
        }
        return null;
    }

    getColumnGroup(groupId: string): ColumnGroup {
        return this.findColumnGroup(this.columns, groupId);
    }

    /**
     * True if the given leaf-level column is configured to allow the user to hide it (i.e. its
     * `hideable` flag). Returns false if the colId does not resolve to a column.
     */
    isColumnHideable(colId: string): boolean {
        return this.getColumn(colId)?.hideable ?? false;
    }

    /**
     * True if the given leaf-level column is configured to allow the user to reorder it (i.e. its
     * `movable` flag). Returns false if the colId does not resolve to a column.
     */
    isColumnMovable(colId: string): boolean {
        return this.getColumn(colId)?.movable ?? false;
    }

    /** Return all leaf-level columns - i.e. excluding column groups. */
    getLeafColumns(): Column[] {
        return this.gatherLeaves(this.columns);
    }

    /** Return all leaf-level column ids - i.e. excluding column groups. */
    getLeafColumnIds(): string[] {
        return this.getLeafColumns().map(col => col.colId);
    }

    /** Return all ColumnGroups in this grid, outermost first, including nested groups. */
    getColumnGroups(): ColumnGroup[] {
        return this.gatherGroups(this.columns);
    }

    /** Return all currently-visible leaf-level columns. */
    getVisibleLeafColumns(): Column[] {
        return this.getLeafColumns().filter(it => this.isColumnVisible(it.colId));
    }

    /**
     * Determine whether or not a given leaf-level column is currently visible.
     *
     * Call this method instead of inspecting the `hidden` property on the Column itself, as that
     * property is not updated with state changes.
     */
    isColumnVisible(colId: string): boolean {
        const state = this.getStateForColumn(colId);
        return state ? !state.hidden : false;
    }

    /**
     * True if ag-Grid is hiding this column because the grid is grouped by it. Hoist leaves the
     * visibility of such a column to ag-Grid, keeping its own `hidden` state for after ungrouping.
     * @internal
     */
    isColumnHiddenByGrouping(colId: string): boolean {
        const {agApi} = this;
        if (!agApi || !this.groupBy.includes(colId)) return false;

        const suppress = agApi.getGridOption('suppressGroupChangesColumnVisibility');
        return suppress !== true && suppress !== 'suppressHideOnGroup';
    }

    setColumnVisible(colId: string, visible: boolean) {
        this.updateColumnState([{colId, hidden: !visible}]);
    }

    showColumn(colId: string) {
        this.setColumnVisible(colId, true);
    }

    hideColumn(colId: string) {
        this.setColumnVisible(colId, false);
    }

    setColumnGroupVisible(groupId: string, visible: boolean) {
        this.updateColumnState(
            this.getColumnGroup(groupId)
                .getLeafColumns()
                .map(({colId}) => ({colId, hidden: !visible}))
        );
    }

    showColumnGroup(groupId: string) {
        this.setColumnGroupVisible(groupId, true);
    }

    hideColumnGroup(groupId: string) {
        this.setColumnGroupVisible(groupId, false);
    }

    /**
     * Determine if a leaf-level column is currently pinned.
     *
     * Call this method instead of inspecting the `pinned` property on the Column itself, as that
     * property is not updated with state changes.
     */
    getColumnPinned(colId: string): HSide {
        const state = this.getStateForColumn(colId);
        return state ? state.pinned : null;
    }

    /** Return matching leaf-level Column object from the provided collection. */
    findColumn(cols: ColumnOrGroup[], colId: string): Column {
        for (let col of cols) {
            if (col instanceof ColumnGroup) {
                const ret = this.findColumn(col.children, colId);
                if (ret) return ret;
            } else {
                if (col.colId === colId) return col;
            }
        }
        return null;
    }

    /** Return matching ColumnGroup from the provided collection. */
    findColumnGroup(cols: ColumnOrGroup[], groupId: string): ColumnGroup {
        for (let col of cols) {
            if (col instanceof ColumnGroup) {
                if (col.groupId === groupId) return col;
                const ret = this.findColumnGroup(col.children, groupId);
                if (ret) return ret;
            }
        }
        return null;
    }

    /**
     * Return the current state object representation for the given colId.
     *
     * Note that column state updates do not write changes back to the original Column object (as
     * held in this model's `columns` collection), so this method should be called whenever the
     * current value of any state-tracked property is required.
     */
    getStateForColumn(colId: string): ColumnState {
        return this.columnState.find(it => it.colId === colId) ?? null;
    }

    /**
     * Autosize columns to fit their contents.
     *
     * This method will ignore columns with a flex value or with `autosizable: false`. Hidden
     * columns are also ignored unless {@link GridAutosizeOptions.includeHiddenColumns} has been
     * set to true.
     *
     * @param overrideOpts - optional overrides of this model's {@link GridAutosizeOptions}.
     */
    async autosizeAsync(overrideOpts: Omit<GridAutosizeOptions, 'mode'> = {}) {
        const {columns, ...options}: GridAutosizeOptions = {
            ...this.autosizeOptions,
            ...overrideOpts
        };

        if (options.mode === 'disabled') {
            return;
        }

        // 1) Pre-process columns to be operated on
        if (columns) options.fillMode = 'none'; // Fill makes sense only for the entire set.

        let colIds: string[],
            includeColFn = (_: Column) => true;
        if (isFunction(columns)) {
            includeColFn = columns as (col: Column) => boolean;
            colIds = this.columnState.map(it => it.colId);
        } else {
            colIds = columns ? castArray(columns) : this.columnState.map(it => it.colId);
        }

        colIds = colIds.filter(id => {
            if (!options.includeHiddenColumns && !this.isColumnVisible(id)) return false;
            const col = this.getColumn(id);
            return col && col.autosizable && !col.flex && includeColFn(col);
        });

        if (isEmpty(colIds)) return;

        await this.autosizeColsInternalAsync(colIds, options).linkTo(this.autosizeTask);
    }

    /**
     * Begin an inline editing session.
     * @param opts - options controlling which record/column to edit.
     */
    async beginEditAsync(opts: BeginEditAsyncOptions = {}) {
        const {record, colId} = opts;
        await this.whenReadyAsync();
        if (!this.isReady) return;

        const {store, agGridModel, agApi, selectedRecords} = this;

        let recToEdit;
        if (!isNil(record)) {
            // Normalize specified record, if any - note a StoreId may be 0, so check for nil.
            recToEdit = record instanceof StoreRecord ? record : store.getById(record);
        } else {
            if (!isEmpty(selectedRecords)) {
                // Or use first selected record, if any.
                recToEdit = selectedRecords[0];
            } else {
                // Or use the first record overall.
                const firstRowId = agGridModel.getFirstSelectableRowNode()?.data.id;
                recToEdit = store.getById(firstRowId);
            }
        }

        const rowIndex = agApi.getRowNode(recToEdit?.agId)?.rowIndex;
        if (isNil(rowIndex) || rowIndex < 0) {
            this.logWarn(
                'Unable to start editing',
                !isNil(record) ? 'specified record not found' : 'no records found'
            );
            return;
        }

        let colToEdit;
        if (colId) {
            // Ensure specified column is editable for recToEdit.
            const col = this.getColumn(colId);
            colToEdit = col?.isEditableForRecord(recToEdit) ? col : null;
        } else {
            // Or find the first editable col in the grid.
            colToEdit = this.getVisibleLeafColumns().find(column => {
                return column.isEditableForRecord(recToEdit);
            });
        }

        if (!colToEdit) {
            this.logWarn(
                'Unable to start editing',
                colId
                    ? `column with colId ${colId} not found, or not editable`
                    : 'no editable columns found'
            );
            return;
        }

        // Focus the cell before starting the editor - ag-Grid's `startEditingCell` opens the
        // editor but does not move browser focus, so an edit begun from outside the grid (e.g. a
        // toolbar button) would otherwise leave focus behind and require a click to type.
        const colKey = colToEdit.colId;
        agApi.setFocusedCell(rowIndex, colKey);
        agApi.startEditingCell({rowIndex, colKey});
    }

    /**
     * Stop an inline editing session, if one is in-progress.
     * @param dropPendingChanges - true to cancel current edit without saving pending
     *      changes in the active editor(s) to the backing StoreRecord.
     */
    async endEditAsync(dropPendingChanges: boolean = false) {
        await this.whenReadyAsync();
        if (!this.isReady) return;

        this.agApi.stopEditing(dropPendingChanges);
    }

    /** @internal */
    @action
    onCellEditingStarted = (e: CellEditingStartedEvent) => {
        this.editingCell = {colId: e.column.getColId(), rowIndex: e.rowIndex};
    };

    /** @internal*/
    @action
    onCellEditingStopped = (e: CellEditingStoppedEvent) => {
        const origCell = this.editingCell;
        this.editingCell = null;
        const {agApi} = this,
            focusedCell = agApi.getFocusedCell();

        // If the rowIndex has moved since we started edit, sorting might have caused the wrong row
        // to be focused.  In this (rare) case, just conservatively keep focus on what was edited
        if (
            origCell &&
            focusedCell &&
            !isUndefined(e.rowIndex) &&
            origCell.rowIndex != e.rowIndex &&
            focusedCell.rowIndex != e.rowIndex
        ) {
            agApi.setFocusedCell(e.rowIndex, origCell.colId);
        }
    };

    /**
     * Returns true as soon as the underlying agGridModel is ready, waiting a limited period
     * of time if needed to allow the component to initialize. Returns false if grid not ready
     * by end of timeout to ensure caller does not wait forever (if e.g. grid is not mounted).
     * TODO - see https://github.com/xh/hoist-react/issues/2551 and note that calls to this method
     *   within this class re-check `isReady` directly. We have observed this method returning
     *   to its caller as true when the ag-grid/API has in fact dismounted and is no longer ready.
     *
     * This method also waits for all current (filtered) Store data to be applied to the
     * underlying ag-Grid - data changes apply in their own macrotask - and introduces a minimal
     * delay for all calls.
     *
     * @param timeout - timeout in ms
     */
    async whenReadyAsync(timeout: number = 3 * SECONDS): Promise<boolean> {
        try {
            await when(() => this.isReady && this.isDataSynced, {timeout});
        } catch (ignored) {
            this.logDebug(`Grid not ready with data applied after waiting ${timeout}ms`);
        }
        await wait();

        return this.isReady;
    }

    /** True when the Store's current data has been fully applied to ag-Grid. */
    get isDataSynced(): boolean {
        return this._syncedRs === this.store._filtered;
    }

    /**
     * Sorts ungrouped items to the bottom.
     */
    defaultGroupSortFn = (a: string, b: string): number => {
        a = a ?? '';
        b = b ?? '';
        if (a === b) return 0;
        if (a === '') return 1;
        if (b === '') return -1;
        return a.localeCompare(b);
    };

    //-----------------------
    // Implementation
    //-----------------------
    private buildColumn(config: ColumnOrGroupSpec, borderedGroup?: ColumnGroupSpec): ColumnOrGroup {
        if (this.colDefaults && !this.isGroupSpec(config)) {
            config = this.withColDefaults(config, this.colDefaults);
        }

        const omit = executeIfFunction(config.omit);
        if (omit) return null;

        if (this.isGroupSpec(config)) {
            if (config.borders !== false) borderedGroup = config;
            const children = compact(config.children.map(c => this.buildColumn(c, borderedGroup)));
            return !isEmpty(children) ? new ColumnGroup(config, this, children) : null;
        }

        if (borderedGroup) {
            config = this.enhanceConfigWithGroupBorders(config, borderedGroup);
        }

        return new Column(config, this);
    }

    private withColDefaults(
        config: Partial<ColumnSpec>,
        defaults: Partial<ColumnSpec>
    ): Partial<ColumnSpec> {
        // A config's own tooltip, renderer, text renderer or format blocks the default, and is
        // never deep-merged with it.
        const {tooltip, renderer, textRenderer, format} = config ?? {};
        if (tooltip || renderer || textRenderer || format) {
            defaults = {...defaults};
            if (tooltip) defaults.tooltip = null;
            if (renderer || textRenderer || format) {
                defaults.renderer = defaults.textRenderer = defaults.format = null;
            }
        }
        return defaultsDeep({}, config, defaults);
    }

    @sharePendingPromise
    private async autosizeColsInternalAsync(
        colIds: string[],
        options: Omit<GridAutosizeOptions, 'columns'>
    ) {
        await this.whenReadyAsync();
        if (!this.isReady) return;

        const {agApi} = this,
            {showMask} = options;

        if (showMask) {
            agApi.updateGridOptions({loading: true});
        }

        try {
            await XH.gridAutosizeService.autosizeAsync(this, colIds, options);
        } finally {
            if (showMask) {
                await wait();
                agApi.updateGridOptions({loading: false});
            }
        }
    }

    private gatherLeaves(columns: ColumnOrGroup[], leaves: Column[] = []): Column[] {
        columns.forEach(col => {
            if (col instanceof ColumnGroup) {
                this.gatherLeaves(col.children, leaves);
            } else {
                leaves.push(col);
            }
        });

        return leaves;
    }

    private gatherGroups(columns: ColumnOrGroup[], groups: ColumnGroup[] = []): ColumnGroup[] {
        columns.forEach(col => {
            if (col instanceof ColumnGroup) {
                groups.push(col);
                this.gatherGroups(col.children, groups);
            }
        });

        return groups;
    }

    private collectIds(cols: ColumnOrGroup[], ids: string[] = []) {
        cols.forEach(col => {
            if (col instanceof Column) {
                ids.push(col.colId);
            } else {
                ids.push(col.groupId);
                this.collectIds(col.children, ids);
            }
        });
        return ids;
    }

    // Export the formatted text, but keep numbers raw for Excel, which types each cell from the
    // value returned here.
    // Store fields and column configs have a tricky bi-directional relationship in GridModel,
    // both for historical reasons and developer convenience.
    //
    // Strategically, we wish to centralize more field-wise configuration at the `data/Field` level,
    // so it can be better re-used across Hoist APIs such as `Filter` and `FormModel`. However for
    // convenience, a `GridModel.store` config can also be very minimal (or non-existent), and
    // in this case GridModel should work out the required Store fields from column definitions.
    private parseAndSetColumnsAndStore(
        colConfigs: ColumnOrGroupSpec[],
        storeOrConfig: Store | StoreConfig = {}
    ) {
        // Enhance colConfigs with field-level metadata provided by store, if any.
        colConfigs = this.enhanceColConfigsFromStore(colConfigs, storeOrConfig);

        // Create and set columns with (possibly) enhanced configs.
        this.setColumns(colConfigs);

        // Set or create Store as needed.
        let store: Store;
        if (storeOrConfig instanceof Store) {
            store = storeOrConfig;
        } else {
            storeOrConfig = this.enhanceStoreConfigFromColumns(storeOrConfig);
            store = new Store({
                xhName: this.childXhName('store'),
                loadTreeData: this.treeMode,
                ...storeOrConfig
            });
            store.xhImpl = this.xhImpl;
            this.markManaged(store);
        }

        this.store = store;
    }

    private validateColumns(cols: ColumnOrGroup[]) {
        if (isEmpty(cols)) return;

        const ids = this.collectIds(cols);
        const nonUnique = ids.filter((item, index) => ids.indexOf(item) !== index);

        if (!isEmpty(nonUnique)) {
            const msg =
                `Non-unique ids: [${nonUnique}] ` +
                "Use 'ColumnSpec'/'ColumnGroupSpec' configs to resolve a unique ID for each column/group.";
            throw XH.exception(msg);
        }

        const treeCols = this.gatherLeaves(cols).filter(it => it.isTreeColumn);
        warnIf(
            this.treeMode && treeCols.length != 1,
            'Grids in treeMode should include exactly one column with isTreeColumn:true.'
        );
    }

    /**
     * Normalize group state against the current columns: drop groups no longer defined, add any
     * missing at their default, and order by the group tree so that state read back from ag-Grid
     * compares equal to state this model produced.
     */
    private cleanColumnGroupState(groupState: ColumnGroupState[]): ColumnGroupState[] {
        if (!isArray(groupState)) groupState = [];
        const expandedById = new Map(groupState.map(it => [it.groupId, it.expanded]));
        return this.getColumnGroups().map(group =>
            expandedById.has(group.groupId)
                ? {groupId: group.groupId, expanded: expandedById.get(group.groupId)}
                : this.getDefaultStateForGroup(group)
        );
    }

    private cleanColumnState(columnState, opts?: ColumnStateOptions) {
        const gridCols = this.getLeafColumns();

        // REMOVE any state columns that are no longer found in the grid. These were likely saved
        // under a prior release of the app and have since been removed from the code. Also
        // REMOVE any repeated columns, keeping the first.
        let ret = uniqBy<any>(
            columnState.filter(({colId}) => this.getColumn(colId)),
            'colId'
        );

        // ADD any grid columns that are not found in state. These are newly added to the code.
        // Insert these columns in position based on the index at which they are defined.
        const retColIds = new Set(ret.map(s => s.colId));
        gridCols.forEach((col, idx) => {
            if (!retColIds.has(col.colId)) {
                const state = this.getDefaultStateForColumn(col);

                // Hide new columns if so requested - but never those the app requires to be shown,
                // or that a user could not restore for themselves via the column chooser.
                if (opts?.hideNewColumns && col.hideable && !col.excludeFromChooser) {
                    state.hidden = true;
                }

                ret.splice(idx, 0, state);
            }
        });

        ret = ret.map(state => {
            const col = this.getColumn(state.colId);

            // Remove the width from any non-resizable column - we don't want to track those widths as
            // they are set programmatically (e.g. fixed / action columns), and saved state should not
            // conflict with any code-level updates to their widths.
            if (!col.resizable || !state.manuallySized) state = omit(state, 'width');
            state = {...state, manuallySized: state.manuallySized ?? false};

            // Remove all metadata other than the id and the hidden state from hidden columns, to save
            // on space when storing user configs with large amounts of hidden fields.
            if (state.hidden) state = pick(state, 'colId', 'hidden');

            return state;
        });

        return ret;
    }

    // Selectively enhance raw column configs with field-level metadata from store.fields and/or
    // field config partials provided by the column configs themselves.
    private enhanceColConfigsFromStore(
        colConfigs: ColumnOrGroupSpec[],
        storeOrConfig?: Store | StoreConfig
    ): ColumnOrGroupSpec[] {
        const store = storeOrConfig || this.store,
            storeFieldsByName: Record<string, Field | FieldSpec> = {};

        // Extract field definitions in all supported forms: pull Field instances/configs from
        // storeFields first...
        store?.fields?.forEach(sf => {
            if (sf && !isString(sf)) {
                storeFieldsByName[sf.name] = sf;
            }
        });

        return this.enhanceColConfigs(colConfigs, storeFieldsByName);
    }

    // Store fields are resolved once and shared across the recursion.
    private enhanceColConfigs(
        colConfigs: ColumnOrGroupSpec[],
        storeFieldsByName: Record<string, Field | FieldSpec>
    ): ColumnOrGroupSpec[] {
        // Col-level `field` configs stay scoped to their own level; copy-on-write so the common
        // case shares the store's map.
        let fieldsByName = storeFieldsByName;
        colConfigs.forEach(cc => {
            if (
                isColumnSpec(cc) &&
                cc.field &&
                !isString(cc.field) &&
                !fieldsByName[cc.field.name]
            ) {
                if (fieldsByName === storeFieldsByName) fieldsByName = {...storeFieldsByName};
                fieldsByName[cc.field.name] = cc.field;
            }
        });

        if (isEmpty(fieldsByName)) return colConfigs;

        const numTypes = ['int', 'number'],
            dateTypes = ['date', 'localDate'];

        return colConfigs.map(col => {
            // Recurse into children for column groups
            if (!isColumnSpec(col)) {
                return {
                    ...col,
                    children: this.enhanceColConfigs(col.children, storeFieldsByName)
                };
            }

            const colFieldName = getFieldName(col.field),
                field = fieldsByName[colFieldName];

            if (!field) return col;

            const {displayName, shortDisplayName, description, type} = field,
                isNum = numTypes.includes(type),
                isDate = dateTypes.includes(type),
                align = isNum ? 'right' : undefined,
                sortingOrder = col.absSort
                    ? Column.ABS_DESC_FIRST
                    : isNum || isDate
                      ? Column.DESC_FIRST
                      : Column.ASC_FIRST;

            // A column that names itself keeps that name. Otherwise its header takes the field's
            // short name, and its export the full one.
            const shortName =
                col.displayName == null &&
                col.headerName === undefined &&
                shortDisplayName != null &&
                shortDisplayName !== displayName
                    ? {headerName: shortDisplayName, exportName: displayName}
                    : null;

            // TODO: Set the editor based on field type
            return {
                displayName,
                description,
                sortingOrder,
                align,
                ...shortName,
                ...col
            };
        });
    }

    // Ensure store config has a complete set of fields for all configured columns. Note this
    // requires columns to have been constructed and set, and will only work with a raw store
    // config object, not an instance.
    private enhanceStoreConfigFromColumns(storeConfig: StoreConfig) {
        const fields = storeConfig.fields ?? [],
            storeFieldNames = fields.map(it => getFieldName(it)),
            leafColsByFieldName = this.leafColsByFieldName();

        const newFields: FieldSpec[] = [];
        forEach(leafColsByFieldName, (col, name) => {
            if (name !== 'id' && !storeFieldNames.includes(name)) {
                newFields.push({displayName: col.displayName, ...col.fieldSpec, name});
            }
        });

        return isEmpty(newFields)
            ? storeConfig
            : {...storeConfig, fields: [...fields, ...newFields]};
    }

    private leafColsByFieldName(): Record<string, Column> {
        const ret = {};
        this.getLeafColumns().forEach(col => {
            let {fieldPath} = col;
            if (isNil(fieldPath)) return;

            // Field name for dot-separated column fields should just be the root of the field path
            const fieldName = isArray(fieldPath) ? fieldPath[0] : fieldPath;

            // Take *first* column with this field name, for the purposes of defining field.
            if (!ret[fieldName]) {
                ret[fieldName] = col;
            }
        });
        return ret;
    }

    private parseSizingMode(v: SizingMode): SizingMode {
        const useGlobalSizingMode = !v,
            sizingMode = useGlobalSizingMode ? XH.sizingMode : v;

        // Bind this model's sizing mode with the global sizing mode
        if (useGlobalSizingMode) {
            this.addReaction({
                track: () => XH.sizingMode,
                run: mode => this.setSizingMode(mode)
            });
        }

        return sizingMode;
    }

    private parseSelModel(selModel: GridConfig['selModel']): StoreSelectionModel {
        // Return actual instance directly.
        if (selModel instanceof StoreSelectionModel) {
            return selModel;
        }

        // Default unspecified based on platform, treat explicit null as disabled.
        if (selModel === undefined) {
            selModel = XH.isMobileApp ? 'disabled' : 'single';
        } else if (selModel === null) {
            selModel = 'disabled';
        }

        // Strings specify the mode.
        if (isString(selModel)) {
            selModel = {mode: selModel};
        }

        return this.markManaged(
            new StoreSelectionModel({
                xhName: this.childXhName('selModel'),
                ...selModel,
                store: this.store,
                xhImpl: true
            })
        );
    }

    private parseCellSelectionModel(cellSelectionModel: boolean): GridCellSelectionModel {
        if (!cellSelectionModel) return null;
        if (XH.isMobileApp) {
            this.logWarn(
                'GridConfig.cellSelectionModel is not supported on mobile and will be ignored.'
            );
            return null;
        }
        if (this.selModel.mode === 'multiple') {
            this.logWarn(
                "GridConfig.cellSelectionModel is not supported with selModel mode 'multiple' and will be ignored."
            );
            return null;
        }
        return new GridCellSelectionModel(this);
    }

    private parseFilterModel(filterModel: GridConfig['filterModel']) {
        if (XH.isMobileApp || !filterModel) return null;

        filterModel = filterModel === true ? {} : filterModel;
        return new GridFilterModel(
            {xhName: this.childXhName('filterModel'), bind: this.store, ...filterModel},
            this
        );
    }

    private parseExperimental(experimental: GridExperimentalFlags) {
        return {
            ...XH.getConf('xhGridExperimental', {}),
            ...experimental
        };
    }

    private parseContextMenu(spec: GridConfig['contextMenu']): GridContextMenuSpec {
        return spec === false ? [] : withDefault(spec, GridModel.defaults.contextMenu);
    }

    /** A grid with no context menu gets no header menu either, unless one is set explicitly. */
    private parseHeaderContextMenu(
        spec: GridConfig['headerContextMenu'],
        contextMenu: GridConfig['contextMenu']
    ): GridHeaderContextMenuSpec {
        if (spec === false) return [];
        const dflt =
            contextMenu === false || contextMenu === null
                ? []
                : GridModel.defaults.headerContextMenu;
        return withDefault(spec, dflt);
    }

    private parseChooserModel(chooserModel: GridConfig['colChooserModel']): IColChooserModel {
        if (!chooserModel) return null;

        const config: ColChooserConfig =
            chooserModel === true
                ? {mode: 'modal'}
                : isString(chooserModel)
                  ? {mode: chooserModel}
                  : chooserModel;

        const isDocked = config.mode === 'docked';
        throwIf(
            isDocked && XH.isMobileApp,
            "ColChooser `mode: 'docked'` is not supported on mobile - use the default 'modal'."
        );

        const modelClass = XH.isMobileApp
            ? MobileColChooserModel
            : isDocked
              ? DesktopDockedColChooserModel
              : DesktopModalColChooserModel;

        const ret = this.markManaged(new modelClass({...config, gridModel: this}));
        ret.xhName = this.childXhName('colChooserModel');
        return ret;
    }

    private isGroupSpec(col: ColumnOrGroupSpec): col is ColumnGroupSpec {
        return 'children' in col;
    }

    private readonly LEFT_BORDER_CLASS = 'xh-cell--group-border-left';
    private readonly RIGHT_BORDER_CLASS = 'xh-cell--group-border-right';

    private enhanceConfigWithGroupBorders(config: ColumnSpec, group: ColumnGroupSpec): ColumnSpec {
        return {
            ...config,
            cellClassRules: {
                ...config.cellClassRules,
                [this.LEFT_BORDER_CLASS]: this.createGroupBorderFn('left', group),
                [this.RIGHT_BORDER_CLASS]: this.createGroupBorderFn('right', group)
            }
        };
    }

    private createGroupBorderFn(
        side: 'left' | 'right',
        group: ColumnGroupSpec
    ): ColumnCellClassRuleFn {
        return ({api, column, ...ctx}) => {
            if (!api || !column) return false;

            // Don't render a left-border if col is first or if prev col already has right-border
            if (side === 'left') {
                const prevCol = api.getDisplayedColBefore(column);

                if (!prevCol) return false;

                const prevColDef = prevCol.getColDef(),
                    prevRule = prevColDef.cellClassRules[this.RIGHT_BORDER_CLASS];
                if (
                    isFunction(prevRule) &&
                    prevRule({
                        ...ctx,
                        api,
                        colDef: prevColDef,
                        column: prevCol
                    })
                ) {
                    return false;
                }
            }

            // Walk up parent groups to find "bordered" group. Return true if on relevant edge.
            const getter = side === 'left' ? first : last;
            for (let parent = column?.getParent(); parent; parent = parent.getParent()) {
                if (
                    group.groupId === parent.getGroupId() &&
                    getter(parent.getDisplayedLeafColumns()) === column
                ) {
                    return true;
                }
            }
        };
    }

    private getDefaultStateForColumn(column: Column): ColumnState {
        return {
            ...pick(column, ['colId', 'width', 'hidden', 'pinned']),
            // If not in managed auto-size mode, treat in-code column widths as manuallySized so
            // widths are not omitted from persistableColumnState. This is important because
            // PersistanceProvider.getPersistableState() expects a complete snapshot of initial
            // state in order to detect changes and restore initial state correctly.
            // See https://github.com/xh/hoist-react/issues/4102.
            manuallySized: !!(column.width && this.autosizeOptions.mode !== 'managed')
        };
    }

    private getDefaultStateForGroup(group: ColumnGroup): ColumnGroupState {
        return {groupId: group.groupId, expanded: !group.collapsed};
    }
}

/** Options for {@link GridModel.beginEditAsync}. */
export interface BeginEditAsyncOptions {
    /** StoreRecord/ID to edit. If unspecified, the first selected StoreRecord
     *  will be used, if any, or the first overall StoreRecord in the grid. */
    record?: StoreRecordOrId;
    /** ID of column on which to start editing. If unspecified, the first
     *  editable column will be used. */
    colId?: string;
}
