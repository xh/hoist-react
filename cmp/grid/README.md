# Grid Package

| Section | Description |
|---------|-------------|
| [Overview](#overview) | Introduction to Hoist's tabular and hierarchical data grid |
| [Architecture](#architecture) | Class hierarchy and key classes |
| [Configuration Pattern](#configuration-pattern) | Spec-to-object transformation for declarative config |
| [Common Usage Patterns](#common-usage-patterns) | Sorting, grouping, tree mode, selection, filtering, and more |
| [Column Properties Reference](#column-properties-reference) | Key categories of ColumnSpec properties |
| [Extension Points](#extension-points) | ag-Grid passthrough, custom comparators, and appData |
| [App-Level Defaults](#app-level-defaults) | Static defaults for GridModel and GridFilterModel |
| [Pitfalls](#pitfalls) | Duplicate column IDs and other common issues |
| [Related Packages](#related-packages) | Links to data, ag-grid, desktop/mobile grid, and svc |

## Overview

Grid is Hoist React's primary component for displaying tabular and hierarchical data. Built on
ag-Grid, it provides a consistent API with extensive customization for sorting, grouping, filtering,
selection, inline editing, and export.

## Architecture

### Class Hierarchy

```
GridModel (orchestrator)
├── store: Store                  # Data source (from /data/)
├── selModel: StoreSelectionModel # Selection state
├── columns: ColumnOrGroup[]      # Columns and column groups (leaves via getLeafColumns())
├── filterModel: GridFilterModel  # Column-level filtering (desktop only)
├── colChooserModel: HoistModel   # Column visibility UI (modal or docked)
└── agGridModel: AgGridModel      # ag-Grid wrapper (from /cmp/ag-grid/)
```

### Key Classes

- **GridModel** (`GridModel.ts`) - Central orchestrator managing sorting, grouping, selection,
  column state, and expansion. Created with `GridConfig` and provides the primary application API.

- **Column** (`columns/Column.ts`) - Individual column definition with many configurable properties
  including rendering, sorting, filtering, editing, and export behavior. Applications provide
  `ColumnSpec` configs; Hoist creates `Column` instances internally.

- **ColumnGroup** (`columns/ColumnGroup.ts`) - Hierarchical column organization for multi-level
  headers. Configured via `ColumnGroupSpec`.

- **GridSorter** (`GridSorter.ts`) - Sort specification supporting ascending/descending and absolute
  value sorting. Includes a static `defaultComparator` for consistent null handling.

- **GridFilterModel** (`filter/GridFilterModel.ts`) - Manages column-level filters, integrating with
  Hoist's `Filter` system from `/data/`. Desktop only.

## Configuration Pattern

Grid uses a **Spec → Object** transformation:

- `ColumnSpec` (plain config object) → `Column` (runtime instance)
- `ColumnGroupSpec` → `ColumnGroup`
- `GridConfig` → `GridModel`

This allows declarative configuration while providing rich runtime APIs.

## Common Usage Patterns

### Basic Grid Setup

```typescript
import {date, grid, GridModel, number} from '@xh/hoist/cmp/grid';

const gridModel = new GridModel({
    store: {
        fields: ['name', 'value', 'date']
    },
    columns: [
        {field: 'name', flex: 1},
        {field: 'value', ...number},
        {field: 'date', ...date}
    ],
    sortBy: 'name'
});

// In component
grid({model: gridModel});
```

### Pre-built Column Specs

Import partial column configs and spread into your column definitions:

```typescript
import {number, boolCheck, date, dateTime, localDate, tags} from '@xh/hoist/cmp/grid';

columns: [
    {field: 'price', ...number},           // Right-aligned with number formatting
    {field: 'active', ...boolCheck},       // Green check for truthy values
    {field: 'created', ...date},           // Date formatting and Excel export
    {field: 'modified', ...dateTime},      // DateTime formatting
    {field: 'categories', ...tags}         // Tag pill rendering
]
```

### Sorting

```typescript
// Initial sort via config
new GridModel({
    sortBy: 'name'  // Single column
    // Or multi-column: sortBy: ['name', {colId: 'value', sort: 'desc'}]
    // Or absolute value sort: sortBy: {colId: 'value', sort: 'desc', abs: true}
});

// Programmatic sort
gridModel.setSortBy([{colId: 'value', sort: 'desc'}]);

// Column-level sort order (cycles on header click)
{field: 'value', sortingOrder: ['desc', 'asc']}  // desc first, then asc
{field: 'value', absSort: true}  // Enable absolute value sorting option
```

### Grouping

```typescript
// Full-width row grouping by column
new GridModel({
    groupBy: 'category',  // Single level. Or multi-level: ['region', 'category']
    expandLevel: 1        // Expand first level by default
});

// Programmatic grouping
gridModel.setGroupBy(['region']);
gridModel.expandAll();
gridModel.collapseAll();
gridModel.expandToLevel(2);
gridModel.cycleExpandLevel();  // One level past expandLevel, or collapse all once fully expanded
```

For a grouped grid, add `expandCycleButton()` to a toolbar. Each click expands the grid one level
past its `expandLevel`, and the click after full expansion collapses it. Every click leaves the grid
uniformly expanded, so rows opened or closed by hand do not change the next step. On desktop, its
tooltip names the next step, using `levelLabels` when set ("Expand to Trader").

A tree grid needs no button. The icon in its tree column header steps through levels the same way.
At either end of the cycle it follows rows changed by hand. If most were opened from a collapsed
grid, it collapses them. If most were closed from a fully expanded grid, it expands them again. Set
`headerHasExpandCollapse: false` on the tree column to remove it.

`expandToLevelButton()` shows a menu of the labelled levels instead. Use it when users need to jump
straight to a named level.

### Column Groups

```typescript
new GridModel({
    columns: [
        {field: 'name', flex: 1},
        {
            headerName: 'Q1',
            collapsed: true,                   // Render collapsed until the user expands
            children: [
                {field: 'q1Jan', groupShowMode: 'expanded'},
                {field: 'q1Feb', groupShowMode: 'expanded'},
                {field: 'q1Total', groupShowMode: 'collapsed'}
            ]
        }
    ]
});
```

`groupShowMode` is what makes a group expandable, and it takes a mix of values to do so: the group's
children must resolve to at least one column shown while expanded *and* one shown while collapsed.
Columns default to `'always'`, shown in either state. A group of always-shown columns is a static
header, as is one where every child specifies the same value.
This is evaluated over currently-visible children only, so hiding columns via the chooser can leave a
group non-expandable.

Expand/collapse state is tracked on `GridModel.columnGroupState`, one entry per configured group.
Read it with `isColumnGroupExpanded(groupId)`, drive it with `setColumnGroupExpanded()` or
`setColumnGroupState()`, and persist it via `persistWith` (on by default, alongside column state -
see `GridModelPersistOptions.persistColumnGroups`).

Collapsing affects display only: `columnState`, `isColumnVisible()`, and export are all unaffected.

### Tree Mode

```typescript
new GridModel({
    treeMode: true,
    store: {loadTreeData: true},  // Store expects hierarchical data with `children`
    columns: [
        {field: 'name', isTreeColumn: true, flex: 1},  // Exactly one column hosts tree controls
        {field: 'value', ...number}
    ],
    treeStyle: 'highlights'  // See TreeStyle for the options, e.g. 'colors', 'borders', 'none'
});
```

### Selection

```typescript
new GridModel({
    selModel: 'single'  // Desktop default. Or 'multiple' (shift/ctrl), 'disabled' (mobile default)
});

// Programmatic selection
await gridModel.selectAsync(recordOrId);
await gridModel.selectFirstAsync();
await gridModel.preSelectFirstAsync();  // Only if nothing selected
gridModel.clearSelection();

// Read selection - all properties are observable
gridModel.selectedRecord;   // Single record or null
gridModel.selectedRecords;  // Array of records
gridModel.hasSelection;     // Boolean
```

### Cell Range Selection

Set `cellSelectionModel` to let users select ranges of cells, as in Excel. Click, drag, Shift+click
and Shift+arrow select a range, and Ctrl/Cmd+C copies the cells as export values. The mode sets how
many ranges a user can select, as `selModel` does for records:

- `'multipleRanges'` - Ctrl/Cmd+click adds a range. `true` means this mode.
- `'singleRange'` - Ctrl/Cmd+click starts a new range instead.
- `'disabled'` - the default. `false` means this mode.

Requires ag-Grid Enterprise `CellSelectionModule`. Desktop only.

```typescript
const gridModel = new GridModel({cellSelectionModel: 'multipleRanges', columns: [...]});

// All observable
const {cellSelectionModel} = gridModel;
cellSelectionModel.ranges;      // GridCellRange[] - records and columns per range, newest last
cellSelectionModel.activeCell;  // GridCell - where the newest range started, as in Excel
cellSelectionModel.cells;       // GridCell[] - each selected cell once. Built on each read.
cellSelectionModel.isCellSelected(record, colId);
cellSelectionModel.selectRangeAsync({records, columns});  // Scrolls to the range and selects it
cellSelectionModel.clear();
```

With `selModel` enabled, the grid is in row mode or cell mode, and rows come first. Each mode works
as a grid with only that kind of selection does, including what Ctrl/Cmd+C copies, apart from the
gestures that switch between them:

- **Row mode** - the default. Clicks and keys select rows. `cellSelectionModel.ranges` holds only
  the focused cell, while its row is selected, so `activeCell` follows clicks and arrow keys.
- **Cell mode** - for building ranges of cells, with `cellSelectionModel.isCellMode` true. Dragging
  across cells, Shift+Left/Right and a `selectRangeAsync()` of more than one cell enter it. There,
  drags, Shift+click, Ctrl/Cmd+click and the keys select cells, and no row is selected. A plain
  click returns to row mode and selects its row, and Esc selects the row of the active cell.

On desktop, `selModel` defaults to `'single'`, so a grid that sets only `cellSelectionModel` has
both modes. Set `selModel: 'disabled'` for a grid that puts cells first.

The cell border shows the mode. The focused cell takes `--xh-grid-cell-focused-border-color` in row
mode, and selected cells take `--xh-grid-range-border-color` in cell mode.

A range covers only displayed rows and columns. The children of collapsed rows, and columns hidden
by a collapsed column group, are not part of it, unlike in Excel. Copy and Delete skip them too.

A range belongs to rows by position, so a sort, filter, expand or data change that moves the rows
under it clears it. The active cell belongs to its record, and stays selected as that record moves,
while it is displayed.

Hoist clears the ranges when the cells they cover could change: on a sort, filter, `groupBy` change,
or tree expand or collapse, when rows are added, removed or moved within a range, and when columns
are shown, hidden, pinned or moved or a column group expands or collapses. In cell mode, it also
clears them when app code selects a record. Clearing the ranges returns to row mode. In-place value
updates and column resizes keep the ranges. In editable grids, Delete clears the editable cells in
the ranges, as Store modifications that `store.revert()` can undo.

### Filtering

```typescript
// Enable column header filters (desktop only)
new GridModel({
    // Use `filterModel: true` for the default config, or customize it:
    filterModel: {
        bind: store,    // Filter target (defaults to grid's store)
        commitOnChange: true,
        fieldSpecs: [{field: 'status', renderer: statusRenderer}]  // Optional custom config
    },
    columns: [
        {field: 'status', filterable: true},  // Enable filter on specific columns
        {field: 'name', filterable: true}
    ]
});
```

A `filterable` column gets a filter with default config even if `fieldSpecs` omits its field, as
long as that field exists in the bound Store or View.
List only the fields that need custom config. Set `filterable: false` to disable a column's filter.

### Finding

The desktop `gridFindField` finds text in a grid without filtering it. It binds to the nearest
`GridModel` in context, or to the one given as `gridModel`. Its `mode` prop sets what it finds:

- `rows` (the default) finds matching **records** and selects them, so the grid needs selection
  enabled. It matches record fields like `StoreFilterField`, with `matchMode`, `includeFields`
  and `excludeFields`.
- `cells` finds matching **cells** and selects them in turn, like Excel's Find. Set
  `includeHeaders` to find column headers too. It needs the grid's `cellSelectionModel` - see
  [Cell Range Selection](#cell-range-selection) - and so ag-Grid Enterprise. It suits wide grids,
  and grids where a user looks for a value rather than a record.

```typescript
const gridModel = new GridModel({
    cellSelectionModel: true,
    enableExport: true,
    columns: [...]
});

panel({
    tbar: [
        gridFindField({gridModel, mode: 'cells', enableHotkey: true}),
        filler(),
        exportButton({gridModel})
    ],
    children: grid({model: gridModel})
});
```

In `cells` mode:

- **Matching** finds the query in each cell, ignoring case - anywhere in its value by default,
  or as `matchMode` sets. A cell matches on its value, as described below, as Excel's Find does
  by default. It searches the same fields as `rows` mode: the store fields
  of the visible columns, limited by `includeFields` / `excludeFields`. Hidden columns are
  skipped, as they have no cell to move to. Columns inside a collapsed column group are
  searched. Cells match in every row, including rows scrolled out of view or inside collapsed
  row groups. Group rows and pinned summary rows are not searched.
- **Headers** are searched only with `includeHeaders`. A column matches on its own header or on
  any column group above it.
- **Order** puts header matches first, as Excel treats headers as its first row. Cell matches
  follow, row by row and left to right.
- **Keys** - Enter and Shift+Enter (or the up and down arrows) step forward and back, wrapping at
  either end. The keys keep working after a click on the step buttons, which never take focus.
  Each step starts from the cell the user last selected, else the last match, else the selected
  row. Esc clears the search and focuses the matched cell.
- **Moving** - a step to a cell selects it, as a one-cell range, and in a grid with `selModel` also
  selects its row. A step expands any collapsed row or column group that hides the match. A header
  match is outlined, and clears the cell ranges.

`StoreFilterField` and `GridFindField`, in both modes, match a query against each field's raw
value, so a number matches on its digits, as `1234.5`, not as a renderer shows it. Date fields
match on the text their column shows, as a raw date does not read as one. Matching raw values
keeps a search over a large grid fast, as no cell is rendered.

Without a grid, as for a `StoreFilterField` bound only to a store, raw values are matched,
dates included.

In either mode, **Ctrl+F** (Cmd+F on Mac) focuses a field set with `enableHotkey`, in place of
the browser's find. The focused component and any app key handlers see the key first, and one
that handles it - by stopping the event or calling `preventDefault()` - keeps it. With several
fields on screen, Ctrl+F picks the one whose grid has focus, else the next one after the focused
element in focus order, wrapping to the first. Fields that are covered, as by a dialog, or off
screen are skipped. If no field can take focus, the browser handles the key.

### Inline Editing

```typescript
new GridModel({
    columns: [
        {
            field: 'name',
            editable: true,  // Or function: ({record}) => record.data.canEdit
            editor: textEditor  // From @xh/hoist/desktop/cmp/grid
        }
    ],
    clicksToEdit: 2  // Double-click to edit (default)
});

// Programmatic editing
await gridModel.beginEditAsync({record: rec, colId: 'name'});
await gridModel.endEditAsync();
```

### Export

```typescript
new GridModel({
    enableExport: true,
    exportOptions: {filename: 'my-data'}
});

// Server-side export (uses GridExportService)
await gridModel.exportAsync({type: 'excel'});

// Client-side export (ag-Grid native)
gridModel.localExport('my-data', 'csv');
```

To export several grids to one Excel workbook, one sheet per grid, see `exportWorkbookAsync()` in
the [GridExportService docs](../../svc/README.md#gridexportservice).

### Text Renderers

Prefer a `textRenderer` over a `renderer` wherever a cell shows only text. A text renderer returns
the display text, and ag-Grid writes it into a plain cell with no React component. A renderer makes
every cell of its column a React component. The built-in `number`, `date`, `dateTime`,
`dateTimeSec`, `time`, `compactDate` and `localDate` column specs use text renderers.

For numbers and dates, build one with the `xxxTextRenderer` factories in `@xh/hoist/format`. They
take the options of their `xxxRenderer` counterparts, less those that need markup. See
[Text Renderer Factories](../../format/README.md#text-renderer-factories) for what each option does
in a text renderer. A custom text renderer gets the same `(value, {record, column, gridModel})`
arguments as a renderer, and must return a string.

```typescript
import {numberTextRenderer} from '@xh/hoist/format';

columns: [
    {field: 'pnl', textRenderer: numberTextRenderer({precision: 0, ledger: true, colorSpec: true})},
    {
        field: 'qty',
        textRenderer: (v, {record}) => `${v} ${record.data.unit}`,
        rendererIsComplex: true
    }
]
```

- **Styling by value** - a text renderer or renderer can carry `cellClassRules`, as the text
  renderer factories do for `colorSpec` and ledger alignment. `Column` applies them beneath its own.
- **Other record fields** - a text renderer that reads them needs `rendererIsComplex`, as a
  renderer does. Autosize relies on it to measure each row's own text.
- **Group rows** - a group row's label shows its raw group value, as with a renderer. Set
  `GridModel.groupRowRenderer` to format it. An ag-Grid total row has no record, so the text
  renderer gets `record` undefined there.
- **With a renderer** - the `renderer` wins, and `Column` ignores the text renderer and its rules.
  This lets `{...number, renderer}` override a built-in spec.
- **Outside the cell** - autosize, header filters and `ZoneGrid` use the text, as do
  `StoreFilterField` and `GridFindField` on date fields. Copy and both exports send the cell's
  value, as for any column.

### Named Formats

A column defined as data can set `format` to a named format in place of a renderer. See
[Named Formats](../../format/README.md#named-formats) for the names and options.

```typescript
columns: [
    {field: 'pnl', format: {name: 'number', precision: 0, ledger: true, colorSpec: true}},
    {field: 'change', format: {name: 'percent', precision: 1, withSignGlyph: true}},
    {field: 'tradeDate', format: 'date'}
]
```

- **Cheapest renderer** - the column takes the text renderer of the format with its options,
  exactly as `numberTextRenderer(opts)` gives it, `cellClassRules` included. If an option needs
  markup (`withSignGlyph`, `labelCls` or `tooltip`), the column takes the renderer instead, as from
  `percentRenderer(opts)`.
- **Alignment** - a format does not align the column. Alignment comes from `align` on the spec,
  or from a store field of type `number` or `int`, which aligns right.
- **With a renderer** - a `renderer` or `textRenderer` on the spec wins, and `Column` ignores the
  format. A column's own `format` also blocks the `renderer`, `textRenderer` and `format` of
  `colDefaults`.
- **Pre-built specs** - the `number`, `date`, `time`, `dateTime`, `dateTimeSec` and
  `compactDate` specs set `format` to the format of the same name. A `format` after the spread
  replaces it, so `{...number, field: 'pnl', format: 'millions'}` keeps the spec's alignment and
  takes the millions format. A preset registered over a built-in name with `{replace: true}` also
  changes these specs.
- **Resolved once** - the column resolves its format when it is created. Register any presets it
  names at startup, before the app builds the grid model.
- **Export** - `format` does not change export. Set `excelFormat` and `exportValue` as for any
  column.

A renderer from `numberRenderer`, `dateRenderer` or a sibling factory can usually move to `format`,
with the same options. Unless an option needs markup, the column then gets a text renderer. This
also speeds autosize, which renders each distinct value of a renderer column to HTML to measure it.
On a large grid, such as a pivoted `CubeGrid`, that can take seconds.

```typescript
// Before
{field: 'pnl', renderer: numberRenderer({precision: 0, colorSpec: true})}
// After
{field: 'pnl', format: {name: 'number', precision: 0, colorSpec: true}}
```

In development builds, `Column` logs a warning for each column whose renderer can move this way,
with the `format` to use.

### Custom Renderers

Use an `xxxRenderer` factory function, for example `numberRenderer`, when a cell needs markup such
as `withSignGlyph` or a styled label. Pass a statically configured renderer directly to the
`renderer` config. To render dynamically from record data or otherwise customize per cell, call
the underlying `fmtXxx` function directly, for example `fmtNumber`. Doing so avoids creating a new
function on each render. See [`/format/README.md`](../../format/README.md) for the full formatter
and renderer API.

```typescript
import {numberRenderer, fmtNumber} from '@xh/hoist/format';
import {Icon} from '@xh/hoist/icon';

columns: [
    // Configured renderer - for an option that needs markup
    {
        field: 'change',
        renderer: numberRenderer({precision: 2, withSignGlyph: true})
    },

    // Renderer function returning different icons based on value
    {
        field: 'status',
        renderer: (status) => {
            switch (status) {
                case 'active': return Icon.checkCircle({className: 'xh-green'});
                case 'pending': return Icon.clock({className: 'xh-orange'});
                case 'inactive': return Icon.x({className: 'xh-red'});
                default: return null;
            }
        }
    },

    // Renderer accessing multiple record fields - requires rendererIsComplex flag
    {
        field: 'value',
        rendererIsComplex: true,
        renderer: (value, {record}) => {
            const {currency} = record.data;
            return fmtNumber(value, {precision: 2, label: currency});
        }
    }
]
```

### Tooltips

Cell and header tooltips open just below the pointer. To place them elsewhere, set AG Grid's
`tooltipAnchor`, `tooltipPosition` and `tooltipOffset` in `agOptions`.

They open after about 200ms. To change that, set `tooltipShowDelay` for the first tooltip and
`tooltipSwitchShowDelay` for the next ones as the pointer moves between cells. AG Grid adds 100ms to
the second when the last tooltip is still open.

Hoist styles the tooltip content it renders itself - a plain value or string, and the validation
messages shown on an editable cell - with `xh-grid-tooltip-frame` (background, border, radius,
padding, max-width) and `xh-grid-tooltip--prewrap` (honors `\n` line breaks while still wrapping at
max-width).

A `tooltip` that returns an **element** is left unstyled, so that a custom tooltip can supply its
own chrome. To take Hoist's frame instead, add `xh-grid-tooltip-frame` to your own root:

```typescript
{
    field: 'volume',
    tooltip: volume =>
        vbox({
            className: 'xh-grid-tooltip-frame',
            children: [fmtNumberTooltip(volume), div('Unusually high volume')]
        })
}
```

`xh-grid-tooltip-frame` is a standalone utility class, usable on any element - a custom tooltip is
not nested in anything that provides the frame for it. (`--prewrap` is an ordinary modifier that
Hoist applies to its own tooltips; set `white-space` directly if a custom tooltip needs it.)

### Cell Corner Flags

`cellFlag` marks a cell with a small triangle in its top-right corner, in the color of a standard
Hoist `Intent` - a compact alternative to spending a column or restyling the cell. Called per
record, returning an `Intent` or `null`.

```typescript
columns: [
    {
        field: 'volume',
        cellFlag: volume => (volume >= 9_000_000_000 ? 'warning' : null)
    },
    {
        field: 'price',
        cellFlag: (value, {record}) => (record.data.isStale ? 'warning' : null)
    }
]
```

One flag renders per cell, and on a column with an `editor`, a validation result of any severity
always wins. Keep the function cheap - it runs once per candidate `Intent` on each rendered cell and
is deliberately uncached, so a flag still reflects state that changes without the record, such as an
async validation result. Size follows the grid's `sizingMode` via the `--xh-grid-cell-flag-size`
custom property. Flags are CSS pseudo-elements, so they add no width and do not appear in grid
exports.

### Context Menus

`GridModel.contextMenu` takes an array of entries, or a function returning one. Entries can be a
`RecordAction` (or its config), a `'-'` separator, a `MenuHeading`, or a token - either one of
Hoist's own (`copyCell`, `colChooser`, `export`, `filter`, `restoreDefaults`, and others) or one
built into ag-Grid.

A `MenuHeading` is a non-interactive label for the items below it, written as `{heading: '...'}`.
Use it to break a long menu into sections.

```typescript
contextMenu: [
    {heading: 'This Row'},
    'copyCell',
    editAction,
    deleteAction,

    {heading: 'Grid'},
    'colChooser',
    'export',
    'restoreDefaults'
]
```

Headings render their own divider rule, so they need no `'-'` alongside. A heading with nothing
below it is dropped automatically - at the end of a menu, or when its entire section has hidden
itself. That matters because actions commonly hide based on the clicked row, via `hidden`,
`recordsRequired`, or `displayFn`: right-clicking empty space in the grid above drops the
`This Row` heading along with the actions under it.

A heading takes a `displayFn` of its own for dynamic text, receiving the same `ActionFnData` passed
to the actions beside it:

```typescript
{
    heading: 'This Row',
    displayFn: ({record}) => (record ? {heading: `Row: ${record.get('company')}`} : {hidden: true})
}
```

Headings are also accepted by the desktop and mobile menus that take `MenuItemLike` entries - e.g.
a dropdown attached to a button. Those menus supply no record context, so a `displayFn` there is
called with no argument.

#### Header Context Menu

`GridModel.headerContextMenu` configures a second menu, shown on right-click of a column header on
desktop. It takes the same entries and tokens as `contextMenu`, with no row in context: actions
receive the clicked `column` but no `record`, so row-specific ones hide themselves. The default
menu sorts, pins, hides and autosizes the clicked column, then ends as `contextMenu` does. Tokens
for the clicked column (`sort`, `pinColumn`, `hideColumn`, `autosizeColumn`) hide
over a column group header. Set `false` to show no header menu; a grid that disables `contextMenu`
gets none by default. The menu is ag-Grid's column menu and needs its `ColumnMenuModule`, which
`MenuModule` includes.

## Column Properties Reference

Every column within a `GridModel` must resolve to a **unique ID**. The `colId` defaults to `field`
when not explicitly set - so if two columns share the same `field` name (even across column groups),
they must specify distinct `colId` values. Similarly, `ColumnGroup.groupId` defaults to `headerName`
and must also be unique across the grid. GridModel validates this at construction time and will throw
if duplicates are detected.

Key categories of `ColumnSpec` properties:

| Category | Properties                                                                                                   |
|----------|--------------------------------------------------------------------------------------------------------------|
| Identity | `field`, `colId` (unique), `displayName`, `description`                                                      |
| Display | `headerName`, `headerTooltip`, `width`, `flex`, `minWidth`, `maxWidth`, `hidden`, `align`, `groupShowMode` |
| Sorting | `sortable`, `sortingOrder`, `absSort`, `sortValue`, `sortToBottom`, `comparator`                             |
| Filtering | `filterable`                                                                                                 |
| Editing | `editable`, `editor`, `editorIsPopup`                                                                        |
| Export | `exportName`, `exportValue`, `excludeFromExport`, `excelFormat`, `excelWidth`                                |
| Chooser | `chooserName`, `chooserGroup`, `chooserDescription`\*, `excludeFromChooser`, `hideable`                      |
| Rendering | `textRenderer`, `renderer`, `format`, `rendererIsComplex`, `tooltip`, `cellClass`, `cellClassRules`, `cellFlag` |
| Tree | `isTreeColumn`, `headerHasExpandCollapse`                                                                    |
| Autosize | `autosizable`, `autosizeIncludeHeader`, `autosizeIncludeHeaderIcons`, `autosizeMinWidth`, `autosizeMaxWidth` |

\* `description` defaults from `Field.description` and serves as the default for
`chooserDescription` when that is not explicitly set.

**Header tooltips** - a column with no `headerTooltip` gets a default tooltip. It shows the
`displayName` in bold, with the `description` below when there is one. Without a description, it
shows only when the header label does not show the full `displayName` already: an abbreviated
`headerName`, an icon, or a label truncated to fit its width. A blank header shows none. A
`ColumnGroup` does the same with its `chooserName`. Set `headerTooltip: null` for no tooltip at all.
ag-Grid's tool panels and drop zones show the `description` as plain text.

## Extension Points

### ag-Grid Passthrough

Both `Column` and `ColumnGroup` support an `agOptions` property for direct ag-Grid configuration:

```typescript
{
    field: 'notes',
    agOptions: {
        lockPosition: 'left',
        suppressNavigable: true
    }
}
```

For wrapped cells that grow to fit their content, set `autoHeight: true` on the column instead.

`GridModel` does not expose a top-level `agOptions`, but the underlying `AgGridModel` is accessible
for advanced use cases.

### Custom Comparators

```typescript
{
    field: 'priority',
    comparator: (valueA, valueB, sortDir, abs, {recordA, recordB, defaultComparator}) => {
        // Custom sort logic
        const priorityOrder = {high: 0, medium: 1, low: 2};
        return priorityOrder[valueA] - priorityOrder[valueB];
    }
}
```

### appData

Both `GridModel` and `Column` support an `appData` property for storing custom application data:

```typescript
new GridModel({
    appData: {source: 'user-list'},
    columns: [{field: 'name', appData: {searchable: true}}]
});
```

## App-Level Defaults

GridModel and GridFilterModel expose a `static defaults` object for app-wide configuration
overrides. Set these at app startup (e.g. in your `AppModel` constructor) to change framework
defaults for all grids. Instance-level config always takes precedence.

`GridModel.defaults` covers a wide range of visual, behavioral, and structural properties -
including `enableExport`, `showHover`, `rowBorders`, `stripeRows`, `cellBorders`,
`headerMenuDisplay`, `colDefaults`, `exportOptions`, and more. See the `GridModelDefaults`
interface for the full typed list with all available properties.

`GridFilterModel.defaults` provides `activeFilterIcon` to customize the icon displayed in
column headers when a filter is active.

### Example

```typescript
import {GridModel} from '@xh/hoist/cmp/grid';
import {GridFilterModel} from '@xh/hoist/cmp/grid';
import {Icon} from '@xh/hoist/icon';

// In AppModel constructor - set app-wide grid preferences
GridModel.defaults.enableExport = true;
GridModel.defaults.showHover = true;
GridModel.defaults.rowBorders = true;
GridModel.defaults.headerMenuDisplay = 'hover';
GridModel.defaults.colDefaults = {sortable: false};
GridModel.defaults.contextMenu = [
    ...GridModel.defaults.contextMenu,
    '-',
    {text: 'Open Order', icon: Icon.gear(), actionFn: ({record}) => openOrder(record)}
];
GridFilterModel.defaults.activeFilterIcon = Icon.filter({prefix: 'fas', intent: 'warning'});
```

## Pitfalls

### Duplicate Column IDs

GridModel requires that every column and column group resolves to a unique ID. Column IDs default to
`field` names, so assembling columns from multiple sources (e.g. concatenating arrays of field names
or spreading shared column sets) can easily produce duplicates. GridModel will throw at construction
time with a `Non-unique ids` error if this happens.

To fix, either remove the duplicate column or provide an explicit `colId` on one of the conflicting
columns:

```typescript
const detailColumns = [{field: 'name'}, {field: 'status'}];
const metricColumns = [{field: 'name'}, {field: 'value'}];

// BAD - 'name' appears in both arrays, producing duplicate colIds
columns: [...detailColumns, ...metricColumns]

// GOOD - deduplicate by field before passing to GridModel
columns: uniqBy([...detailColumns, ...metricColumns], 'field')
```

## Related Packages

- [`/data/`](../../data/README.md) - Store, StoreRecord, Field, Filter infrastructure
- `/cmp/ag-grid/` - AgGridModel wrapper
- `/desktop/cmp/grid/` - Desktop-specific components (editors, column chooser dialogs)
- `/mobile/cmp/grid/` - Mobile-specific components
- [`/svc/`](../../svc/README.md) - GridExportService, GridAutosizeService
