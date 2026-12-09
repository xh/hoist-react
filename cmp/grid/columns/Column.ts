/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {div, li, span, ul} from '@xh/hoist/cmp/layout';
import type {HAlign, HSide, Intent, PlainObject, Some, Thunkable} from '@xh/hoist/core';
import {XH} from '@xh/hoist/core';
import type {
    CubeFieldSpec,
    FieldSpec,
    RecordAction,
    RecordActionSpec,
    ValidationResult,
    ValidationSeverity
} from '@xh/hoist/data';
import {genDisplayName, maxSeverity, StoreRecord} from '@xh/hoist/data';
import type {FormatRef} from '@xh/hoist/format';
import {formatRegistry} from '@xh/hoist/format/impl/FormatRegistry';
import {computeOnce, logDebug, logWarn, throwIf, warnIf, withDefault} from '@xh/hoist/utils/js';
import {
    castArray,
    clone,
    get,
    groupBy,
    isArray,
    isEmpty,
    isFinite,
    isFunction,
    isNil,
    isNumber,
    isPlainObject,
    isString,
    keysIn,
    toString
} from 'lodash';
import type {CSSProperties, FunctionComponent, ReactElement, ReactNode} from 'react';
import {createElement, forwardRef, isValidElement, useLayoutEffect, useRef} from 'react';
import type {GridModel} from '../GridModel';
import {GridSorter} from '../GridSorter';
import {headerTooltipComponent} from '../impl/HeaderTooltip';
import {getAgHeaderClassFn, withErrorCell} from '../impl/Utils';
import {maybeSuggestFormat} from '../impl/SuggestFormat';
import type {
    ColumnCellClassFn,
    ColumnCellClassRuleFn,
    ColumnCellStyleFn,
    ColumnCellFlagFn,
    ColumnComparator,
    ColumnEditableFn,
    ColumnEditorFn,
    ColumnEditorProps,
    ColumnExcelFormatFn,
    ColumnExportValueFn,
    ColumnGetValueFn,
    ColumnGroupShowMode,
    ColumnHeaderClassFn,
    ColumnHeaderNameFn,
    ColumnRenderer,
    ColumnTextRenderer,
    ColumnSetValueFn,
    ColumnSortSpec,
    ColumnSortValueFn,
    ColumnTooltipFn
} from '../Types';
import {toAgColumnGroupShow} from '../Types';
import {ExcelFormat} from '../enums/ExcelFormat';
import type {
    CellClassParams,
    ColDef,
    ICellRendererParams,
    ITooltipParams,
    ValueFormatterParams,
    ValueGetterParams,
    ValueSetterParams,
    CustomCellEditorProps,
    CellClickedEvent
} from '@xh/hoist/kit/ag-grid';

/**
 * Configuration object for defining a {@link Column} within a {@link GridModel}.
 *
 * Passed as plain objects in the `columns` array of a {@link GridConfig}. Each spec must
 * identify its data via `field` (and/or `colId`). All other properties are optional and
 * have sensible defaults - many are derived from the corresponding {@link Field} definition
 * on the grid's store when available (e.g. `displayName`, `align`, `sortingOrder`).
 *
 * @see Column
 * @see GridModel
 */
export interface ColumnSpec {
    /**
     * Name of data store field to display within the column, or object containing properties
     * for store field.  If object form is used, the provided properties will be used for
     * auto-creating any fields needed on the Grid's store.
     */
    field?: string | FieldSpec | CubeFieldSpec;

    /**
     * Unique identifier for the Column within its grid. Defaults to field name - one of these
     * two properties must be specified.
     */
    colId?: string;

    /**
     * True if this column will host the expand/collapse arrow controls for a hierarchical
     * Tree Grid. For when `GridModel.treeMode` is enabled, one column in that grid should have
     * this flag enabled.
     */
    isTreeColumn?: boolean;

    /**
     * Primary user-facing name for this Column. Sourced from the corresponding data
     * `Field.displayName` from the parent `GridModel.store` config, if available, or defaulted
     * via transform of `field` string config. Used as default value for more specialized
     * `headerName`, `chooserName`, and `exportName` configs. See those configs for additional
     * details and options they support.
     */
    displayName?: string;

    /**
     * Supplementary descriptive text for this Column. Sourced from the corresponding data
     * `Field.description` if available. Shown in the default header tooltip, and used as the
     * default value for `chooserDescription` when that is not explicitly set.
     */
    description?: string;

    /**
     * User-facing text/element displayed in the Column header, or a function to produce the same.
     * Defaulted from the field's `shortDisplayName` unless this Column sets its own `displayName`,
     * then from `displayName`.
     */
    headerName?: ColumnHeaderNameFn | ReactNode;

    /**
     * Tooltip text for grid header. When not set, the header shows a default tooltip with the
     * Column's `displayName` and `description`. Without a description, the default shows only
     * when the header label does not already show the full `displayName` - an abbreviated, icon,
     * or truncated label, but not a blank one. Set to null for no tooltip.
     */
    headerTooltip?: string;

    /**
     * True if this column header will host an icon that steps through expand levels, as per
     * {@link GridModel.cycleExpandLevel}. `Column.isTreeColumn` must be enabled. Defaults to true.
     */
    headerHasExpandCollapse?: boolean;

    /** Horizontal alignment of header contents. Defaults to same as cell alignment. */
    headerAlign?: HAlign;

    /** CSS classes to add to the header. Supports both string values or a function to generate strings.*/
    headerClass?: ColumnHeaderClassFn | Some<string>;

    /**
     * Additional CSS classes to add to each cell in the column. Supports both string values or
     * function to generate.NOTE that, once added, classes will *not* be removed if the data changes.
     * Use `cellClassRules` instead if StoreRecord data can change across refreshes
     */
    cellClass?: ColumnCellClassFn | Some<string>;

    /**
     * CSS class names to functions determining if they should be added or removed from the cell.
     * See Ag-Grid docs on "cell styles" for details.
     */
    cellClassRules?: Record<string, ColumnCellClassRuleFn>;

    /**
     * Inline styles for each cell in the column, or a function of the cell's value to produce them.
     * The grid re-applies them as the cell refreshes, and clears a property a later call leaves
     * out or sets to null. A function that reads other fields of the record needs
     * `rendererIsComplex`, or its styles go stale when only those fields change.
     */
    cellStyle?: CSSProperties | ColumnCellStyleFn;

    /**
     * Render a small triangular flag in the top-right corner of each cell, in the color of the
     * returned Intent - a compact marker for values warranting attention. Return null for no flag.
     * Called per record on every cell refresh and deliberately not cached, so keep it cheap.
     * On an editable column, a cell failing validation shows its validation flag instead.
     */
    cellFlag?: ColumnCellFlagFn;

    /** True to suppress default display of the column.*/
    hidden?: boolean;

    /**
     * Show this column only while its containing {@link ColumnGroup} is 'expanded' or 'collapsed',
     * or 'always' (default) to show it in either state. Ignored for a column with no containing
     * group.
     */
    groupShowMode?: ColumnGroupShowMode;

    /**
     * Flex columns stretch to fill the width of the grid after all columns with a set pixel-width
     * have been sized. If multiple columns have a flex value set, their width will be set in
     * proportion to their flex values. A flex value of `true` is equivalent to 1. Consider pairing
     * a flex setting with min/max pixel widths to avoid your column being squeezed down to the
     * default 50px minimum or stretching so wide that it compromises the overall legibility of
     * the grid.
     */
    flex?: boolean | number;

    /** Default width in pixels.*/
    width?: number;

    /**
     * Minimum width in pixels - grid will block user-driven as well as auto-flex resizing below
     * this value. (Note this is *not* a substitute for width.)
     */
    minWidth?: number;

    /**
     * Maximum width in pixels - grid will block user-driven as well as auto-flex resizing above
     * this value.
     */
    maxWidth?: number;

    /**
     * Row height required by column in pixels - grids can use this to determine an appropriate
     * row height when the column is visible.
     */
    rowHeight?: number;

    /** Horizontal alignment of cell contents. Default is 'left'. */
    align?: HAlign;

    /**
     * The sorting options for this column to be applied by successive clicks on the column header.
     * Specify null to clear the sort on this column.
     */
    sortingOrder?: Array<'asc' | 'desc' | ColumnSortSpec | null>;

    /**
     * True to enable absolute value sorting for this column.  If false (default) absolute value
     * sorts will be ignored when cycling through the sortingOrder.
     */
    absSort?: boolean;

    /**
     * Alternate field name to reference or function to call when producing a value for this column
     * to be sorted by.
     */
    sortValue?: string | ColumnSortValueFn;

    /**
     * Values to match or functions to check to determine if a value should always be sorted
     * to the bottom, regardless of sort order. If more than one entry is provided, values will be
     * sorted according to the order they appear here.
     */
    sortToBottom?: Some<unknown | ((v: unknown) => boolean)>;

    /** Function to compare cell values for sorting.*/
    comparator?: ColumnComparator;

    /** False to prevent user from drag-and-drop resizing. */
    resizable?: boolean;

    /** false to prevent user from sorting on this column. */
    sortable?: boolean;

    /** False to prevent user from drag-and-drop re-ordering. */
    movable?: boolean;

    /**
     * True to enable an Excel-like column header filter menu. Menu option defaults vary based
     * on the underlying Field.type, but include a checkbox-list "values filter" and a custom
     * input filter for more complex queries.
     */
    filterable?: boolean;

    /**
     * False to always show column. Will appear in column chooser but always locked in the
     * displayed collection of columns.
     */
    hideable?: boolean;

    /**
     * Set to true/'left' or 'right' to pin (aka "lock") the column to the side of the grid,
     * ensuring it's visible while horizontally scrolling.
     */
    pinned?: boolean | HSide;

    /**
     * Function returning the display text for each cell value in this Column.
     *
     * ag-Grid writes the text into the cell directly, with no React component per cell - the
     * cheapest cell there is. Prefer it over a `renderer` wherever a string will do. For numbers
     * and dates use the `numberTextRenderer` and `dateTextRenderer` factories from
     * `@xh/hoist/format` and their siblings, or the pre-built column specs (`number`, `date`,
     * `dateTime`, ... from `@xh/hoist/cmp/grid`), which set a `format` with alignment and export
     * formatting. For a format defined as data, set `format` instead.
     *
     * A text renderer may carry `cellClassRules` to style the cell by value, applied beneath the
     * column's own, as a renderer may. Set `rendererIsComplex` if it reads other fields of the
     * record.
     *
     * Autosize, filters, find and ZoneGrid use the text. Copy and exports send the cell's value.
     * Ignored when a `renderer` is set.
     */
    textRenderer?: ColumnTextRenderer;

    /**
     * Function returning a React Element for each cell value in this Column.
     *
     * A renderer makes each cell of the column a React component. Reserve it for cells that need
     * an element (icons, nested layout, inline styles) and use `textRenderer` where a string will do.
     *
     * For number and date formatting with markup options (`withSignGlyph`, styled labels, a
     * `colorSpec` with inline styles), the `numberRenderer` and `dateRenderer` factories from
     * `@xh/hoist/format` accept formatting options and return a reusable renderer function. A
     * `format` with `withSignGlyph`, `labelCls` or `tooltip` resolves to such a renderer.
     *
     * For custom rendering based on record data beyond this column's field, set
     * `rendererIsComplex: true` to ensure cells refresh on any record change.
     *
     * See the grid package README (`cmp/grid/README.md`) for renderer patterns and examples.
     */
    renderer?: ColumnRenderer;

    /**
     * A named format for the cells of this column, as data - e.g. `'millions'` or
     * `{name: 'percent', precision: 1, colorSpec: true}`. See {@link Formats}.
     *
     * The column takes the text renderer of that format with those options, as from
     * `millionsTextRenderer(opts)`, or its renderer if an option needs markup (`withSignGlyph`,
     * `labelCls` or `tooltip`).
     *
     * The pre-built `number` and date column specs set this, so a `format` after the spread
     * replaces theirs - e.g. `{...number, format: 'millions'}`.
     *
     * Resolved once, when the column is created, so register any presets it names at startup.
     * Ignored when a `renderer` or `textRenderer` is set.
     */
    format?: FormatRef;

    /**
     * True if this column's renderer or text renderer relies on more than just the value of the field
     * associated with this column. Set to true to ensure that the cells for this column are
     * updated any time the record is changed, but note this can negatively affect update
     * performance. Default false.
     */
    rendererIsComplex?: boolean;

    /**
     * Set to true to call attention to cell changes by flashing the cell's background color.
     * Each flash restyles the cell on every frame while it fades, so on a grid with frequent
     * updates this can add noticeable rendering cost.
     */
    highlightOnChange?: boolean;

    /**
     * True to display raw value, or tooltip function.
     */
    tooltip?: boolean | ColumnTooltipFn;

    /**
     * Name to display within the column chooser component. Defaults to `displayName`, can be
     * longer / less abbreviated than `headerName` might be.
     */
    chooserName?: string;

    /**
     * Group name for organizing this column within the column chooser's Column Library panel
     * (see {@link ColChooserConfig.columnLibrary}). Not used by the chooser's main list, which
     * groups by actual {@link ColumnGroup} structure instead.
     */
    chooserGroup?: string;

    /**
     * Additional descriptive text to display within the column chooser. Appears when the column
     * is selected within the chooser UI. Defaults from `description` when not explicitly set.
     */
    chooserDescription?: string;

    /**
     * True to hide the column from the column chooser completely. Useful for hiding
     * structural columns the user is not expected to adjust.
     */
    excludeFromChooser?: boolean;

    /**
     * Name to use as a header within a file export. Defaults to `headerName`. Useful when
     * `headerName` contains markup or other characters not suitable for use within an Excel or
     * CSV file header.
     */
    exportName?: string | ColumnHeaderNameFn;

    /**
     * Alternate field name to reference or function to call when producing a value for a file
     * export. {@link GridExportService}
     */
    exportValue?: string | ColumnExportValueFn;

    /** True to drop this column from a file export. */
    excludeFromExport?: boolean;

    /** Structured format string for Excel-based exports, or a function to produce one. {@link ExcelFormat} */
    excelFormat?: string | ColumnExcelFormatFn;

    /**
     * Width in characters for Excel-based exports. Typically used with ExcelFormat.LONG_TEXT to
     * enable text wrapping.
     */
    excelWidth?: number;

    /** Allow autosizing this column.*/
    autosizable?: boolean;

    /** True to include the header width when autosizing. */
    autosizeIncludeHeader?: boolean;

    /** True to always include the width of the sort icon when calculating the header width.*/
    autosizeIncludeHeaderIcons?: boolean;

    /** Minimum width in pixels when autosizing.*/
    autosizeMinWidth?: number;

    /** Maximum width in pixels when autosizing.*/
    autosizeMaxWidth?: number;

    /**
     * Additional pixels to add to the size of each column beyond its absolute minimum. If
     * specified, it will override the value of `GridAutosizeOptions.bufferPx` which is applied
     * to all columns.
     */
    autosizeBufferPx?: number;

    /**
     * True to dynamically grow the row height based on the content of this column's cell.  If
     * true, text will also be set to wrap within cells.
     */
    autoHeight?: boolean;

    /**
     * True to make cells in this column editable, or a function to determine on a
     * record-by-record basis.
     */
    editable?: boolean | ColumnEditableFn;

    /**
     * Cell editor Component or a function to create one. Adding an editor will also install a
     * cellClassRule and tooltip to display the validation state of the cell in question.
     */
    editor?: FunctionComponent<ColumnEditorProps> | ColumnEditorFn;

    /**
     * True if this cell editor should be rendered as a popup over the cell instead of within the
     * actual cell element. Popup editors will have their width set to match the cell by default.
     * Typically used with textarea cell editors.
     */
    editorIsPopup?: boolean;

    /** Function for updating StoreRecord field for this column after inline editing. */
    setValueFn?: ColumnSetValueFn;

    /** Function for getting the column value. */
    getValueFn?: ColumnGetValueFn;

    /**
     * True (default) to enable configuration of field name as a dot-separated path - e.g.
     * `'country.name'` - where the default `getValueFn` will expect the field to be an object and
     * render a nested property.  False to support field names that contain dots *without*
     * triggering this behavior.
     */
    enableDotSeparatedFieldPath?: boolean;

    /** True to skip this column when adding to grid. */
    omit?: Thunkable<boolean>;

    /**
     * Actions to display as clickable buttons in this column. For action columns only.
     */
    actions?: Array<RecordActionSpec | RecordAction>;

    /**
     * For action columns, hide the Buttons for all rows except the currently hovered row. This can
     * be a used to avoid overloading the user's attention with a wall of buttons when there are
     * many rows + multiple actions per row. Defaults to false;
     */
    actionsShowOnHoverOnly?: boolean;

    /**
     * Callback when a cell within this column clicked.
     * See also {@link GridConfig.onCellClicked}, called when any cell within the grid is clicked.
     */
    onCellClicked?: (e: CellClickedEvent) => void;

    /**
     * "escape hatch" object to pass directly to Ag-Grid for desktop implementations. Note these
     * options may be used / overwritten by the framework itself, and are not all guaranteed to be
     * compatible with its usages of Ag-Grid.
     * See {@link https://www.ag-grid.com/javascript-grid-column-properties/|AG-Grid docs}
     */
    agOptions?: ColDef;

    /** Extra, app-specific data for the column. */
    appData?: PlainObject;
}

// ag-Grid tooltip locations within a row - all others show the column's header tooltip.
const ROW_TOOLTIP_LOCATIONS: ITooltipParams['location'][] = [
    'cell',
    'cellEditor',
    'cellFormula',
    'fullRowEditor',
    'fullWidthRow'
];

/**
 * Cross-platform definition and API for a standardized Grid column.
 *
 * Columns are defined as plain {@link ColumnSpec} objects within the `columns` array of a
 * {@link GridConfig} - they are never constructed directly. GridModel also supports
 * `colDefaults` for shared config applied to all columns, and `GridModel.defaults.colDefaults`
 * for app-wide column defaults. Columns can be nested within {@link ColumnGroup}s for
 * multi-level headers.
 *
 * Every column must resolve to a unique `colId`, which defaults to `field` when not set.
 * If two columns reference the same `field`, provide an explicit `colId` on one of them.
 *
 * See {@link ColumnSpec} for all available configuration properties, and the grid package
 * README (`cmp/grid/README.md`) for full configuration guidance, renderer patterns, and pitfalls.
 *
 * @see GridModel
 * @see ColumnGroup
 *
 * @mcpHint column configuration for grids
 */
export class Column {
    static DEFAULT_WIDTH = 100;
    static FLEX_COL_MIN_WIDTH = 30;

    /**
     * A convenience sort order. Default for non-numeric, non-date columns.
     */
    static ASC_FIRST: ColumnSortSpec[] = [
        {sort: 'asc', abs: false},
        {sort: 'desc', abs: false}
    ];

    /**
     * A convenience sort order. Default for numeric and date columns.
     */
    static DESC_FIRST: ColumnSortSpec[] = [
        {sort: 'desc', abs: false},
        {sort: 'asc', abs: false}
    ];

    /**
     * A convenience sort order. Default for numeric and date columns where absSort: true.
     */
    static ABS_DESC_FIRST: ColumnSortSpec[] = [
        {sort: 'desc', abs: true},
        {sort: 'asc', abs: false},
        {sort: 'desc', abs: false}
    ];

    field: string;
    enableDotSeparatedFieldPath: boolean;
    fieldPath: Some<string>;
    colId: string;
    isTreeColumn: boolean;
    displayName: string;
    description: string;
    headerName: ColumnHeaderNameFn | ReactNode;
    headerTooltip: string;
    headerHasExpandCollapse: boolean;
    headerAlign: HAlign;
    headerClass: ColumnHeaderClassFn | Some<string>;
    cellClass: ColumnCellClassFn | Some<string>;
    cellClassRules: Record<string, ColumnCellClassRuleFn>;
    cellStyle: CSSProperties | ColumnCellStyleFn;
    cellFlag: ColumnCellFlagFn;
    align: HAlign;
    hidden: boolean;
    groupShowMode: ColumnGroupShowMode;
    flex: boolean | number;
    width: number;
    minWidth: number;
    maxWidth: number;
    rowHeight: number;
    sortingOrder: ColumnSortSpec[];
    absSort: boolean;
    sortValue: string | ColumnSortValueFn;
    sortToBottom: Array<(v: unknown) => boolean>;
    comparator: ColumnComparator;
    resizable: boolean;
    sortable: boolean;
    movable: boolean;
    filterable: boolean;
    hideable: boolean;
    pinned: HSide;
    textRenderer: ColumnTextRenderer;
    renderer: ColumnRenderer;
    format: FormatRef;
    rendererIsComplex: boolean;
    highlightOnChange: boolean;
    tooltip: boolean | ColumnTooltipFn;
    chooserName: string;
    chooserGroup: string;
    chooserDescription: string;
    excludeFromChooser: boolean;
    exportName: string | ColumnHeaderNameFn;
    exportValue: string | ColumnExportValueFn;
    excludeFromExport: boolean;
    excelFormat: string | ColumnExcelFormatFn;
    excelWidth: number;
    autosizable: boolean;
    autosizeIncludeHeader: boolean;
    autosizeIncludeHeaderIcons: boolean;
    autosizeMinWidth: number;
    autosizeMaxWidth: number;
    autosizeBufferPx: number;
    autoHeight: boolean;
    editable: boolean | ColumnEditableFn;
    editor: FunctionComponent<ColumnEditorProps> | ColumnEditorFn;
    editorIsPopup: boolean;
    setValueFn: ColumnSetValueFn;
    getValueFn: ColumnGetValueFn;
    actions?: Array<RecordActionSpec | RecordAction>;
    actionsShowOnHoverOnly?: boolean;
    fieldSpec: FieldSpec;
    omit: Thunkable<boolean>;
    onCellClicked?: (e: CellClickedEvent) => void;

    gridModel: GridModel;
    agOptions: ColDef;
    appData: PlainObject;

    /**
     * Not for application use. Columns are created internally by Hoist.
     * Applications specify columns by providing ColumnSpec objects to the
     * GridModel API.
     *
     * @internal
     */
    constructor(spec: ColumnSpec, gridModel: GridModel) {
        let {
            field,
            colId,
            isTreeColumn,
            displayName,
            description,
            headerName,
            headerTooltip,
            headerHasExpandCollapse,
            headerAlign,
            headerClass,
            cellClass,
            cellClassRules,
            cellStyle,
            cellFlag,
            hidden,
            groupShowMode,
            align,
            width,
            minWidth,
            maxWidth,
            flex,
            rowHeight,
            absSort,
            sortingOrder,
            sortValue,
            sortToBottom,
            comparator,
            resizable,
            movable,
            sortable,
            filterable,
            pinned,
            textRenderer,
            renderer,
            format,
            rendererIsComplex,
            highlightOnChange,
            chooserName,
            chooserGroup,
            chooserDescription,
            excludeFromChooser,
            hideable,
            exportName,
            exportValue,
            excludeFromExport,
            excelFormat,
            excelWidth,
            autosizable,
            autosizeIncludeHeader,
            autosizeIncludeHeaderIcons,
            autosizeMinWidth,
            autosizeMaxWidth,
            autosizeBufferPx,
            autoHeight,
            tooltip,
            editable,
            editor,
            editorIsPopup,
            setValueFn,
            getValueFn,
            enableDotSeparatedFieldPath,
            actionsShowOnHoverOnly,
            actions,
            omit,
            onCellClicked,
            agOptions,
            appData,
            ...rest
        }: ColumnSpec = spec;

        // A format applies only to a column with no renderer of its own.
        this.format = format;
        if (format && !renderer && !textRenderer) {
            ({renderer, textRenderer} = formatRegistry.getColumnRenderers(format));
        }

        this.field = this.parseField(field);
        this.enableDotSeparatedFieldPath = withDefault(enableDotSeparatedFieldPath, true);
        if (this.field) {
            const splitFieldPath = this.enableDotSeparatedFieldPath && this.field.includes('.');
            this.fieldPath = splitFieldPath ? this.field.split('.') : this.field;
        }

        this.colId = colId || this.field;
        throwIf(!this.colId, 'Must specify colId or field for a Column.');

        this.isTreeColumn = withDefault(isTreeColumn, false);

        // Note that parent GridModel might have already defaulted displayName from an associated
        // `Store.field` when pre-processing Column configs - prior to calling this ctor. If that
        // hasn't happened, displayName will still always be defaulted to a fallback based on colId.
        this.displayName = displayName ?? this.fieldSpec?.displayName ?? genDisplayName(this.colId);
        this.description = description ?? this.fieldSpec?.description;

        // In contrast, headerName supports a null or '' value when no header label is desired.
        // GridModel may have defaulted it from the field's `shortDisplayName` already.
        this.headerName = withDefault(headerName, this.displayName);

        this.headerTooltip = headerTooltip;
        this.headerHasExpandCollapse = withDefault(headerHasExpandCollapse, true);
        this.headerAlign = headerAlign || align;
        this.headerClass = headerClass;

        this.cellClass = cellClass;
        this.cellClassRules = {...(renderer ?? textRenderer)?.cellClassRules, ...cellClassRules};
        this.cellStyle = cellStyle;
        this.cellFlag = cellFlag;

        this.align = align;
        this.omit = omit;

        this.hidden = withDefault(hidden, false);
        this.groupShowMode = groupShowMode;

        warnIf(
            flex && width,
            `Column '${this.colId}' specified with both flex && width. Width will be ignored.`
        );
        warnIf(
            width && !isFinite(width),
            `Column '${this.colId}' width not specified as a number. Default width will be applied.`
        );

        this.flex = withDefault(flex, false);
        this.width = this.flex ? null : width && isFinite(width) ? width : Column.DEFAULT_WIDTH;
        // Prevent flex col from becoming hidden inadvertently.  Can be avoided by setting minWidth to null or 0.
        this.minWidth = withDefault(minWidth, this.flex ? Column.FLEX_COL_MIN_WIDTH : null);
        this.maxWidth = maxWidth;

        this.rowHeight = rowHeight;

        this.absSort = withDefault(absSort, false);
        this.sortingOrder = this.parseSortingOrder(sortingOrder);
        this.sortValue = sortValue;
        this.sortToBottom = this.parseSortToBottom(sortToBottom);
        this.comparator = comparator;

        this.resizable = withDefault(resizable, true);
        this.sortable = withDefault(sortable, true);
        this.movable = withDefault(movable, true);
        this.filterable = this.parseFilterable(filterable);
        this.hideable = withDefault(hideable, !this.isTreeColumn);
        this.pinned = this.parsePinned(pinned);

        this.textRenderer = withErrorCell(textRenderer, this.displayName);
        this.renderer = withErrorCell(renderer, this.displayName);
        this.rendererIsComplex = rendererIsComplex;
        this.highlightOnChange = highlightOnChange;

        this.tooltip = tooltip;

        this.chooserName = chooserName || this.displayName;
        this.chooserGroup = chooserGroup;
        this.chooserDescription = withDefault(chooserDescription, this.description);
        this.excludeFromChooser = withDefault(excludeFromChooser, false);

        // ExportName must be non-empty string. Default to headerName if unspecified (it supports
        // the function form of headerName) and fallback to colId. Note GridExportService can
        // fallback again to colId internally if headerName is or returns an Element.
        this.exportName = exportName || (this.headerName as any) || this.colId;
        this.exportValue = exportValue;
        this.excludeFromExport = withDefault(excludeFromExport, !this.field);

        this.excelFormat = withDefault(excelFormat, ExcelFormat.DEFAULT);
        this.excelWidth = excelWidth ?? null;

        this.autosizable = withDefault(autosizable, this.resizable, true);
        this.autosizeIncludeHeader = withDefault(autosizeIncludeHeader, true);
        this.autosizeIncludeHeaderIcons = withDefault(autosizeIncludeHeaderIcons, true);
        this.autosizeMinWidth = withDefault(autosizeMinWidth, this.minWidth);
        this.autosizeMaxWidth = withDefault(autosizeMaxWidth, this.maxWidth);
        this.autosizeBufferPx = autosizeBufferPx;

        this.autoHeight = withDefault(autoHeight, false);

        this.editable = editable || false;
        this.editor = editor;
        this.editorIsPopup = editorIsPopup;
        this.setValueFn = withDefault(setValueFn, this.defaultSetValueFn);
        this.getValueFn = withDefault(getValueFn, this.defaultGetValueFn);

        this.actions = actions;
        this.actionsShowOnHoverOnly = actionsShowOnHoverOnly ?? false;
        this.onCellClicked = onCellClicked;

        this.gridModel = gridModel;
        this.agOptions = agOptions ? clone(agOptions) : {};
        this.appData = appData ? clone(appData) : {};

        // Warn if using the ag-Grid valueSetter or valueGetter and recommend using our callbacks
        warnIf(
            this.agOptions.valueSetter,
            `Column '${this.colId}' uses valueSetter through agOptions. Remove and use custom setValueFn if needed.`
        );
        warnIf(
            this.agOptions.valueGetter,
            `Column '${this.colId}' uses valueGetter through agOptions. Remove and use custom getValueFn if needed.`
        );
        maybeSuggestFormat(this);

        if (!isEmpty(rest)) {
            const keys = keysIn(rest);
            throw XH.exception(
                `Column '${this.colId}' configured with unsupported key(s) '${keys}'. Custom config data must be nested within the 'appData' property.`
            );
        }
    }

    /** Does column support editing its field for the given StoreRecord? */
    isEditableForRecord(record: StoreRecord): boolean {
        const {editable, gridModel} = this;
        if (!record) return false;
        return isFunction(editable)
            ? editable({record, store: record.store, gridModel, column: this})
            : editable;
    }

    /**
     * A Column definition appropriate for AG-Grid.
     *
     * The renderer, tooltip, editor and comparator functions on the returned def are created once
     * per Column, so repeated calls return the same identities - ag-Grid React mounts the renderer,
     * tooltip and editor as components, and `RecordSortUtils` reads the comparator via
     * {@link getAgComparator} without building a def.
     */
    getAgSpec(): ColDef {
        const {gridModel, field, headerName, displayName, agOptions} = this,
            ret: ColDef = {
                field,
                colId: this.colId,
                // headerValueGetter should always return a string
                // for display in draggable shadow box, aGrid Tool panel.
                // Hoist ColumnHeader will handle display of Element values in the header.
                headerValueGetter: agParams => {
                    let ret = isFunction(headerName)
                        ? headerName({column: this, gridModel, agParams})
                        : headerName;
                    return isString(ret) ? ret : displayName;
                },
                headerClass: getAgHeaderClassFn(this),
                // A plain string, for ag-Grid's tool panels and drop zones. Without an explicit
                // tooltip, ColumnHeader supplies a richer default for the grid header itself.
                headerTooltip: withDefault(this.headerTooltip, this.description),
                tooltipComponent: this.agTooltipComponent,
                valueFormatter: this.agValueFormatter,
                // Undefined keeps ag-Grid's current visibility on update.
                hide: gridModel.isColumnHiddenByGrouping(this.colId) ? undefined : this.hidden,
                columnGroupShow: toAgColumnGroupShow(this.groupShowMode),
                minWidth: this.minWidth,
                maxWidth: this.maxWidth,
                resizable: this.resizable,
                sortable: false, // Prevent ag-Grid built-in sorting affordances.  Our custom header provides.
                suppressMovable: !this.movable,
                lockPinned: !gridModel.enableColumnPinning || XH.isMobileApp,
                pinned: this.pinned,
                lockVisible: !this.hideable || !gridModel.colChooserModel || XH.isMobileApp,
                headerComponentParams: {xhColumn: this},
                suppressColumnsToolPanel: this.excludeFromChooser,
                suppressFiltersToolPanel: this.excludeFromChooser,
                enableCellChangeFlash: this.highlightOnChange,
                cellClassRules: this.cellClassRules,
                editable: this.editable
                    ? agParams => this.isEditableForRecord(agParams.node.data)
                    : false,
                valueSetter: (agParams: ValueSetterParams) => {
                    const record = agParams.data;
                    this.setValueFn({
                        value: agParams.newValue,
                        record,
                        field,
                        store: record?.store,
                        column: this,
                        gridModel,
                        agParams
                    });
                    return true;
                },
                valueGetter: this.buildFastValueGetter(),
                suppressKeyboardEvent: ({editing, event}) => {
                    if (!editing) return false;

                    // Let the editor's Select handle keys (Enter/Esc/arrows) while its menu
                    // is open, instead of having ag-grid commit or cancel the edit. Let the
                    // DateEditor's calendar take Escape while it is open, so Escape closes only
                    // the calendar. ag-grid reads these before the input's own key handler runs.
                    const {colId} = this,
                        {agApi} = this.gridModel,
                        editor = agApi.getCellEditorInstances({columns: [colId]})[0] as any,
                        input = editor?.componentInstance;
                    if (input?.reactSelect?.props?.menuIsOpen) return true;
                    if (event.key === 'Escape' && input?.popoverOpen) return true;

                    // Allow shift+enter to add newlines in certain editors
                    if (event.shiftKey && event.key === 'Enter') return true;

                    return false;
                },
                onCellClicked: this.onCellClicked
            };

        // Rendering: tree cols nest our renderer in ag-Grid's group cell renderer, which hands it
        // any formatted text as `valueFormatted`. Plain cols have no renderer.
        const {agCellRenderer, isTreeColumn} = this;
        if (isTreeColumn) {
            ret.showRowGroup = true;
            ret.cellRenderer = 'agGroupCellRenderer';
            ret.cellRendererParams = {
                suppressCount: true,
                suppressDoubleClickExpand: true,
                innerRenderer: agCellRenderer
            };
        } else if (agCellRenderer) {
            ret.cellRenderer = agCellRenderer;
        }

        // Tooltip Handling. ag-Grid shows a tooltip only when `tooltip` returns a value, mounting
        // the component (a React portal) each time it does. The content is resolved within the
        // component - here decide only whether there is anything to show: any record's cell for a
        // configured `tooltip`, otherwise just an editable cell with validation results to report.
        const {tooltip, editor} = this;
        if (tooltip || editor) {
            ret.tooltip = tooltip
                ? agParams => (agParams.data instanceof StoreRecord ? 'tooltip' : null)
                : agParams => {
                      const record = agParams.data;
                      return record instanceof StoreRecord &&
                          !isEmpty(record.validationResults[field])
                          ? 'tooltip'
                          : null;
                  };
        } else {
            // Required, not a default - the header tooltip sets `tooltipComponent` on every
            // column, and ag-Grid shows that component on hover of a full-width group row unless
            // cell tooltips are disabled outright.
            ret.tooltip = false;
        }

        // Generate CSS classes for cells. Default alignment classes are mixed in with any
        // provided custom classes. Only a `cellClass` function needs evaluating per cell - ag-Grid
        // calls the function on every cell render and value change, so a static list is emitted
        // as-is otherwise.
        const {cellClass, align} = this,
            fixedClasses: string[] = [];
        if (isTreeColumn) fixedClasses.push('xh-tree-column');
        if (align === 'center' || align === 'right') fixedClasses.push('xh-align-' + align);
        if (!agCellRenderer) fixedClasses.push('xh-cell--plain');

        ret.cellClass = isFunction(cellClass)
            ? agParams => [
                  ...castArray(
                      cellClass(agParams.value, {
                          record: agParams.data,
                          column: this,
                          gridModel,
                          agParams
                      })
                  ),
                  ...fixedClasses
              ]
            : [...(cellClass ? castArray(cellClass) : []), ...fixedClasses];

        const {cellStyle} = this;
        if (cellStyle) {
            ret.cellStyle = (
                isFunction(cellStyle)
                    ? agParams =>
                          // ag-Grid keeps the last styles when the function returns null.
                          cellStyle(agParams.value, {
                              record: agParams.data,
                              column: this,
                              gridModel,
                              agParams
                          }) ?? {}
                    : cellStyle
            ) as ColDef['cellStyle'];
        }

        if (this.flex) {
            ret.resizable = false;
            ret.flex = isNumber(this.flex) ? this.flex : 1;
        } else {
            ret.suppressSizeToFit = true;
            ret.width = this.width;
        }

        const sortCfg = gridModel.getSorter(ret.colId);
        if (sortCfg) {
            ret.sort = sortCfg.sort;
            ret.sortIndex = gridModel.sortBy.indexOf(sortCfg);
        }

        ret.comparator = this.agComparator;

        if (this.autoHeight) {
            ret.autoHeight = true;
            ret.wrapText = true;
        }

        if (editor) {
            ret.cellEditor = this.agCellEditor;
            ret.cellEditorPopup = this.editorIsPopup;
            ret.cellClassRules = {
                'xh-cell--editable': agParams => {
                    return this.isEditableForRecord(agParams.data);
                },
                ...ret.cellClassRules
            };
        }

        // Flags must go via cellClassRules (removable) rather than cellClass (sticky), and must be
        // composed into the ag colDef here rather than `this.cellClassRules` - the latter feeds
        // ColumnWidthCalculator, and these pseudo-elements cannot affect measured width.
        const {cellFlag} = this;
        if (cellFlag || editor) {
            // Not memoized by record - `validationResults` can settle while the record and its
            // value stay identical, and a captured record would be pinned for the colDef's life.
            const intentForCell = (agParams: CellClassParams): Intent => {
                const record = agParams.data as StoreRecord,
                    {value} = agParams;

                // Validation state wins - it reports an error, not an annotation.
                if (editor) {
                    const severity = maxSeverity(record?.validationResults[field]);
                    if (severity) return SEVERITY_FLAG_INTENTS[severity];
                }

                return cellFlag ? cellFlag(value, {record, column: this, gridModel}) : null;
            };

            const flagRules: Record<string, ColumnCellClassRuleFn> = {};
            CELL_FLAG_INTENTS.forEach(intent => {
                flagRules[`xh-cell--flag-${intent}`] = agParams =>
                    intentForCell(agParams) === intent;
            });

            // Flag rules first, so app-supplied cellClassRules continue to win.
            ret.cellClassRules = {...flagRules, ...ret.cellClassRules};
        }

        // Finally, apply explicit app requests.  The customer is always right....
        const spec = {...ret, ...agOptions};

        // ...but a `cellClass` given via agOptions must keep the plain-text marker, which the
        // cell's styling depends on.
        if (!agCellRenderer && agOptions.cellClass) {
            spec.cellClass = withPlainMarker(agOptions.cellClass);
        }

        // ...and `cellClassRules` given via agOptions add to the column's, winning per class.
        if (agOptions.cellClassRules) {
            spec.cellClassRules = {...ret.cellClassRules, ...agOptions.cellClassRules};
        }
        return spec;
    }

    /** ag-Grid comparator for this column - see {@link getAgSpec}. @internal */
    getAgComparator(): ColDef['comparator'] {
        return this.agComparator;
    }

    /** The renderer, else the text renderer - whichever produces this column's cells. */
    get resolvedRenderer(): ColumnRenderer {
        return this.renderer ?? this.textRenderer;
    }

    /** Sorters a header click cycles through, in order. Empty when the column is not sortable. */
    @computeOnce
    get availableSorts(): GridSorter[] {
        if (!this.sortable) return [];
        const {absSort, colId} = this,
            sortingOrder =
                this.sortingOrder ?? (absSort ? Column.ABS_DESC_FIRST : Column.ASC_FIRST),
            ret = sortingOrder.map(spec => new GridSorter({...spec, colId}));
        return absSort ? ret : ret.filter(it => !it.abs);
    }

    //--------------------
    // ag-Grid colDef functions - created once per Column, so their identities are stable.
    //--------------------
    // Any renderer the dev has specified directly against the ag-Grid API via agOptions, otherwise
    // Hoist's, which wraps the rendered content in a span for styling (installed as the inner
    // renderer of a tree column). Null for a plain column - no renderer and not a tree column.
    @computeOnce
    private get agCellRenderer(): ColDef['cellRenderer'] {
        const {renderer, isTreeColumn, agOptions} = this;
        if (agOptions.cellRenderer) return agOptions.cellRenderer;
        if (!renderer && !isTreeColumn) return null;
        return (agParams: ICellRendererParams) => {
            const {gridModel} = this;
            let ret = renderer
                ? renderer(agParams.value, {record: agParams.data, column: this, gridModel})
                : (agParams.valueFormatted ?? agParams.value);

            ret = isNil(ret) || isValidElement(ret) ? ret : toString(ret);

            // Add wrapping span for styling purposes
            return span({className: 'xh-cell-inner-wrapper', children: ret});
        };
    }

    // The text renderer as ag-Grid's `valueFormatter`. Null without one, or with a renderer.
    @computeOnce
    private get agValueFormatter(): ColDef['valueFormatter'] {
        if (!this.textRenderer || this.renderer) return null;
        return (agParams: ValueFormatterParams) => {
            const {textRenderer, gridModel} = this,
                {data: record, node, column} = agParams;

            // A group row's label shows its raw value, as with a renderer. Other rows without a
            // record, such as ag-Grid total rows, format their aggregates.
            if (!(record instanceof StoreRecord) && node?.rowGroupColumn === column) return null;

            // Blank the cell for a null return, as for a renderer.
            return textRenderer(agParams.value, {record, column: this, gridModel}) ?? '';
        };
    }

    // A plain function component - ag-Grid React detects it as stateless and skips the
    // ref plumbing it needs for class components. A stateless component must render a
    // node, or ag-Grid React waits on it indefinitely - hence `div()` where there is
    // nothing to show (a container with no content and no classes, so nothing visible).
    @computeOnce
    private get agTooltipComponent(): ColDef['tooltipComponent'] {
        return (agParams: ITooltipParams) => {
            const {tooltip, editor, field, gridModel} = this;
            const {location, data: record} = agParams,
                hasRecord = record instanceof StoreRecord,
                wrapperRef = useRef<HTMLDivElement>(null);

            let ret = null;
            if (hasRecord) {
                const {store} = record,
                    val = this.getValueFn({
                        record,
                        field,
                        column: this,
                        gridModel,
                        store
                    });

                if (isFunction(tooltip)) {
                    try {
                        ret = tooltip(val, {record, gridModel, agParams, column: this});
                    } catch (e) {
                        logWarn([`Failure in tooltip for '${this.displayName}'`, e], 'Column');
                    }
                } else {
                    ret = val;
                }
            }

            // Validation state replaces a column's own tooltip entirely - resolve it here, so
            // that the classes below describe what is actually rendered rather than the
            // tooltip it supersedes.
            let validationMessages: string[] = null;
            if (hasRecord && editor) {
                const bySeverity = groupBy(record.validationResults[field], 'severity') as Record<
                    ValidationSeverity,
                    ValidationResult[]
                >;
                const msgs = (bySeverity.error ?? bySeverity.warning ?? bySeverity.info)?.map(
                    v => v.message
                );
                if (!isEmpty(msgs)) validationMessages = msgs;
            }

            // Hoist frames the content it renders itself - a plain value/string tooltip, or the
            // validation list above. A custom element tooltip is left unframed, so that it can
            // supply its own chrome (opting in with `xh-grid-tooltip-frame` if it wants ours).
            const isElement = isValidElement(ret),
                isCustom = !validationMessages && isElement,
                validationCount = validationMessages?.length ?? 0;

            // Any location outside a row - the grid header, ag-Grid's tool panels and drop zones -
            // shows the header tooltip.
            const isRowLevel = ROW_TOOLTIP_LOCATIONS.includes(location);

            useLayoutEffect(() => {
                if (!isRowLevel) return;
                let xhToolTipClassNames: string[];
                if (isCustom) {
                    xhToolTipClassNames = ['xh-grid-tooltip'];
                } else {
                    xhToolTipClassNames = [
                        'xh-grid-tooltip',
                        'xh-grid-tooltip--prewrap',
                        'xh-grid-tooltip-frame'
                    ];
                    if (validationCount) {
                        xhToolTipClassNames.push('xh-grid-tooltip--validation');
                        if (validationCount === 1) {
                            xhToolTipClassNames.push('xh-grid-tooltip--validation-single');
                        }
                    }
                }
                const container = wrapperRef.current?.closest('.ag-react-container');
                container?.classList.add(...xhToolTipClassNames);
                return () => container?.classList.remove(...xhToolTipClassNames);
            }, [isCustom, validationCount, isRowLevel]);

            if (!isRowLevel) return createElement(headerTooltipComponent, agParams);
            if (!hasRecord) return div();

            // Validation messages supersede the column's own tooltip - resolved above.
            if (validationMessages) {
                return div({
                    ref: wrapperRef,
                    children: ul({
                        children: validationMessages.map((it, idx) => li({key: idx, children: it}))
                    })
                });
            }
            if (editor && !tooltip) return div();

            if (isNil(ret) || ret === '') return div();

            return div({
                ref: wrapperRef,
                children: (isElement ? ret : toString(ret)) as any
            });
        };
    }

    @computeOnce
    private get agCellEditor(): ColDef['cellEditor'] {
        return forwardRef((agParams: CustomCellEditorProps, ref) => {
            const {editor, gridModel} = this,
                props = {
                    record: agParams.data as StoreRecord,
                    gridModel,
                    column: this,
                    agParams,
                    ref
                };
            // Can be a component or elem factory/ ad-hoc render function.
            if ((editor as any).isHoistComponent) return createElement(editor, props);
            if (isFunction(editor)) return editor(props) as ReactElement;
            throw XH.exception('Column editor must be a HoistComponent or a render function');
        });
    }

    @computeOnce
    private get agComparator(): ColDef['comparator'] {
        return (valueA, valueB, agNodeA, agNodeB) => {
            const {gridModel, colId, comparator} = this,
                // Note: sortCfg and agNodes can be undefined if comparator called
                // during show of agGrid column header set filter menu.
                sortCfg = gridModel.getSorter(colId),
                sortDir = sortCfg?.sort || 'asc',
                recordA = agNodeA?.data as StoreRecord,
                recordB = agNodeB?.data as StoreRecord;

            valueA = this.getSortValue(valueA, recordA);
            valueB = this.getSortValue(valueB, recordB);

            const sortToBottom = this.sortToBottomComparator(valueA, valueB, sortDir);
            if (sortToBottom !== 0) return sortToBottom;

            if (comparator === undefined) return this.defaultComparator(valueA, valueB, sortCfg);

            // Custom comparator, with the Hoist-defined comparatorFn API.
            return comparator(valueA, valueB, sortDir, sortCfg?.abs || false, {
                recordA,
                recordB,
                column: this as Column,
                gridModel,
                defaultComparator: this.defaultComparator,
                agNodeA,
                agNodeB
            });
        };
    }

    //--------------------
    // Implementation
    //--------------------
    // Default comparator sorting to absValue-aware GridSorters in GridModel.sortBy[].
    // Optimized for hot path - internal callers pass the resolved sortCfg to skip the lookup.
    private defaultComparator = (v1, v2, sortCfg?: GridSorter) => {
        sortCfg ??= this.gridModel.getSorter(this.colId);
        return sortCfg ? sortCfg.comparator(v1, v2) : GridSorter.defaultComparator(v1, v2);
    };

    private sortToBottomComparator = (v1, v2, sortDir: 'asc' | 'desc') => {
        const {sortToBottom} = this;

        if (isNil(sortToBottom)) return 0;

        for (let fn of sortToBottom) {
            const v1ToBottom = fn(v1),
                v2ToBottom = fn(v2);
            const isAsc = sortDir === 'asc';
            if (v1ToBottom != v2ToBottom) {
                return v1ToBottom ? (isAsc ? 1 : -1) : isAsc ? -1 : 1;
            }
        }

        return 0;
    };

    private defaultSetValueFn = ({value, record, store, field}) => {
        const data = {id: record.id};
        data[field] = value;
        store.modifyRecords(data);
    };

    defaultGetValueFn = ({record}) => {
        const {fieldPath} = this;
        if (!record || isNil(fieldPath)) return '';

        if (isArray(fieldPath)) return get(record.data, fieldPath);
        return record.data[fieldPath];
    };

    // ag-Grid valueGetter factory - heavily optimized for common default hot-path
    private buildFastValueGetter(): (agParams: ValueGetterParams) => any {
        const {getValueFn, field, gridModel, fieldPath} = this;
        if (getValueFn !== this.defaultGetValueFn) {
            return agParams => {
                const record = agParams.data;
                return getValueFn({record, field, store: record?.store, column: this, gridModel});
            };
        }
        if (isNil(fieldPath)) return () => '';
        return isArray(fieldPath)
            ? agParams => {
                  const record = agParams.data;
                  return record ? get(record.data, fieldPath) : '';
              }
            : agParams => {
                  const record = agParams.data;
                  return record ? record.data[fieldPath] : '';
              };
    }

    private parseField(field) {
        if (isPlainObject(field)) {
            this.fieldSpec = field;
            return field.name;
        }
        return field;
    }

    private parsePinned(pinned) {
        if (pinned === true) return 'left';
        if (pinned === 'left' || pinned === 'right') return pinned;
        return null;
    }

    private parseSortingOrder(sortingOrder): ColumnSortSpec[] {
        return sortingOrder?.map(spec => (isString(spec) || spec === null ? {sort: spec} : spec));
    }

    private parseSortToBottom(sortToBottom): Array<(v: unknown) => boolean> {
        if (isNil(sortToBottom)) return null;
        return castArray(sortToBottom).map(v => (isFunction(v) ? v : it => it === v));
    }

    private parseFilterable(filterable) {
        if (!filterable) return false;
        const {colId} = this;

        if (XH.isMobileApp) {
            logDebug(
                `Column ${colId} specs 'filterable' but not supported on mobile - will be ignored.`,
                this
            );
            return false;
        }

        if (!this.field) {
            logWarn(`Column ${colId} is not a Store field. 'filterable' will be ignored.`, this);
            return false;
        }

        if (this.field === 'cubeLabel') {
            logWarn(`Column ${colId} is a cube label column. 'filterable' will be ignored.`, this);
            return false;
        }

        return true;
    }

    private getSortValue(v, record) {
        const {sortValue, gridModel} = this;
        if (!sortValue) return v;

        return isFunction(sortValue)
            ? sortValue(v, {record, column: this, gridModel})
            : (record?.data[sortValue] ?? v);
    }
}

//------------------------
// Cell flag implementation
//------------------------
const CELL_FLAG_INTENTS: Intent[] = ['primary', 'success', 'warning', 'danger'];

const SEVERITY_FLAG_INTENTS: Record<ValidationSeverity, Intent> = {
    error: 'danger',
    warning: 'warning',
    info: 'primary'
};

function withPlainMarker(cellClass: ColDef['cellClass']): ColDef['cellClass'] {
    return isFunction(cellClass)
        ? agParams => [...castArray(cellClass(agParams) ?? []), 'xh-cell--plain']
        : [...castArray(cellClass), 'xh-cell--plain'];
}
