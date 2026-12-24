# Changelog

<!--
  New entries go in a fragment in changelog.d/, not in this file. A release assembles them here.
  Entry conventions: docs/changelog-format.md - read it before adding or editing entries.

  The three rules that account for most review feedback:

  1. Every bullet needs an explicit grammatical subject. No "Provides support for ..." or "Misc.
     improvements to ...".
  2. Open with a past-tense verb (Added / Fixed / Removed / Renamed) when reporting an action on the
     codebase, or with the symbol itself (`Foo.bar` now ...) when a living API changed behavior.
  3. Plain ASCII punctuation only. Use " - " for in-sentence breaks, never an em dash.
-->

## 94.0.0-SNAPSHOT - unreleased

## 93.0.0 - 2026-12-21

### 💥 Breaking Changes

* Requires AG Grid 37. Apps that register an explicit list of AG Grid modules must add
  `ScrollGestureModule`. See AG Grid's
  [upgrade guide](https://www.ag-grid.com/react-data-grid/upgrading-to-ag-grid-37/).
* Requires `@xh/hoist-dev-utils >= 17`.
* Renamed the intent tint vars `--xh-intent-*-trans1` and `-trans2` to `-tint` and `-tint-strong`,
  and `--xh-intent-a1` and `-a2` to `--xh-tint-alpha` and `--xh-tint-strong-alpha`. Run
  `docs/codemod/v93/codemod-color-tints.mjs` to update app code.
* Renamed the CSS classes of a colored `Chip`, `Badge` and `IntentInput` swatch. Update any app
  selectors that target them.
* Changed `fmtQuantity` `precision` to apply only to a value shown in a unit, such as `2.50m`. A
  value shown without a unit uses the new `unscaledPrecision`, default 0. A call that passes
  `precision` for fractional values below the smallest unit must also set `unscaledPrecision` to
  keep their decimals.
* Removed `ContextMenuOffset`, replaced by `Point` from `@xh/hoist/core`, and `Menu.defaults`.
  Renamed `DateRangeAnchorDay` to `AnchorDay` and moved it to `@xh/hoist/utils/datetime`.

### 🎁 New Features

* Added `Colors` to `@xh/hoist/core`, a registry of named colors. It holds the intents, the named
  colors and the aliases `positive`, `negative` and `accent`. Apps can register their own. The
  `color` prop of `Chip`, `Badge` and `Icon`, chart colors and `StatCard.accent` take a color name.
* Added `ColorInput`, a desktop input that picks a registered color or a custom hex.
* Added `Text` and `Heading` components in `@xh/hoist/cmp/text`. See
  [`cmp/text/README.md`](cmp/text/README.md).
* Added `FormField.rightItems` for per-field buttons or menus, and `FormField.inputRenderer` to wrap
  or replace a field's input. Both can be set form-wide with `fieldDefaults`.
* Added `GridExportService.exportWorkbookAsync()`, which exports several grids to one Excel
  workbook. Requires hoist-core 45.2.
* Enhanced `Tooltip` to stay open while hovered, so its content can be clicked. Set
  `interactionKind: 'hover-target'` for the prior behavior. Hover popovers and submenus also stay
  open as the pointer moves to them.
* Changed tooltips to open below their target by default. Grid tooltips and those on icon-only
  buttons now open after 200ms.
* Added `Popover.anchor` to open a popover or tooltip at a `Point` or `Rect`, such as a chart point.
* Added `emptyText` to `ChartModel` and the declarative chart models.
* Enhanced Cube pivots. A `'pivot'` token in `CubeGridConfig.columns` places the pivot columns among
  the app's own. Pivot cells read `EXTERNAL` aggregates, and a View can pivot on a row dimension.
* Added `Cube.loadAsync()`, which loads data and external aggregates in one update, and `AVG` to
  `KeyedUniqueAggregator.acrossKeys`.
* Added `TabContainerConfig.beforeRemoveTabFn` to confirm or veto the close of a tab. Desktop
  `TabSwitcher` closes a removable tab on middle-click.
* Added `useThousands` and `useTrillions` to `fmtQuantity` and the `quantity` format.
* Added `SegmentedControlOption.tooltip`, `DateInput.anchorDay`, `PropertyTable.labelWidth`,
  `ViewManager.menuPosition` and `ViewManagerModel.persistCurrentView`.
* Added deep links to the selected record in the Admin Console Config, Roles, JSON Blobs, Objects
  and Metrics tabs.

### 🐞 Bug Fixes

* Fixed grids scrolling diagonally on a touch or trackpad gesture.
* Fixed `Chip` shrinking in a crowded row, which made tags in a grid cell unreadable. Set
  `flexShrink: 1` on a chip that should truncate.
* Fixed `fmtQuantity` showing `1,000.00m` in place of `1.00b`, and dropping the unit when given a
  string `label`.
* Fixed the declarative chart models passing values or bounds at or below zero to a logarithmic
  axis.
* Fixed two Cube pivot bugs: `canAggregateFn` skipped the group row, and a new query could keep
  the old pivot dimension.
* Fixed a context menu with all its items hidden opening empty and swallowing the next click.
* Fixed a menu from a button near the window edge opening offset from the button.
* Fixed a `MenuButton` tooltip showing after a menu pick, and a `hover` popover reopening after it
  closed.
* Fixed `XH.prompt()` and messages with `extraConfirmText` reopening on Enter.
* Fixed adjacent `NumberInput`s with `selectOnFocus` trading focus in an endless loop.
* Fixed a multi-value `Select` in a toolbar showing part of a second row of values.
* Fixed `SortableList` grips not dimming when disabled, and items growing to fit a tall control.
* Fixed a narrow `Slider` clipping its handle, a `flex` item in a `Toolbar` overflow menu, and the
  spacing of a non-SVG `icon` in a `Dialog` or `Drawer` title.
* Fixed mobile `Navigator` gestures firing during drag and drop, Enter not submitting the mobile
  login, and a unitless CSS var warning at mobile startup.
* Worked around a Router5 bug that sent a URL with a slash before its query to the default route.

### ⚙️ Technical

* Moved `type-fest` to `dependencies`, as Hoist's published types import it.
* Fixed the v92 `codemod-bp6-classes.mjs` to rename a `bp6-heading` in a dialog, drawer or menu
  header.

### ✨ Styles

* Changed h1 to h6 to smaller sizes and lighter weights, set by `--xh-heading-*` vars.
* Changed tooltips to body text size, `FormField` messages to a smaller size, and `Badge` text to
  medium weight. Darkened muted text in the light theme.
* Added color families. Each color has derived vars, such as `-muted`, `-tint` and `-text-color`,
  and utility classes. Apps add their own with the `color-family` mixin.
* Added `--xh-tooltip-max-height` and `--xh-menu-padding`.

### 📚 Libraries

* ag-grid `36.3 → 37.0`
* @auth0/auth0-spa-js `2.31 → 2.32`

## 92.0.1 - 2026-12-09

### 💥 Breaking Changes (upgrade difficulty: 🟠 MEDIUM - Blueprint removed)

See [`docs/upgrade-notes/v92-upgrade-notes.md`](docs/upgrade-notes/v92-upgrade-notes.md) for
detailed, step-by-step upgrade instructions with before/after code examples.

This entry groups the changes by area. The first five groups affect every app.

#### Build Tooling

* Upgrade to `@xh/hoist-dev-utils` 17 alongside this release. dev-utils 17 requires hoist-react 92
  and Node 22.18 or later. It lists local checkouts in `xh-checkouts.local.json`, which replaces the
  `startWithHoist` and `testWithHoist` scripts. See Step 1 of the upgrade notes and
  [Running Against a Local Checkout](docs/compilation-notes.md#running-against-a-local-checkout).

#### Blueprint, Popovers and Dialogs

* Removed Blueprint. Hoist's desktop components now render their own markup, styles and behavior,
  and `@blueprintjs/core` is no longer a dependency. See Steps 2 and 4 of the upgrade notes.
    * Removed `@xh/hoist/kit/blueprint`. Use `dialog` from `@xh/hoist/cmp/dialog`, `popover` from
      `@xh/hoist/cmp/popover`, `tooltip` from `@xh/hoist/cmp/tooltip`, and `MenuItem` configs in
      place of `menuItem` and `menuDivider`. Replace any direct `@blueprintjs/core` imports the same
      way. Run `docs/codemod/v92/codemod-imports.mjs` to move the imports that kept their API.
    * Removed Blueprint's `bp6-*` classes and `--bp-*` CSS variables. Components render BEM `xh-*`
      classes only. Run `docs/codemod/v92/codemod-bp6-classes.mjs` to rename app selectors and class
      strings. In development mode, Hoist warns about any `bp6-*` class or `--bp-*` variable left in
      a stylesheet.
    * Renamed `SegmentedControl` option classes to BEM names on desktop and mobile. Toolbar and
      AppBar separators now render the shared `Separator`, in place of `xh-toolbar__separator`. The
      codemod covers both.
    * Popovers no longer take Popper.js `modifiers`. Use `offset` to set the distance from the
      target.
    * Popovers no longer take `placement`. Use `position`. A popover ignores a `placement` passed in
      loosely typed props, and opens on the side with the most room.
    * Desktop `ButtonProps.tooltip` now shows a Hoist `Tooltip`, not a native `title`. Tests that
      find buttons by title should set `title` or use `testId`.
* Removed `@xh/hoist/mobile/cmp/popover`. Import `popover` from `@xh/hoist/cmp/popover`. Mobile
  popover content now renders in a Floating UI portal, not in `#xh-popover-portal`.
* Replaced Blueprint's `drawer` with `drawer` from `@xh/hoist/cmp/drawer`. Its `side` prop replaces
  `position` and defaults to `'left'`. See Step 2 of the upgrade notes.
* Removed `@xh/hoist/mobile/cmp/dialog`. Mobile apps use the shared `dialog` from
  `@xh/hoist/cmp/dialog`. Pass the old `content` as `children`, typically in a `panel` with the old
  `buttons` in its `bbar`. `onClose` replaces `onCancel` and `isCancelable`. A titled dialog with an
  `onClose` now shows a close button. See Step 3 of the upgrade notes.
* A dialog is now at most the window height less a margin, on desktop and mobile. A panel inside
  shrinks to fit and keeps its `bbar` on screen. Set `scrollable: true` on a dialog's panel when its
  content can be tall, or it clips on a short window.

#### Buttons

* `Button`, `ButtonGroup`, `MenuButton` and the buttons that both platforms had their own copy of,
  such as `RefreshButton`, are now one component each for desktop and mobile, in
  `@xh/hoist/cmp/button`. Run `docs/codemod/v92/codemod-imports.mjs` to update the imports. See Step
  3 of the upgrade notes.
* Mobile buttons render a native `<button>`, which sizes to its content in a block container, and
  show no tooltip. Shared buttons such as `refreshButton` take their desktop intent and icon on
  mobile.
* Rewrote the button stylesheet around CSS variables and single-class selectors, so Hoist's rules no
  longer outrank app CSS. An app rule that sets a button's `background-color` now also replaces its
  hover and pressed colors.

#### Inputs and Forms

* Rebuilt Hoist's inputs on one input box, one width model and one size system, shared by desktop
  and mobile. Steps 3, 5 and 8 of the upgrade notes cover each change, and Step 10 lists what to
  check.
    * `TextInput`, `NumberInput`, `TextArea`, `SearchInput`, `Select`, `Checkbox`, `SwitchInput` and
      `RadioInput` are now one component each for desktop and mobile. Import them from
      `@xh/hoist/cmp/input`. The mobile versions render the desktop markup, so their old element
      classes are gone.
    * Inputs take their width from CSS, in place of fixed desktop widths. An input fills a parent
      that stacks it, such as a `FormField`, and takes a natural width in a row, such as a toolbar.
      A desktop `DateInput` or `IconPicker` takes its natural width in any parent.
    * An input's layout props and `style` apply to its root, not the box that draws its edge.
      `FormField` no longer rewrites its input's `width`, `flex` and `height`.
    * Desktop inputs take a `size` of `compact`, `standard` or `large`. A compact `Toolbar`, panel
      header or Dock header makes the buttons and inputs in it compact. Remove `compact` or `size`
      props set only to match a compact row.
    * Compact sizes derive from `--xh-button-compact-height` and `--xh-font-size-compact`, not the
      `--xh-toolbar-compact-*` or `--xh-title-compact-height` vars.
    * Validation draws an inset edge in the state color, not a border.
    * Renamed the `--xh-form-field-*` CSS vars that draw the input box to `--xh-input-*`. A codemod
      renames them.
    * Removed `IconPicker.compact`. Use `size: 'compact'`.
    * Renamed mobile `Select.title` to `fullscreenTitle`, and `fullScreenZIndex` to
      `fullscreenZIndex`.
* Renamed the desktop `xh-form-field--inline` class to `xh-form-field--label-left`.
* A desktop `FormField` in a toolbar or panel header now defaults to `minimal: true`.

#### Styles and Sizing

* Set desktop text sizes in whole pixels and put grids, toolbars, tabs and headers on shared
  heights. Desktop grids are denser. Step 10 of the upgrade notes lists each new default and how to
  restore it.
    * Removed the `--xh-font-size-*-mult` vars. Set `--xh-font-size-large`, `--xh-font-size-small`
      or `--xh-font-size-compact` directly. These sizes no longer follow `--xh-font-size`.
* Removed the `--xh-intent-*-h`, `--xh-intent-*-s` and `--xh-intent-*-l1` to `-l5` CSS variables.
  Each intent is now one fill color, `--xh-intent-<name>`, and Hoist derives its other shades from
  it. See Step 6 of the upgrade notes.
* Removed the `--xh-input-disabled-checkmark-svg` CSS variable. A disabled checked checkbox shows
  the faded primary fill, like a switch or radio.
* Removed the `mc()`, `mc-muted()` and `mc-trans()` SCSS functions and the `sass-material-colors`
  dependency. See Step 7 of the upgrade notes.

#### Grids

* `Column.headerTooltip` no longer defaults from `description`. It holds only the value an app sets.
  Read `Column.description` directly.
* A column with no `tooltip` or `editor` now sets AG Grid's `tooltip: false`, so
  `agOptions.tooltipField` and `agOptions.tooltipValueGetter` no longer apply on their own. Use
  `Column.tooltip` instead.
* The number and date text renderers now throw for `tooltip`, `asHtml` or `withSignGlyph` options
  built from config. These options need markup, and returned broken output before.

#### Charts

* `Chart` now applies the first `ChartModel.setSeries()` after it builds in place, as it does later
  calls, rather than rebuilding the chart. To reset the chart with its series, also call
  `setHighchartsConfig()`.
* The zoom-out gesture on a chart with x-axis zooming now sets the axis extremes with
  `trigger: 'zoom'`, as Highcharts' reset zoom button does. An `afterSetExtremes` handler that
  checks `e.trigger` now sees it as a user zoom.

#### Cube

* Removed `NullAggregator` and `CubeField.nullAggregator`. Use the `'NULL'` aggregator token, or
  leave `aggregator` unset. A `'NULL'` field is now unaggregated, as with no aggregator, and no
  longer appears in `Cube.measures`.
* A Cube field with an unknown `aggregator` token now throws.

#### Drag and Drop

* Removed `@xh/hoist/kit/react-beautiful-dnd` and the `@hello-pangea/dnd` dependency. Use the new
  `SortableList` for reorderable lists, or `@xh/hoist/kit/dnd-kit` for custom drag-and-drop.
* Replaced `DynamicTabSwitcherModel.onDragEnd()` with `moveTab(fromIndex, toIndex)`.

#### Other Components

* Desktop and mobile now share one `Mask`. Its `onClick` now fires on a click anywhere on the mask,
  not only on a desktop mask's spinner and text. Mobile `Mask` now supports `inline: false`.

### 🎁 New Features

* Added `Popover` to `@xh/hoist/cmp/popover`, built on Floating UI for desktop and mobile. It takes
  an `offset` and an optional `backdrop`, returns focus to its target on Escape, and closes on a
  route change.
* Added `Tooltip` to `@xh/hoist/cmp/tooltip`, with `intent` and `compact` options. It opens on
  keyboard focus as well as hover. Desktop `ButtonProps.tooltip` also takes a `ButtonTooltipConfig`,
  for rich content, an `intent` or a `position`.
* Added `Dialog` to `@xh/hoist/cmp/dialog` and `Drawer` to `@xh/hoist/cmp/drawer`, for desktop and
  mobile. Dialogs move focus inside when they open and restore it when they close, including
  `XH.prompt()` and `XH.confirm()`. A drawer docks to one side of the window, or of a panel with
  `inline`. Set `animate` to slide it in and out.
* Added `TimeSeriesChartModel`, `CategoryChartModel` and `XYChartModel`, with the `timeSeriesChart`,
  `categoryChart` and `xyChart` factories, declarative charts over a `Store` for time series, named
  categories, and one value against another. They extend `BaseStoreChartModel`, take `FormatRef`
  formats and persist user state with `persistWith`. See `cmp/chart/README.md`.
    * A time series chart needs Highcharts Stock, from `highcharts/highstock`. A waterfall or bubble
      chart needs the Highcharts `highcharts-more` module.
* Added `copyToClipboardAsync()` and `localExportAsync()` to `ChartModel` and the new chart models.
* Added `SortableList`, a container users reorder by dragging or with the keyboard. Set `outlined`
  to outline its items. See [`cmp/sortablelist/README.md`](cmp/sortablelist/README.md).
* Added `@xh/hoist/kit/dnd-kit` for custom drag-and-drop, with a `dragDropProvider` that applies
  Hoist's drag sensors and plugins. Users can now also reorder `GroupingChooser` and the mobile
  column chooser with the keyboard.
* Added `Chip`, a compact label for a status, category or value, with intents, three sizes, and
  toggle (`active`) and removable (`onRemove`) variants. See
  [`cmp/chip/README.md`](cmp/chip/README.md).
* Added named formats, for formats defined as data, such as formats stored or sent from a server. A
  `FormatRef` names a built-in formatter such as `'millions'`, or an app preset added with
  `Formats.register()`. `Formats.format()` and `Formats.getFormatter()` render one, and
  `Formats.validate()` and `Formats.getSchema()` check references.
* Added `Column.format`, which takes a `FormatRef`. The pre-built `number` and date column specs now
  set `format` in place of `textRenderer`, so `{...number, format: 'millions'}` takes the millions
  format.
* Added `GridConfig.cellSelectionModel` for Excel-style cell range selection, with ranges readable
  from `GridModel.cellSelectionModel` and set from code with its `selectRangeAsync()`. It requires
  AG Grid Enterprise's `CellSelectionModule`. Set `GridFindField.mode` to `cells` to find and select
  matching cells, and `includeHeaders` to match column headers too.
* Added `GridFindField.enableHotkey`, to let Ctrl+F focus the field in place of the browser's find,
  and `GridModel.ensureColumnVisibleAsync()`, which scrolls to a column.
* Added a default tooltip to grid column and group headers with no `headerTooltip`. It shows the
  full name and any `description`. Set `headerTooltip: null` to turn it off.
* Added the observable `GridModel.isRestoringDefaults`, true while `restoreDefaultsAsync()` runs. A
  mounted grid now applies changes to `GridModel.showGroupRowCounts` and `groupRowHeight`.
* Added `ColLibraryConfig.groupSortFn`, which sets the order of the Column Library's `chooserGroup`
  groups.
* Added the `EXTERNAL` Cube aggregator, for measures only the data source can roll up, such as VaR.
  Load its group values with `Cube.loadExternalAggregatesAsync()` and
  `updateExternalAggregatesAsync()`. `View.groupShape` describes what to fetch for each group row.
* Added `MaxByAggregator` and `MinByAggregator`, which take the value of the leaf with the greatest
  or least value of a second field, such as the latest price by date.
* Added `KeyedUniqueAggregator`, to roll up a value copied onto leaves from a coarser key, such as a
  fund's NAV on each position. Other rows combine each key's value once with `acrossKeys`, or show
  null.
* Added `Aggregator.dependsOnFilter`, for a custom aggregator whose value depends on the View's
  filter, and `CubeGridConfig.labelColumnSpec`, to customize the default label column.
* Added keyboard support to desktop menus, and `MenuItem.rightElement` for a control at the right
  edge of an item. Menus in a popover now cap their height and scroll.
* Added `MenuItem.href` and `MenuItem.target` to render a menu item as a link. A right-click on a
  link shows the browser's own menu.
* Added `showContextMenu` to `@xh/hoist/desktop/cmp/contextmenu`, to open a context menu at a point
  from code. It takes the same arguments as the Blueprint function it replaces.
* Added `SplitButton`, a button for a primary action joined to a menu of related actions, and
  `ButtonProps.size` and `ButtonProps.loading`, which shows a spinner while a task runs.
* Added desktop `FormField.size` and `FormField.labelSide`. A toolbar of fields with
  `labelSide: 'top'` grows to fit their labels.
* Added `RadioInput` to mobile and `SearchInput` to desktop. Mobile inputs gain the desktop props
  they lacked, such as `leftElement` and `Select.enableMulti`.
* Added `size` to `Picker`, `IconPicker`, `DateRangePicker`, `SegmentedControl` and `IntentInput`,
  and `TextInput.inputMode`, to pick the on-screen keyboard on touch devices.
* Added `compact` to `StatCard.size`, and `StatCard.titleSide`. In a horizontal desktop toolbar or
  panel header, a card now defaults to `compact`, draws no border or background, and does not show
  its `intent` or `accent`.
* Buttons, inputs and `StatCard`s placed in a desktop `Banner` now size and lay out as they do in a
  toolbar.
* Added Home, End, PageUp and PageDown keys to desktop `Slider` handles.
* `AppBarProps.leftItems` and `rightItems` now take `'-'` for a separator.
* `ViewManagerConfig.viewMenuItemFn` now also takes a `MenuItem` config.
* Added `testId` support for more of the UI, such as `FormField` messages, grid context menus,
  `Panel` titles and toasts. `XH.getModelByTestId()` finds a `TabContainerModel`. A pointer click on
  the testId element of a `Checkbox`, `SwitchInput` or `RadioInput` option now toggles it, and an
  `active` button sets `aria-pressed`. See `docs/test-automation.md`.
* `@xh/hoist/mobx` now re-exports MobX `createAtom` and its `IAtom` type.
* `useOnVisibleChange` and `observeVisibleChange` now take a `debounce` option, as `useOnResize`
  does.
* Added `Icon.gripVertical()`.

### 🐞 Bug Fixes

* Fixed `DashContainer` tabs parsing view titles as HTML. Markup in a title, such as a user's rename
  restored from saved or shared state, could run script. Tabs now show titles as text.
* Fixed the built-in desktop menus for `ViewManager`, the app menu, `TabSwitcher` overflow and
  chooser favorites. Their submenus now stay open as the pointer leaves, and right-click no longer
  shows the browser's context menu.
* Fixed desktop toasts showing more than once when several appeared together on first use, such as
  at startup.
* Fixed `addReaction()` and `addAutorun()` starting a reaction on an already destroyed object.
* Fixed `TrackService` and `PrefService` leaving an unhandled promise rejection when a background
  push failed. Both now log the failure, and `PrefService` also reports it to the server.
* Fixed app startup saving the default `xhSizingMode` pref for any user without a saved mode.
* Fixed `Chart` and `TreeMap` leaking a Highcharts resize observer on each rebuild, and `Chart`
  building its chart twice when its config and series count change together.
* Fixed `useOnResize` and `observeResize` with a `debounce` still running their handler once
  disconnected, such as after a `TreeMap` unmounts.
* Fixed a truncated grid header with a `description` not showing its full name on hover.
* Fixed `StoreFilterField` and `GridFindField` matching empty values to a query such as "null".
* Fixed `GridFindField` step buttons taking focus from the input, which stopped Enter and the arrow
  keys from stepping.
* Fixed `FilterChooserFieldSpec` rescanning every source record on each Store update. Specs now load
  suggested values when the user queries.
* Fixed the column filter Custom tab so a field's `inputProps.options` replaces its `values` in the
  select.
* Fixed Escape with the grid date editor's calendar open, which also cancelled the edit.
* Fixed grid context submenus taking a fixed width, and focused cells shifting their content in
  grids without cell borders.
* Fixed Cube `View` in-place updates reusing the previous `AggregationContext`. Custom aggregators
  that cache in `context.appData` could show stale group values.
* Fixed `CubeGridModel`'s default label column showing "Cube Label" in the column chooser and as its
  header tooltip.
* Fixed layout props that `Picker`, `DateInput`, `NumberInput`, `SegmentedControl` and `IntentInput`
  ignored, and inputs such as `TextArea` and `Select` that changed size with their parent.
* Fixed validation display. Text no longer shifts when a field turns invalid, `Picker` and
  `IconPicker` now show validation states, and a read-only `FormField` no longer shows its message.
* Fixed focus and keyboard bugs in checkboxes, switches and radios, including `RadioInput.focus()`,
  `blur()` and arrow keys.
* Fixed mobile text inputs. `NumberInput` left float artifacts with shorthand units, `id`,
  `autoFocus` and `inputRef` did nothing, and `SearchInput` had no clear button. An empty
  `SearchInput` now commits `null`, not `''`.
* Fixed the `DateInput` calendar changing width as it moves between months.
* Fixed the alignment of desktop `FormField` side labels, most visibly in toolbars. `FormField` now
  shows a read-only list of plain values as a comma-separated list, not as JSON.
* Fixed desktop `Slider` drawing its value label over the axis label of a nearby tick.
* Fixed vertical `TabSwitcher` not scrolling when its tabs do not fit, and `TabSwitcher` icons
  sitting above the center of their label.
* Fixed `GroupingChooser` and `DateRangePicker` staying open when the button of another instance is
  clicked, and `GroupingChooser` staying open across a route change. `GroupingChooser` rows no
  longer drift from the pointer during a drag.
* Fixed `DashCanvas` `autoHeight` widgets clipping their content.
* Restored the left padding on `DataView` group rows.
* `AppMenuButton` now has an accessible name, "App menu", on desktop and mobile.
* Fixed the mobile `ColChooser` throwing an error when a column's button was tapped, a regression in
  v91.0.0, and the mobile `GroupingChooser` overflowing a crowded toolbar.

### ⚙️ Technical

* Deprecated `appBarSeparator`. Use `'-'` in `AppBarProps.leftItems` or `rightItems`, or
  `toolbarSep`.
* Deprecated `DateInputProps.popoverModifiers`, which now has no effect. Use `popoverPosition` and
  `popoverBoundary`.
* Deprecated desktop `FormField.inline`, for removal in v94. Use `labelSide: 'left'`.
* Deprecated the `compact` prop of `Picker`, `SegmentedControl` and `IntentInput`. Use
  `size: 'compact'`.
* Improved the speed of number formatters and their renderers, which speeds up passes that format
  every record, such as autosize. Improved `Grid` scrolling with row grouping or tree data.
* In development builds, `Column` warns when a `format` can replace its `renderer` with a text
  renderer, and gives the `format` to use. Text renderers render and autosize much faster.
* Added `@xh/hoist/kit/react-grid-layout`, which re-exports react-grid-layout with element factories
  and its stylesheet.
* Improved read speed of pivoted Cube `View` group rows. A pivot cell with no data is now present on
  the row as `null`, where it was previously absent.

### ⚙️ Typescript API Adjustments

* Replaced Blueprint types in Hoist's public desktop props with Hoist-owned types.
    * Added `PopoverPosition` and `PopoverBoundary` to `@xh/hoist/cmp/popover`. They type the
      `*Position` and `*Boundary` props and take the same string values as before.
    * `ButtonProps` and `ButtonGroupProps` no longer extend Blueprint's props. They drop
      Blueprint-only props such as `alignText`, `fill`, `large` and `small`.
    * `MenuButtonProps.popoverProps` now takes `Partial<PopoverProps>`, on desktop and mobile.
    * `HotkeyConfig` in `@xh/hoist/desktop/hooks` is now Hoist's own type.
* Mobile `ButtonProps` and `ButtonGroupProps` now extend the same HTML attribute types as desktop's.
* Element specs accept HTML data attributes, such as `div({'data-id': id})`.
* Widened the `cellClassRules` params on `TextRenderer` to AG Grid's `CellClassParams`, matching
  `Column.cellClassRules`. A rule can read the record as `params.data`.
* Added `LayoutProps` to the props types of `SegmentedControl`, `IntentInput` and `SearchInput`.
* `Select.rsOptions` is typed as react-select's props, so a misspelled or mistyped option is a
  compile error.

### 🤖 AI Docs + Tooling

* Added a Theming concept doc, `docs/theming.md`. It covers the neutral ramp, surfaces, intent
  colors, contrast rules and recipes to re-skin a theme.

### ✨ Styles

* Refreshed the light and dark themes. Surfaces, borders and text come from a new neutral ramp,
  `--xh-neutral-0` to `--xh-neutral-11`. Set `--xh-neutral-hue` and `--xh-neutral-tint` to re-tint a
  whole theme. Charts have new series palettes.
* Adjusted the intent and named colors so that a white label and colored text meet 4.5:1 contrast.
  Added a text variant of each named color, such as `--xh-red-text-color`, with a matching utility
  class.
* Added `--xh-shadow-color` and the elevation scale `--xh-box-shadow-small`, `--xh-box-shadow` and
  `--xh-box-shadow-large`, which every floating element now reads.
* Changed the focus ring to one solid blue ring that meets 3:1 contrast in both themes.
* Inputs on both platforms share one input box with a shadow edge, and one set of checkbox, switch
  and radio styles. `Picker` and the other trigger inputs draw as inputs. Inputs support OS
  forced-colors themes.
* Mobile dialogs are now borderless cards with large corners that fade in. In dark theme, mobile
  dialogs, drawers and popovers sit on a raised surface. These are new mobile defaults for the
  `--xh-popup-*` vars.
* Hoist's built-in dialogs, such as messages, About and Options, now pad their content with the
  standard panel padding.
* Desktop dialog titles now read `--xh-popup-title-font-size` and are a little larger. Set that var
  to `14px` to keep the old size.
* Changed the grid `tags` column and `tagsRenderer` to show each tag as a minimal `Chip`. The
  `xh-tags-renderer__tag` class remains on each tag.
* Changed `FilterChooser` favorites, the version tags in the changelog dialog and several Admin
  Console labels to render as `Chip`s. Removed `xh-filter-chooser-favorite__tag`,
  `xh-changelog__version__tag--current` and `--unreleased`. Renamed `xh-value-type-badge` to
  `xh-value-type-chip`.
* Rebuilt `GroupingChooser` on `SortableList`. Removed the `xh-grouping-chooser__row--dragging`,
  `xh-grouping-chooser__row__grabber` and `xh-grouping-chooser__add-control__icon` classes.
* A `FormField` label keeps its color when the field is invalid.
* The `highlights` and `colors` tree styles fill expanded parent rows only.
* Mobile buttons have a larger minimum width. On mobile, `--xh-viewport-bg` fills only the safe-area
  padding.
* Set `StatCard` titles and details to `--xh-font-size-small`.
* Added `--xh-button-*`, `--xh-chip-*` and `--xh-sortable-list-*` vars, `--xh-grid-range-bg` and
  `--xh-grid-range-border-color` for selected cell ranges, and `--xh-about-dialog-width`.
* Added vars for chart colors, scrollbars, body line height, tab height, the active tab indicator,
  toolbar padding and grid font features. Added the `.xh-caps` class and `--xh-caps-*` vars for a
  caps label style.

### 📚 Libraries

* @blueprintjs/core `removed`
* @hello-pangea/dnd `removed`
* sass-material-colors `removed`
* @dnd-kit/react, @dnd-kit/dom and @dnd-kit/abstract `added @ 0.5`
* @xh/hoist-dev-utils `16.6 → 17.0`
* react-grid-layout `2.2 → 2.4` - removes the 2.2 pin from v90.1. 2.4 fixes the drag lag that 2.3
  introduced.
* @auth0/auth0-spa-js `2.30 → 2.31`
* swiper `14.4 → 14.5`

## 91.2.0 - 2026-11-27

### 🎁 New Features

* Added `ExpandCycleButton`, now the recommended toolbar control for grouped grids. Each click
  expands one more level, or collapses all once fully expanded. See `GridModel.cycleExpandLevel()`.
* The expand/collapse icon in a tree column header now steps through levels the same way. Use the
  grid context menu's "Expand All" to open every level at once.
* `runner().span()`, `runner().timer()` and `runner().counter()` all take either a name with
  optional tags or a config object. Each accepts `useNamePrefix: false` to use a name without the
  caller's `telemetryPrefix`, as in hoist-core.

### 🐞 Bug Fixes

* Fixed the `DateInput` calendar's month and year menus running under its previous/next arrows with
  wider fonts such as Inter.
* Fixed `BaseOAuthClient` auto-refresh requesting lazy access tokens before the app first loads
  them, including tokens a user may not be permitted to get.
* Fixed Blueprint popovers, menus, tooltips and dialogs rendering in the system font instead of
  `--xh-font-family`.
* `runner().timer()` and `runner().counter()` now prepend the caller's `telemetryPrefix` to metric
  names, as they already did for span names. A name that already starts with the prefix is used as
  given. Apps that passed short metric names from a class with a `telemetryPrefix` will see those
  metrics renamed.

### ✨ Styles

* Restyled menu headings as small, muted, uppercase labels, and fixed their spacing in grid context
  menus. Added `--xh-menu-heading-*` vars to customize them.
* Matched the font weight of grid menu items to other menus. Added `--xh-menu-item-font-weight` to
  customize it.

## 91.1.0 - 2026-11-24

### 🎁 New Features

* Enhanced `ChangelogDialog` to render release notes as markdown, and refreshed its layout to show
  each version's release date and a "Current" or "Unreleased" tag. Markdown needs
  `@xh/hoist-dev-utils` 16.6. `ChangelogVersion` adds `date` and `isUnreleased`.

### 🐞 Bug Fixes

* Fixed `ChangelogService` showing the "What's New" prompt for an unreleased SNAPSHOT version, which
  a user could never mark as read.
* Fixed potential memory leaks in grid column header filters, mobile `Navigator`, `Sparkline`
  tooltips, `DashContainer`, Hoist components, and the `useOnResize`, `useOnVisibleChange` and
  `useOnScroll` hooks.
* Fixed mobile `GroupingChooser` button rendering without its label, a regression in v91.
* Fixed mobile `Button` ignoring `children`. It now renders them after `text`, as the desktop
  `Button` does.
* Fixed mobile `Button` ignoring a margin set by an app or component class, a regression in v90.

### ⚙️ Technical

* `InstanceManager` now holds models, stores, cubes and views weakly, so models that are never
  destroyed can still be garbage collected.

## 91.0.0 - 2026-11-20

### 💥 Breaking Changes (upgrade difficulty: 🟠 MEDIUM - CSS variables)

See [`docs/upgrade-notes/v91-upgrade-notes.md`](docs/upgrade-notes/v91-upgrade-notes.md) for
detailed, step-by-step upgrade instructions with before/after code examples.

* Requires `hoist-core >= 45.0.0`, enforced at startup. Upgrade both together.
* Requires AG Grid `36.3` or later, to avoid a performance issue in `36.2`. Bump the
  `ag-grid-community` and `ag-grid-react` dependencies, and `ag-grid-enterprise` if used.
* Overhauled Hoist's CSS custom properties onto a simpler, consistently named baseline. Run
  `docs/codemod/v91/codemod-css-vars.mjs` to migrate app stylesheets and code.
    * Removed the unprefixed override hooks, such as `--grid-bg` and `--pad`. Apps now set the
      `--xh-*` variables directly on `body.xh-app`, which now wins over Hoist's defaults in every
      theme and platform combination. Overrides set on `:root` or `html` no longer have any effect,
      and Hoist logs a development-mode warning naming any it finds.
    * Size variables now hold lengths with units (`--xh-spacing: 10px`), and every `-px` companion
      (`--xh-pad-px`, `--xh-font-size-px`, etc.) was removed - read the base variable instead.
      Hoist logs a development-mode warning if a size variable resolves to a bare number.
    * Renamed variables to follow one naming grammar, such as `--xh-pad` -> `--xh-spacing`,
      `--xh-tbar-*` -> `--xh-toolbar-*`, `--xh-grid-bg-hover` -> `--xh-grid-row-hover-bg`.
    * Removed `--xh-chart-bg`, `--xh-tab-border-width`, `--xh-toolbar-button-bg`, and
      `--xh-resizable-button-bg` and `-icon-color`, none of which had any effect.
* `Mask` now renders inline desktop masks as a plain `div` with the class `xh-mask--inline`, not a
  Blueprint overlay. Showing a mask no longer forces a browser layout. Restyle any app CSS that
  targets `.bp6-overlay` classes within an inline mask, or use `--xh-mask-bg`.
* `FetchService` now sends a request with no `method` as a GET, even when it sets `params`. Before,
  `params` made it a POST with a form-encoded body. Set `method: 'POST'` on calls that change data,
  send credentials, or send large params - see Step 7 of the upgrade notes.
* Removed the bundled stdio MCP server and the `hoist-mcp`, `hoist-docs` and `hoist-ts` CLIs. Add
  [Hoist Docs](https://github.com/xh/hoist-docs) (`@xh/hoist-docs`) as a `client-app` dev
  dependency and point `.mcp.json` at it instead - see the upgrade notes.

### 🎁 New Features

* Element factories and `createElement` now take child elements via the standard React `children`
  key. The `item` and `items` keys still work as aliases, but a future major version will remove
  them. A factory passes an array of `children` as rest arguments, so the array needs no keys.
    * If a spec sets `children` and a legacy key, only `children` renders and Hoist logs a warning.
    * To convert an app, upgrade to v91 and run `codemod-items-to-children.mjs` from the installed
      `@xh/hoist/docs/codemod/v91` folder. See Step 6 of the upgrade notes. It edits factory
      examples in markdown docs only with `--fix-docs`.
* Added `PropertyTable` to `@xh/hoist/cmp/propertytable`, a display-only list of labeled
  values, such as the fields of a record in a detail panel. It lays out its `entries` in aligned
  columns that fit the available width, with each label to the left of or above its value.
* Added `ProgressBar` to `@xh/hoist/cmp/progressbar`, a cross-platform bar that shows a value
  against a maximum, with an optional label, figure, `intent` and `target` marker. Set
  `indeterminate` for work of unknown length.
* Added `Callout` to `@xh/hoist/cmp/callout`, a cross-platform note set off within content, with
  an `intent`, its icon, an optional `title`, a body and a `compact` size. Use it inside content,
  and `Banner` for a status strip in panel chrome.
* Added `Icon.forIntent()` and the `intentPrimary`, `intentSuccess`, `intentWarning` and
  `intentDanger` icon aliases. `Banner` and `Callout` use them, so an app can replace an intent's
  icon via `Icon.register()` with `replace: true`.
* Added `Separator` to `@xh/hoist/cmp/layout`, a horizontal or `vertical` rule that divides
  content, with an optional `label` within the rule.
* Added `scrollIntoViewWithin` to `@xh/hoist/utils/js`, to scroll a container just far enough to
  show an element inside it, without moving any scrolling panel or page around the container.
* Added `isBlankNode` to `@xh/hoist/utils/react`, to test whether a node renders no content, such
  as null, false, a blank string or an array of these.
* Added `DashCanvasConfig.preventCollision` to block a drag or resize into space taken by another
  view. Combine with `compact: false` for a free-form canvas where views stay where users put them.
* Added `Sparkline` to `@xh/hoist/cmp/sparkline`, a small inline trend chart in plain SVG for a
  `StatCard` or a grid cell. It draws a `line`, `area` or `bar` series, colored with `colorBy` by
  `intent`, by its trend, or by the sign of each part, with optional `markers` and a `tooltip`.
* `useLocalModel()` now works in a component with `model: false`, with no need for a placeholder
  model spec.
* Added `XH.hasRoute()` to check if a route exists. Call it before `XH.router.buildPath()` or
  `buildUrl()` with a name that may not be registered, as both throw for an unknown route.
* Added `Panel.headerIntent` on desktop and mobile, to give a panel's header a solid intent
  background. Its title, icon and minimal header buttons render in white, set by the new
  `--xh-panel-title-intent-text-color` variable.
* Added `ViewManager.buttonTextMode` to choose the text of the desktop menu button: the selected
  view's `name` (default), its `fullPath`, such as `My Views › Reports › Monthly`, the pluralized
  view `type`, or `null` for an icon-only button.

### 🐞 Bug Fixes

* Fixed mobile `FormField` ignoring the `--xh-form-field-inline-label-*` custom properties for
  inline labels.
* Fixed `StatCard` titles and values not lining up across a `StatCardStrip` whose cards differ in
  height. A card now starts its content at the top. Set `--xh-stat-card-justify-content` to change.
* Fixed `TreeMap` drawing nodes in an invalid color when every heat value was zero, or `maxHeat`
  was zero. Those nodes now take the neutral color.
* Fixed `TreeMap` showing its empty placeholder for a moment on mount, and when records arrived
  in an empty map. `TreeMapModel` now reads the first records of its store at once. Later
  changes are debounced as before.
* Fixed several desktop `Slider` display issues: clipped labels and handles, hangs on extreme
  scales, a missing dark-theme track, and excess height in a standard `Toolbar`.
* Fixed a crash in a desktop `Toolbar` with `enableOverflowMenu: true` and only one item.
* Fixed a TypeScript 5.9 type check of Hoist sources failing when `lib` lacks `dom.iterable`, a
  regression in v90.
* Fixed desktop `TabSwitcher` with `enableOverflow: true`, and `DynamicTabSwitcher` when its tabs
  overflow, moving a scrolling panel or page around them to show the active tab. Each now scrolls
  only its own tab strip.
* Fixed a component with a `uses()` model crashing with a React hooks error when its model went
  missing between renders, such as after a dev-server hot reload of the model class. The component
  now shows its "No model found" placeholder.
* Fixed `ViewportSizeModel` occasionally throwing at startup in a browser with no orientation API,
  when it checked orientation before its first measure. It now measures the viewport at once.
* Fixed `XH.installServicesAsync()` creating and initializing a new instance of a service that was
  already installed, before it threw. It now rejects a duplicate before creating any instance.

### ⚙️ Technical

* `StoreRecord.getValues()` is faster for records with many fields, and so is spreading or copying
  its result.
* Grid autosizing now stops when its grid unmounts or is destroyed partway through a pass.
* The desktop column chooser now builds its grids on first open and syncs them to the grid's
  column state only while open. Apps with many grids that set `colChooserModel` now hold far fewer
  `GridModel` and `Store` instances.
* `TreeMap` now logs a console warning when Highcharts has no color axis, which leaves every node
  in one default color. Import `highcharts/modules/heatmap` or `highcharts/modules/coloraxis`
  before `highcharts/modules/treemap` in `Bootstrap.ts`.
* Element factories now log a console warning when passed directly as an array callback
  (`items.map(span)`), which renders each item's index and the whole array, or when given a spec
  that is not a plain object, which renders as a child.

### ⚙️ Typescript API Adjustments

* `ElementSpec.children` takes the type of the component's own `children` prop when it declares
  one, such as a render function.
* `AppOptionSpec.formField` is now typed as a loose element spec instead of `any`.
* `ElementFactory` now lists its spec signature last, so a malformed spec reports the real problem
  (a missing prop, or a misspelled one with a suggested fix) instead of an error about `ReactNode`.

### ✨ Styles

* Added CSS variables for concerns some components lacked: `--xh-input-border-radius`,
  `--xh-popup-border-radius`, `--xh-title-font-weight` (with `--xh-panel-title-font-weight`,
  `--xh-popup-title-font-weight` and `--xh-card-header-font-weight`), `--xh-tab-font-weight` and
  `--xh-tab-active-indicator-color`.
* Mobile tabs now read the `--xh-tab-*` variables, and mobile dialogs read `--xh-popup-bg` and
  `--xh-popup-title-font-family`, as on desktop.
* Added `--xh-popover-arrow-color`, `-bg`, `-border-color`, `-border-radius` and `-border-width`,
  and extended `--xh-popover-box-shadow` to desktop. Desktop and mobile popovers read them. They
  default to the matching `--xh-popup-*` variables, so the popup border width and radius now reach
  popovers too.
* Gave popovers a stronger border and shadow than dialogs, so they stand out over busy content such
  as a grid. In dark theme the border is lighter and has a dark halo. The popover arrow now takes
  the border color. The `Select` dropdown and the grid context menu use the same frame.
* Desktop popovers now fill with `--xh-popover-bg` in dark theme, not Blueprint's own gray. A menu
  that fills a popover no longer draws a second border inside it.
* Desktop popovers now stay clear of the viewport edge, so their border shows on every side.
  Set `modifiers.preventOverflow` or `modifiers.flip` padding on a popover to change it.
* Added `.xh-border-rounded` for a solid border with rounded corners, and `.xh-rounded` for rounded
  corners with no border. Both use `--xh-border-radius`.
* Removed `!important` from the `.xh-border-top`, `-right`, `-bottom` and `-left`, `.xh-pad-none`
  and `.xh-margin-none` utility classes, to match the other utility classes. Inline styles,
  including layout props such as `padding`, now win over them. Check any use that relied on them to
  override a more specific rule or an inline style.
* Desktop `Select` now rounds its corners to match other inputs. A desktop `TabSwitcher` placed at
  the bottom now marks its active tab in the active tab color, as one at the top does, rather than
  in the resting text color.
* Desktop `SegmentedControl` now looks disabled when `disabled`, matching other disabled inputs
  such as `DateInput`.

### 🤖 AI Docs + Tooling

* Moved MCP docs and symbol tooling to [Hoist Docs](https://github.com/xh/hoist-docs)
  (`@xh/hoist-docs`), one MCP server for hoist-react and hoist-core. Apps add it as a dev
  dependency. It answers for the app's installed Hoist versions, and tools keep their names and
  output.
* `@xh/hoist` now ships its Hoist Docs index, so every build, snapshots included, carries docs for
  exactly its own code. Companion libraries can do the same. See
  [Companion Library Docs](docs/companion-library-docs.md).
* Removed the MCP-only dependencies `@modelcontextprotocol/sdk`, `zod`, `commander`, `minisearch`
  and `tsx`. Apps no longer install them. `ts-morph` stays, for the v91 `items` to `children`
  codemod.

### 📚 Libraries

* @azure/msal-common `removed` - Hoist used it only for a type. It still installs with
  @azure/msal-browser, which pins its own copy, so apps no longer get a second one.
* jsdom `30 → 30 || 31` - optional peer

## 90.1.0 - 2026-11-13

### 🎁 New Features

* Added `CubeGrid` and `CubeGridModel` (`@xh/hoist/cmp/cubegrid`), a grid bound to a Cube View.
  Create it from an existing `view` or from a `cube` and `query`. When the query pivots, it adds a
  column group per pivot path. Set pivot options with `pivotConfig`. Its `CubeGridPivotModel` holds
  them as bindable state for a pivot picker. See the [CubeGrid README](cmp/cubegrid/README.md).
* Added Cube pivoting. Set `QueryConfig.pivot` to slice a View's measures across extra `dimensions`
  as columns. `Cube.measures` lists the measures, and `ViewResult.paths` and `cellFields` describe
  the cells. See `PivotSpec` and the [Cube README](data/cube/README.md#pivoting-with-pivot).
* Added `ViewResult.exception`. A View that declines its data with a routine `HoistException`, such
  as a pivot over `maxPivotPaths`, publishes the exception and empties its result rather than
  throwing. `CubeGrid` shows an `ErrorMessage` in place of the grid.
* Every grid-bound field, button and label now takes any `GridLikeModel` via its `gridModel` prop or
  from context, such as a `ZoneGridModel`, `DataViewModel` or `CubeGridModel`. This covers
  `StoreFilterField`, `GridFindField`, `GridCountLabel` and the grid toolbar buttons.
* `StoreFilterField` and `GridFindField` bound to a `DataViewModel` search every field.
* Added `PdfViewer` and `PdfViewerModel` in `@xh/hoist/cmp/pdfviewer`, built on Mozilla's pdf.js,
  with a toolbar for paging, zoom, find, rotation and download. Apps opt in by adding `pdfjs-dist`
  to their dependencies, with no bootstrap or build config.
* Added two Cube aggregators. `MedianAggregator`, aliased as the `'MEDIAN'` token, takes the median
  of a measure over every leaf beneath a row. `SumIfSameAggregator` sums a measure only where every
  leaf with a value shares a second field, such as a currency.
* Added `StatCard` and `StatCardStrip` to `@xh/hoist/cmp/statcard`, for calling out key figures
  above a grid or in a detail panel. Set `size: 'large'` for a headline figure.
* Added `Field.shortDisplayName`, a shorter name for headers. A grid column takes it as its default
  `headerName` unless it sets its own `displayName`. The column chooser, menus and exports keep
  `displayName`.
* Added `ColumnGroupSpec.chooserName` to set a group's name in the desktop column chooser, for a
  `headerName` that is a function or element.
* Added the `ComponentSize` type to `@xh/hoist/core` for a component's `size` prop, with `compact`,
  `standard` and `large` values.
* Added `Icon.magnifyingGlassPlus()` and `Icon.magnifyingGlassMinus()` (aliased as `Icon.zoomIn()`
  and `Icon.zoomOut()`), plus `Icon.rotateRight()`.

### 🐞 Bug Fixes

* The grid header's "Pin Column" menu is no longer offered for a column with `movable: false`.
* Fixed the impersonation bar re-requesting its list of users without end when the server returned
  no users other than the current one.
* Fixed `DashCanvas` reverting a layout change when two layout writes landed close together, for
  example two `autoHeight` views resizing during load. The revert could loop until React error #185.
* Fixed grids scrolling diagonally on trackpad gestures under AG Grid 36.
* Fixed `DashCanvas` widgets lagging behind the pointer while dragged or resized.

### ⚙️ Typescript API Adjustments

* Added `GridLikeModel`, the interface for a `GridModel` or a model wrapping one, with
  `innerGridModel` to reach the `GridModel` behind it.
* Added `GridSelectOptions`, `GridSelectFirstOptions` and `GridEnsureVisibleOptions`, the option
  types of `GridModel.selectAsync`, `selectFirstAsync` and `ensureSelectionVisibleAsync`. The
  `ZoneGridModel` and `DataViewModel` delegates now accept every option the `GridModel` methods
  take.

### 🤖 AI Docs + Tooling

* Fixed the `hoist-ts` CLI and MCP symbol tools giving a file import path for every symbol when run
  from an app's installed `@xh/hoist`. They now give the package barrel, such as
  `@xh/hoist/cmp/grid`.

### ✨ Styles

* Grid column group headers show their expand/collapse control right after the label, as a chevron
  pointing down when expanded and right when collapsed, matching tree rows.

### 📚 Libraries

* react-grid-layout `2.3 → 2.2` - pinned to avoid a drag lag in 2.3.

## 90.0.0 - 2026-11-02

### 💥 Breaking Changes (upgrade difficulty: 🟢 LOW - number formats, column specs, Onsen, router5 8)

See [`docs/upgrade-notes/v90-upgrade-notes.md`](docs/upgrade-notes/v90-upgrade-notes.md) for
detailed, step-by-step upgrade instructions with before/after code examples.

* Replaced numbro with `Intl.NumberFormat` in `fmtNumber` and the formatters built on it.
  Removed `NumberFormatOptions.formatConfig`, which took a numbro format. Use `precision`,
  `zeroPad` and `withCommas` instead. Edge cases such as negative ties and `Infinity` now render
  differently.
* The built-in `number`, `date`, `dateTime`, `dateTimeSec`, `time`, `compactDate` and `localDate`
  column specs now set a `textRenderer` in place of a `renderer`. Their cells are plain, and code
  that reads their `renderer` finds none.
* Moved the `*Renderer` factories, such as `numberRenderer` and `compactDateRenderer`, out of
  `format/FormatNumber.ts` and `format/FormatDate.ts`. Import them from `@xh/hoist/format`.
* An app that imports a library Hoist no longer depends on, such as `semver` or `store2`, must
  declare it in its own `package.json`. The Libraries section below lists each removed library.
* Updated router5 to 8.0. An app that declares its own `router5` must match it, or drop the
  dependency and type its routes with `HoistRoute` from `@xh/hoist/core`. `XH.router.buildPath()`
  and `buildUrl()` now throw for an unknown route name, where they returned `null`.
* Desktop `DateInput` now renders its calendar with react-day-picker 10, as the mobile `DateInput`
  already did, and its time picker is Hoist's own 24-hour control. `dayPickerProps` now takes
  react-day-picker 10 props - see the upgrade notes for the renames from v8. Removed
  `timePickerProps`, which took Blueprint `TimePicker` options such as `useAmPm`.
* Removed `datePicker` and `DatePicker` from `@xh/hoist/kit/blueprint`. Render `dayPicker` from
  `@xh/hoist/kit/react-day-picker` instead.
* Removed `WindowedSelect` and `reactWindowedSelect` from `@xh/hoist/kit/react-select`. Desktop
  `Select` windows large option lists itself, so `enableWindowed` works as before.
* Mobile components now render plain elements under `xh-` class names, in place of Onsen UI custom
  elements, and `@xh/hoist/kit/onsen` is removed. App SCSS that targeted Onsen's class names or
  CSS variables must target Hoist's instead.
* Mobile components now render in the app font, not the system font that Onsen applied.
* Removed the `modifier` prop from mobile buttons and inputs. It passed an Onsen modifier string and
  has no equivalent.
* Mobile `Checkbox` and `SwitchInput` now put their `testId` on the native `<input>` rather than
  on a wrapper, as on desktop.
* Desktop panel splitters now use new `--xh-panel-splitter-*` CSS variables and an
  `.xh-panel-splitter` class, in place of the `--xh-resizable-*` variables and `.xh-resizable-*`
  classes. The `--xh-resizable-*` variables still style `DashContainer` and `SplitTreeMap`.
* `PanelConfig.showHeaderCollapseButton` now defaults to `false` on an expanded panel whose
  splitter shows a collapse button.

### 🎁 New Features

* Added `Column.textRenderer`, a function that returns a cell's display text. AG Grid writes the
  text into a plain cell, with no React component. The `numberTextRenderer`, `dateTextRenderer` and
  sibling factories in `@xh/hoist/format` build one, with `colorSpec` and ledger alignment as cell
  classes. `Column.resolvedRenderer` returns whichever of `renderer` and `textRenderer` is set.
* Added `ColorClassSpec`, a `colorSpec` type that holds class names only. Renderer and text renderer
  factories both accept it, so apps can share one spec between them.
* Added `GridModel.headerContextMenu`, a context menu shown on right-click of a desktop grid column
  header. By default it sorts, pins, hides and autosizes the clicked column and opens the column
  chooser. Set `false` to show none. Grids that disable `contextMenu` get no header menu by default.
* Added `sort`, `pinColumn`, `hideColumn` and `autosizeColumn` grid menu tokens, which act on the
  clicked column, and `Column.availableSorts`. The `sort` token offers one item per sort the column
  offers.
* Redesigned desktop panel splitters as a 1px line with a wider invisible grab area. An accent
  line and collapse button fade in on hover. Splitters also support keyboard resizing,
  double-click to reset size, and drag-to-collapse.
* Added a clickable strip for collapsed panels that have no title or icon, so they stay easy to find
  and expand. A single click on any collapsed panel header now expands the panel.
* Added `genRandomId()` and `genUuid()` to `@xh/hoist/utils/js`, for short random alphanumeric IDs
  and version 4 UUIDs. `genUuid()` works on plain HTTP, where browsers omit `crypto.randomUUID()`.
* Added `htmlButton`, `mark` and `caption` element factories to `@xh/hoist/cmp/layout`.
* Mobile `TabContainer` now applies `${testId}-switcher` to its switcher and
  `${testId}-switcher-${tabId}` to each switcher button, as on desktop.
* Added "Purge Connections" buttons to the Admin Console Connection Pool Monitor, to close all
  pooled JDBC connections on one instance or across the cluster. Requires hoist-core v44+.
* `@debounced` methods now do nothing once their `HoistBase` owner is destroyed, including a call
  pending at destroy.

### 🐞 Bug Fixes

* Fixed `GridModel.localExport` exporting blanks for a column with an `agOptions.valueFormatter`.
  It now exports every cell's raw value, as copy and `exportAsync` do.
* Fixed a column's `agOptions.cellClassRules` replacing its own `cellClassRules`, flags and editable
  styling. They now add to them, and win for a class that both define.
* Fixed column group borders not following their columns when reordered or hidden via the column
  chooser.
* Fixed grid row borders and the row drag drop line stopping at the last column when the columns
  do not fill the grid's width. Both now span the full row, as they did before AG Grid 36.
* Fixed a spec file in `@xh/hoist/test-support` failing with an unhandled error when it ended
  within 5 seconds of boot.
* Fixed desktop `Select` waiting on its selected option after its menu closed or it unmounted. The
  wait could scroll another select's menu, or leave an unhandled rejection after five seconds.
* Fixed `ViewManagerModel` refreshes reverting a pin or auto-save change whose write was still
  debounced or in flight.
* Fixed `ViewManagerModel` sending overlapping user state writes, which could fail on the server
  and lose a pin, auto-save or current view change. It now sends one write per burst of changes.
* Fixed mobile `TabContainer` not rendering a tab with `excludeFromSwitcher`, so activating one
  showed nothing. Such tabs now render as on desktop, only without a switcher button.
* Fixed mobile `TextInput`, `NumberInput` and `SearchInput` applying `domAttrs` to a wrapper
  element rather than to the `<input>` itself.
* Fixed `Markdown` rendering "No model found" in place of its content when no Hoist model was in
  context, such as inside another React library's components.
* Fixed a rare `window is not defined` error at the end of a spec file that uses
  `@xh/hoist/test-support`.

### ⚙️ Technical

* Added `getOwn()` to `@xh/hoist/utils/js`, which reads an own property of an object and never one
  inherited from `Object.prototype`. Use it to look up untrusted keys in a plain-object map.
* Replaced the `semver` and `ua-parser-js` dependencies with small Hoist implementations. Smart
  TVs and other agents that are neither phone nor tablet now count as desktop, where before none
  of `XH.isPhone`, `isTablet` and `isDesktop` was true.
* `LocalStorageService` and `SessionStorageService` now read and write browser storage directly,
  with the same keys and values. Removed their unused `isFake` getter.

### ✨ Styles

* Moved the selected grid row's text color from its cells to the row. A cell with its own color
  class, such as a text renderer's sign color, now keeps that color when its row is selected.
* Mobile `Dialog` and `DialogPanel` render into a portal on the document body, so they cover the
  viewport wherever they sit in the component tree.

### 📚 Libraries

* @auth0/auth0-spa-js `2.28 → 2.29`
* @azure/msal-browser `5.25 → 5.27`
* @azure/msal-common `16.14 → 16.15`
* @blueprintjs/datetime `removed`
* core-js `3.50 → 3.51`
* date-fns `removed`
* http-status-codes `removed`
* inflection `added @ 3.0` - replaces lodash-inflection behind `pluralize`, `singularize` and
  `ordinalize`
* lodash-inflection `removed`
* mobx `7.0 → 7.1` - `toJS` now includes `@observable accessor` fields, which it previously left
  out
* numbro `removed`
* onsenui `removed`
* react-onsenui `removed`
* react-window `2.3 → 2.5`
* react-windowed-select `removed`
* router5 `7.0 → 8.0`
* router5-plugin-browser `7.0 → 8.0`
* semver `removed`
* short-unique-id `removed`
* store2 `removed`
* ua-parser-js `removed`


## 89.3.1 - 2026-10-21

### 🐞 Bug Fixes

* Fixed pinned columns scrolling out of view in the summary row of mobile grids during horizontal
  scroll.

## 89.3.0 - 2026-10-21

### 🎁 New Features

* `fetchNdjson` streams are now aborted cleanly and fully via the `autoAbortKey` or if the reading
  consumer closes the connection early.

### 🐞 Bug Fixes

* Fixed a `FetchOptions.fetchOpts.signal` replacing `FetchService`'s own, which left `timeout` and
  `autoAbortKey` unable to abort the request. The two signals are now joined, and an abort with a
  custom reason reports as "Fetch Aborted".
* Fixed oversized pinned column zones in the desktop column chooser. They now fit their columns.


## 89.2.0 - 2026-10-20

### 🎁 New Features

* Added `FetchOptions.propagateTrace` and `FetchService.defaults.propagateTrace` to choose which
  requests carry a `traceparent` header, with `FetchService.isHoistServerUrl()` as the default.
* `DashViewSpec.groupName` now nests groups when it separates names with `/`, as in `Charts/Line`.
  The add view menus of `DashContainer` and `DashCanvas` show each level as a submenu, and
  `DashCanvasWidgetChooser` shows each as a card. Existing group names that contain `/` now nest.
* `DashCanvas` add view menus and `DashCanvasWidgetChooser` now list each group where its first
  view spec appears, as `DashContainer` does, not ahead of all ungrouped specs. To keep groups at
  the top, define grouped specs first.

### 🐞 Bug Fixes

* Fixed `ViewManagerModel` reinstalling the prior view when a save of it finished after the user
  selected another view. Auto-save could then write the new view's state into the prior view.
* Fixed `ViewManagerModel` installing an earlier selected view when it finished loading after a
  later one. A refresh also reloaded the prior view over a newer selection.
* Fixed `ViewManagerModel` dashboards picking up a change made in the prior view just before a
  switch, which marked the new view dirty. A destroyed `PersistenceProvider` now writes any pending
  change at once.
* Fixed desktop tab switcher context menus throwing for an `extraMenuItems` entry with a static
  `items` submenu. Items a `prepareFn` adds now also receive the tab in their `actionFn`.
* Fixed `XH.safeDestroy()` stopping at the first `destroy()` that threw, which left the remaining
  objects - and the rest of a model's managed children - undestroyed. It now logs the error.
* Fixed a grouped `Grid` showing its grouped column again on any column state change, such as a
  resize, an autosize or a view restore. A header drag while grouped also saved the column as
  hidden, so it stayed hidden after ungrouping.

### ⚙️ Technical

* Added protected `PersistenceProvider.cancelPendingWrite()`. `pushStateToTarget()` now drops any
  pending write. A custom provider that overrides it without calling `super` should call this
  method.
* `FetchService` now sends the `traceparent` header only to the app's own server, so cross-origin
  requests cannot fail a CORS preflight on it. Set `propagateTrace` to send it elsewhere.


## 89.1.0 - 2026-10-19

### 🎁 New Features

* `Column.DEFAULT_WIDTH` is now 100px, up from 60px, to reduce layout shift when autosizing.
* Added JsonBlob and ViewManager support to the fake hoist-core in `@xh/hoist/test-support`. App
  specs can now boot an app that creates `ViewManagerModel`s with no setup, and seed views and view
  state with `hoistCore.jsonBlobs`.
* `NumberInput.displayWithCommas` now accepts `'always'` to insert commas while the user types,
  on desktop and mobile. `'whenBlurred'` names the existing behavior, and `true` remains its alias.

### 🐞 Bug Fixes

* Fixed stale records in a `Store` rebound from one Cube `View` to another.
* Fixed `SelectEditor`, `DateEditor`, and `BooleanEditor` overwriting a cell's value when an edit
  was started by typing a character. `SelectEditor` now enters the character as search text,
  `DateEditor` as typed text, and `BooleanEditor` ignores it.
* Fixed `XH.jsonBlobService.findAsync()` finding only global blobs. It sent no owner, so it never
  returned a blob owned by the current user, as its docs describe.
* Fixed desktop `NumberInput` with `min` or `max` rendering blank on mount when its formatted value
  was not a plain number, as with `displayWithCommas` and a value of 1,000 or more, or a
  `valueLabel`. Changing `min` or `max` on such an input could also set its value to 0.
* Fixed `onShowLazy` tabs and other managed refresh contexts replaying a missed auto-refresh as a
  manual refresh when shown. The replay now stays an auto-refresh unless a missed refresh was manual.
* Fixed a model created with `creates()` re-running `onLinked()` on every render when its component
  had no Hoist model above it, as in a component test rendered at the root.

### 🤖 AI Docs + Tooling

* The hoist-react MCP server and `hoist-docs` CLI now serve docs from companion libraries that build
  on Hoist, such as `@xh/hoist-chat-kit` or a client firm's shared package. A library opts in with
  `"hoist": {"docRegistry": "<path>"}` in its `package.json`. Its doc ids take the package name as
  a prefix, and the server instructions name each library. A library can also add guidance for
  agents with `mcpInstructions`, for example which Hoist components it replaces, and keep its
  maintainer docs out of apps with `"mcpAudience": "maintainers"`. See
  [Companion Library Docs](docs/companion-library-docs.md).


## 89.0.1 - 2026-10-14

### 🐞 Bug Fixes

* `GridModel.setColumnState()` now drops repeated `colId` entries from saved column state, keeping
  the first. Saved state with a repeated column made the v87 column chooser silently error and break.
* Fixed desktop `DashCanvas` failing to render in v89.0.0.
* Fixed `XH.message()`, `XH.confirm()`, and `XH.prompt()` resolving to `null` when a route change
  or other forced close shut the dialog. Callers that tested `!== false` ran the confirmed action.
  A dialog closed without a choice now resolves to `false`, the same as a cancel. A dismiss with
  `cancelOnDismiss: false` also resolves to `false` - the flag now only skips `onCancel`.

### ⚙️ Technical

* The unit test kit now stubs `ResizeObserver`, which jsdom lacks, so app specs can render
  components that track their own size.

## 89.0.0 - 2026-10-13

### 💥 Breaking Changes (upgrade difficulty: 🟢 LOW - grid defaults, filters, icons, app options)

See [`docs/upgrade-notes/v89-upgrade-notes.md`](docs/upgrade-notes/v89-upgrade-notes.md) for
detailed, step-by-step upgrade instructions with before/after code examples.

* `GridFilterModelConfig.fieldSpecs` is no longer an allow-list. Any `filterable` column it omits
  now gets a default filter. Set `filterable: false` on columns that should have none.
* Desktop `themeAppOption()` and `sizingModeAppOption()` now pass `inputProps` to a
  `RadioCardInput`. Apps passing `SegmentedControl` props there should add `previewCards: false`.
* `Icon` now holds registration and lookup methods next to its factories. Apps that list icons via
  `Object.keys(Icon)` must switch to `Icon.getCatalog()`.
* Rendered icon elements carry their FA name as `props.faName`, not `props.iconName`.
* `GridModel.useVirtualColumns` now defaults to true. Set it to false on grids whose offscreen cells
  must be in the DOM, such as for test automation that reads them.
* Grid cells in columns without a `renderer` now render as plain text, with an `xh-cell--plain`
  class and no `xh-cell-inner-wrapper` span. Styles targeting that span in such columns should
  target `.ag-cell` instead.
* `Store` now patches small changes by default, with an `experimental.maxPatchRatio` of 0.1. Records
  added by a change append rather than taking their source position, which can reorder unsorted
  grids. Set a grid sort, or `experimental.maxPatchRatio: 0`, to keep source order. Filters that
  read state outside the record must call `Store.refreshFilter()` when that state changes.
* `Badge` no longer has a left margin. Separate a badge from preceding text with a space, as in
  `span('Users ', badge(n))`, or with a `gap` on an enclosing `hbox`.
* Removed `ColLibraryConfig.autoExpandOnFilter`. The Column Library now expands every group with a
  match while a search is active. Remove the key from any `columnLibrary` config.
* `Grid` now ignores `agOptions.groupDefaultExpanded`. Set `GridModel.expandLevel` instead.
* Removed `GridExperimentalFlags.disableScrollOptimization`. Remove the key from grid configs.

### 🎁 New Features

* Added `@xh/hoist/test-support`, a Vitest kit for app unit tests. `initTestAppAsync()` boots a
  headless app against an in-memory fake of hoist-core. Needs `configureVitest()` from
  hoist-dev-utils 16.1. Experimental in v89 - it may change.
* Added `Icon.register()` and `Icon.registerAll()` so apps can add their own FontAwesome icons as
  `Icon` factories. Apps that call FontAwesome's `library.add()` directly should switch to these.
  Added `Icon.get()` to render an icon by name and `Icon.getCatalog()` to list them all.
* Added `IconPicker`, a desktop input that picks from a searchable grid of all catalog icons.
* Added desktop `RadioCardInput`, a single-select input that shows each option as a card with a
  preview, label, and optional description.
* Desktop `themeAppOption()` and `sizingModeAppOption()` now show their choices as `RadioCardInput`
  cards with a mini preview of each theme or grid sizing mode. Pass `previewCards: false` for a
  `SegmentedControl`.
* Added `WeightedAverageAggregator` for Cube fields averaged by the weight of a second field. Pass
  `{absolute: true}` to weight by magnitude.
* Added `Aggregator.dependsOn` for custom aggregators that read other leaf fields. A View now
  re-aggregates the field on changes to those as well.
* Added `MenuItem.keepMenuOpen` to leave a menu open after a click. Open desktop menus now re-run
  `prepareFn` when the state it reads changes.
* Added `testId` support to desktop `ViewManager` and to `MenuItem` on desktop and mobile. Grid
  context menus now also render `RecordAction.testId`. See `docs/test-automation.md`.
* Reorganized the Admin Console. Its General tab now holds the former Servers and User Data tabs as
  sidebar groups, with their URLs moved under `/admin/general/...`.

### 🐞 Bug Fixes

* `XH.message()`, `XH.confirm()`, and `XH.prompt()` now resolve to `null` when closed without a
  choice, instead of never settling.
* `FetchService` now sends every `PUT` without a `Content-Type` as form-encoded, as for `POST`. A
  `PUT` with `params` sent `text/plain`, so servers ignored the params.
* Fixed `ViewManagerModel` overwriting the user's saved current view when views failed to load, and
  dropping changes made while a save was in flight. The desktop `ViewManager` menu button also
  regains its `xh-view-manager__menu-button` class.
* Fixed `Store` dirty and validation state. `modifyRecords()` left `isDirty` true after its only
  edit was undone, `validateAsync()` skipped records changed just before the call, `isValid` read
  true during a first async validation, and `StoreRecord.isDirty` returned `null` for an added
  record.
* Fixed `Store.updateData()` and `Store.modifyRecords()` dropping other summary records when one
  changed, and `Store.revert()` dropping default field values from summary records.
* Fixed `StoreSelectionModel` holding two records in `single` mode after `select()` with
  `clearSelection: false`.
* Fixed `FormModel.allErrors` and `SubformsFieldModel.allErrors` omitting errors from nested
  subforms, and `FormFieldSet` throwing a MobX cycle error when passed a `model`.
* Fixed the `validEmail` constraint failing blank values in place of leaving them to `required`.
* Fixed filters. `FieldFilter` text operators matched blank values as the text "null",
  `FieldFilter.equals()` treated equal `Date` values as different, `FilterChooserFieldSpec` and
  `GridFilterFieldSpec` dropped `0`, `false` and `''` from explicit `values`, and
  `FilterChooserModel` cut off a typed value at an operator word inside it.
* Fixed `GridFilterModel.mergeColumnFilters()` throwing for a `FieldFilter` instance, and the grid
  column header filter logging a MobX reaction error on first open.
* Fixed grid row backgrounds, such as stripes and group colors, and the hover and selection
  highlights stopping at the last column.
* Fixed the focused cell losing its column border or shifting its content when `showCellFocus` is
  off.
* Fixed an explicit `rowHeight` on `AgGrid` or in `Grid.agOptions` being ignored, and tree grid
  parent rows ignoring `Column.rowHeight`.
* Fixed `GridModel.expandToLevel()` ignoring intermediate levels in grids grouped by two or more
  columns. `expandToLevel(-1)` now expands all levels, as `expandLevel: -1` does.
* Fixed `GridModel.getSortedRecords()` ignoring a column's record-based `sortValue` before the grid
  renders.
* Fixed number formatting. `fmtNumberTooltip` and `precision: null` showed spurious digits for large
  values, `parseNumber` returned float artifacts for shorthand such as `'8.2m'`, and `fmtQuantity`
  added `.00` to unscaled values of 1m or more.
* Fixed `fmtCompactDate` ignoring `nullDisplay`, and `timestampReplacer` and
  `withFormattedTimestamps` ignoring their `format` option.
* Fixed `Icon` factories not showing `title` as a tooltip since the FontAwesome 7 upgrade in v84.
  Titled icons also get the title as their `aria-label`.
* Fixed `Badge` ignoring the `align` of its grid column.
* Fixed `TabContainerModel.activatePrevTab()` wrapping to the last tab without `cycle: true`, and
  `GroupingChooserModel.favoritesOptions` sorting by only the first letter of each label.
* Fixed desktop `Select` ignoring changes to its `leftIcon` prop, and the desktop `SegmentedControl`
  rendering taller than adjacent buttons when `outlined`.
* Fixed `HoistBase.addReaction()` letting a pending debounced `run` fire after its owner was
  destroyed, `@sharePendingPromise` running a method twice when it threw synchronously, and a
  cancelled `Timer` keeping its heartbeat alive.
* Fixed `TrackService` sending the time an entry was queued in place of its `timestamp`, and
  `ExceptionHandler` reports omitting the type and number of a failed load.
* Fixed `XH.reloadApp()` re-encoding spaces in existing query params as `+`, and leaving its
  `xhCacheBuster` param in the URL.
* Fixed spurious "Failed to convert GL to state" console warnings from `DashContainerModel`.
* Fixed the Admin Console config differ flagging typed JSON configs as changed and showing their
  values as `[object Object]`.

### ⚙️ Technical

* Deprecated `IconProps.iconName` in favor of `faName`, and `SpinnerProps.iconName` in favor of
  `icon`. Support for both ends in v91.
* Updated Hoist to build with TypeScript 7. Apps can stay on 5.9 or move to 7, which needs two
  `tsconfig.json` overrides. See the upgrade notes.
* Declared `vitest`, `msw`, `jsdom` and Testing Library as optional peer dependencies. Apps install
  them only to run unit tests. Added `installAgGridForTests()` to `@xh/hoist/test-support/agGrid`,
  so unit tests can render a `Grid`.
* Added a Vitest unit test suite for the library, run with `pnpm test`. See `docs/unit-testing.md`.
* Improved grid performance. Column defs, renderers and comparators build once per `Column`, grids
  with uniform rows skip per-row height calls, summary row updates redraw once, and autosize and
  `expandToLevel()` run faster on large grids.
* Improved `Field` load performance with `enableXssProtection` set, and for unparseable `date`
  values.
* `creates()`, `uses()` and `useLocalModel()` now build and link their models untracked by MobX.
  Observable state read during model construction or `onLinked()` no longer triggers a spurious
  re-render.

### ⚙️ Typescript API Adjustments

* `RowUpdate` passed to `Aggregator.replace()` now carries the leaf's full data before and after as
  `leafOldData` / `leafNewData`.
* Fixed `GridProps.agOptions` rejecting an `HTMLElement` for `popupParent` and other DOM-typed
  options under TypeScript 6 and later.
* Typed `@bindable`, `@bindableRef`, `@persist`, and `@persist.with()` as `accessor` decorators.
  `tsc` now reports a plain field under any of them, which compiled before and threw at runtime.

### 🤖 AI Docs + Tooling

* Indexed `@xh/hoist/test-support` in the symbol tools, so `hoist-search-symbols` and `hoist-ts`
  find the test kit for app agents.
* Added support for reference-style Markdown links (`[text][label]`) to the doc tools.

### ✨ Styles

* Widened the desktop Options dialog to fit the new theme and grid sizing cards.
* Restyled the desktop login form to match mobile, as a centered card with the `loginPanelIcon`.
* Blueprint and grid tooltips now follow the app theme, styled by new `--xh-tooltip-*` vars. Apps
  can remove their own overrides of Blueprint's inverted tooltip colors.

### 📚 Libraries

* @auth0/auth0-spa-js `2.27 → 2.28`
* @azure/msal-browser `5.23 → 5.25`
* @blueprintjs/core `6.20 → 6.21`
* @blueprintjs/datetime `6.2 → 6.3`
* @fortawesome/fontawesome-pro `removed` - unused, as icons come from the `pro-*-svg-icons` packages
* react-grid-layout `2.2 → 2.3`
* swiper `12.2 → 14.3`
* ts-morph `27.0 → 28.0`
* typescript `5.9 → 7.0`

## 88.1.2 - 2026-10-06

### 🐞 Bug Fixes

* Restored the `MsalClient` defaults lost in v88: `enableSsoSilent` and `enableTelemetry` again
  default to `true`, and MSAL logs at `Warning` level. Also restored the 3000ms
  `system.iframeBridgeTimeout` that caps `ssoSilent` failures, dropped in the MSAL 5 upgrade.

### 🤖 AI Docs + Tooling

* Fixed the v88 `codemod-remove-makeObservable.mjs` deleting constructors that merged defaults into
  their `super()` call. It now removes only constructors it emptied itself, whose remaining
  `super()` passes through the constructor's own params. The v88 upgrade notes gain a grep to find
  constructors an earlier copy removed.

## 88.1.1 - 2026-10-06

### 🤖 AI Docs + Tooling

* Fixed the `@persist` ordering check in the v88 upgrade notes. It missed the stacked
  `@persist.with({...})` form and flagged fields that were already in the correct order. The check
  for removed `*Col` aliases now matches whole words only.
* Added a step to the v88 upgrade notes to restart the hoist-react MCP server after installing v88.
* The v88 codemods now print file paths relative to the working directory.

## 88.1.0 - 2026-10-01

### 🎁 New Features

* Both `StoreFilterField` and `GridFindField` now fully support `ZoneGrid`. Their `gridModel` prop
  accepts a `ZoneGridModel`, in which case they search the fields mapped to the grid's zones, not
  its two zone columns. With no prop, both bind to the nearest `GridModel` or `ZoneGridModel` in
  context. Both now also re-derive their searchable fields when columns are shown or hidden, not
  only when the grid's columns are replaced.
* `BaseOAuthClient.initAsync()` now accepts an optional `CallContextLike`, and tags its span with
  `xh.auth.method` (`acquireSilent`, `ssoSilent`, `loginPopup`, or `loginRedirect`) so auth latency
  can be broken down by token path. Both `MsalClient` and `AuthZeroClient` report the method, also
  available as `BaseOAuthClient.lastAuthMethod`. Apps opt in by passing the ctx from
  `HoistAuthModel.completeAuthAsync()` to `client.initAsync(ctx)`.

### 🐞 Bug Fixes
* Fixed `defaultReadonlyRenderer` reformatting plain strings that happen to parse as JSON scalars -
  e.g. a JsonBlob token like `3473e37` rendered as `3.473e+40` in read-only form fields. Only JSON
  objects and arrays are now pretty-printed, and other strings render as-is.
* Fixed `StoreFilterField` ignoring changes to its `gridModel` or `store` props after mount.
* Fixed app load tracking recording inflated load times for pages hidden at any point during load,
  such as a page opened in a background tab or switched away from while loading. These loads now
  omit `elapsed` and report `hiddenDuringLoad: true` in their data. This also drops them from the
  server's `xh.client.load.*` metrics.
* Fixed `DashContainer` views intermittently rendering blank until their tab was re-selected or
  dragged. Active state was set on a fixed timer that could fire before the view's model existed,
  most often on slower clients. Affected tabs could also miss their context menu and title updates.

### ✨ Styles

* Increased the default width of `GridFindField` from 180px to 240px, leaving room to type once its
  match count and nav buttons appear.

## 88.0.0 - 2026-09-29

### 💥 Breaking Changes (upgrade difficulty: 🔴 HIGH - TC39 decorators + Rsbuild, AG Grid 36, MobX 7, removals)

See [`docs/upgrade-notes/v88-upgrade-notes.md`](docs/upgrade-notes/v88-upgrade-notes.md) for
detailed, step-by-step upgrade instructions with before/after code examples.

The changes below are grouped by area. The first two groups - the decorator and build migration,
and AG Grid 36 - affect every app. The rest apply only to apps using the named APIs.

#### Decorators and Build Tooling

* Migrated to TC39 Stage 3 (2023-11) decorators, retiring `experimentalDecorators` and the
  `makeObservable(this)` boilerplate. Apps add `accessor` to `@observable` and `@bindable` fields
  and run the codemods in `docs/codemod/v88/`.
    * Requires `@xh/hoist-dev-utils >= 16`. Upgrade both packages together, because a
      legacy-decorator app built against the new dev-utils silently loses every `@observable` and
      `@bindable` field.
    * dev-utils 16 builds with Rsbuild only, and `configureWebpack()` is gone. Apps replace
      `webpack.config.js` with an `rsbuild.config.mjs` calling `configureRsbuild()`, switch their
      scripts to `rsbuild dev` and `rsbuild build`, and pass build-time overrides as `XH_*`
      environment variables rather than `--env` flags. See the [dev-utils migration
      guide](https://github.com/xh/hoist-dev-utils/blob/develop/README.md#migrating-from-v15-webpack).
    * `@observable accessor` fields are now prototype getter/setters rather than own enumerable
      properties, which changes `Object.keys` and spread (`{...model}`) over model instances.
    * `@persist` must now come after the MobX decorator (`@bindable` then `@persist`). Reversed, the
      field silently stops persisting, with only a console error. The codemods do not reorder
      decorators, so audit every `@persist` in app code by hand.

#### AG Grid 36

* Upgraded to AG Grid 36.
    * Apps must bump their `ag-grid-community`, `ag-grid-react`, and (if used) `ag-grid-enterprise`
      dependencies to `36.2` or later.
    * AG Grid Enterprise requires a license valid for releases on or after 2 June 2026. Apps with an
      older key see a watermark and console error after the bump.
    * AG Grid 36 renames its internal layout classes. Apps with custom SCSS targeting AG Grid
      internals, such as `ag-floating-top`, `ag-center-cols-viewport` and `ag-body-viewport`, must
      migrate to the new names. Theme defaults now resolve against an inner `.ag-styled-root`
      element. See the [AG Grid 36 upgrade
      guide](https://www.ag-grid.com/react-data-grid/upgrading-to-ag-grid-36/).
    * Hoist now styles grids with AG Grid's JS Theming API rather than the legacy balham CSS theme.
      Remove both the `provideGlobalGridOptions({theme: 'legacy'})` call and the
      `ag-grid-community/styles/ag-grid.css` / `ag-theme-balham.css` imports from the app's
      `Bootstrap`.
    * Hoist no longer applies the `.ag-theme-balham` / `.ag-theme-balham-dark` classes. Retarget app
      CSS to Hoist's own `.xh-ag-grid` wrapper class, or prefer the new `GridModel.theme` config or
      the `--xh-grid-*` variables.

#### Other

* Upgraded to MobX 7 and mobx-react-lite 5. MobX's dotted annotations and comparers are now named
  exports, re-exported from `@xh/hoist/mobx`: `@observable.ref` -> `@observableRef`,
  `@computed.struct` -> `@computedStruct`, `comparer.shallow` -> `compareShallow`, and so on.
  Hoist's `@bindable.ref` is likewise now `@bindableRef`. Apps declaring `mobx` directly must bump
  to `7.x`. Run `docs/codemod/v88/codemod-mobx7-rename.mjs` to apply the renames.
* Raised the `react` and `react-dom` peer dependency floor to `19.3`. Apps must bump both to
  `^19.3.0`.
* Routed `TabContainerModel` no longer passes a tab's own route params to the sibling tab being
  activated. Apps with sibling tabs sharing a param must declare it once on their common parent
  route.

#### Scheduled Removals

* Removed `HoistBase.withSpan()`, deprecated in v86. Use `runner().span(...)` instead.
  `TraceService.withSpan()` remains available for advanced use.
* Removed the `FetchOptions.span` and `FetchOptions.loadSpec` fields, deprecated in v86. Pass a
  `CallContextLike` as a second argument, for example `XH.fetchJson({url}, {loadSpec})`.
* Removed `PersistenceProvider.mergePersistOptions()`, deprecated in v86. Use `persistOptions()`
  instead.
* Removed `PopoverFilterChooser`, deprecated in v86.3. Use `filterChooser({popover: true})` instead.
* Removed the deprecated `LogSource` type alias. Use `NameSource`, exported from the same
  `@xh/hoist/utils/js` entry point, instead.
* Removed the long-deprecated `Col`-suffixed column spec aliases `boolCheckCol`, `numberCol`,
  `fileExtCol`, `dateCol`, `timeCol`, `dateTimeCol`, `compactDateCol`, and `localDateCol`. Use the
  un-suffixed spec of the same name - `boolCheck`, `number`, `fileExt`, `date`, and so on.

### 🎁 New Features

* `ViewManagerModel.manageGlobal` now defaults to the server's answer on whether the user may manage
  global views, set by the `xhJsonBlobConfig.globalWriteRoles` soft config in hoist-core v42+. Once
  on v42+, apps should stop setting `manageGlobal`. An explicit `true` no longer grants access
  beyond the server's, and `false` still hides global view management.
* Added a `theme` config to `GridModel` and `AgGridModel` to override AG Grid theme params for one
  grid, such as `{headerBackgroundColor: 'navy', spacing: 4}`. `AgGridModel.defaults.theme` sets a
  theme app-wide, and a per-grid `theme` merges with it. Prefer this config over `agOptions.theme`.
  A grid reads its `theme` once, at construction.
* Added `Column.cellFlag`, which renders a small triangular flag in the top-right corner of a cell,
  in the color of the `Intent` it returns for each record.
* Added collapsible grid column groups. Set `groupShowMode` on a `ColumnSpec` or `ColumnGroupSpec`
  to show it only while its group is `'expanded'` or `'collapsed'`, and `ColumnGroupSpec.collapsed`
  to start a group collapsed.
* `GridModel` now tracks column group expand/collapse state as `columnGroupState`, read and driven
  with `isColumnGroupExpanded()`, `setColumnGroupExpanded()`, `setColumnGroupState()` and
  `getColumnGroups()`. `persistWith` persists this state by default. See
  `GridModelPersistOptions.persistColumnGroups`.
* Cube `Aggregator` implementations can now hold per-row state via
  `AggregationContext.setAggState()` / `getAggState()`, so an aggregation such as a weighted average
  can compose from its direct children. See the [Cube
  README](data/cube/README.md#custom-aggregators).
* Added the desktop `Menu` and `MenuButton` components, which render a menu from `MenuItem` configs,
  `'-'` tokens and `MenuHeading` entries, as `ContextMenu` does. `MenuButton` takes `ButtonProps`
  directly, and accepts `menuItems` as a function of the menu's context. The mobile `MenuButton`
  gains the same `context` prop and function form.
* Added `MenuHeading`, a non-interactive heading that labels the items below it, such as
  `{heading: 'This Row'}`. Grid context menus, desktop menus and mobile menus all accept it. A
  heading draws its own divider rule.
* `MenuItem` now supports an `active` flag, to mark the current selection within a menu.
* Added a `Banner` component (desktop + mobile) for info, warning, and error states local to part of
  an app, with intents, `filled` and `compact` styles, an action button and `onClose`. Added
  `Panel.banner` to show one or more banners within a panel.
* `TextInput` (desktop + mobile) and mobile `SearchInput` now trim leading and trailing whitespace
  from their committed value, committing null if nothing remains. Pass `trimWhitespace: false` to
  opt out. `password` inputs do not trim by default.
* Routed `TabContainerModel` now remembers each tab's last route, including any child route and its
  params, and restores it when the user switches back to that tab. Set
  `restoreTabRouteParams: false` to opt out.
* Added `TabConfig.group` to divide long vertical desktop `TabSwitcher` rails under headers, with
  titles and icons from `TabSwitcherConfig.groups`.
* Added a `CodeInput.extensions` prop to install additional CodeMirror extensions alongside Hoist's
  own, such as `autocompletion()` or a custom keymap. Hoist wins on conflicts unless the app wraps
  its extension in `Prec.high()`.
* Improved redaction of sensitive data in exceptions. Matching keys are now redacted at any depth,
  and common secret names are redacted by default. See `ExceptionHandler.defaults.redactPaths` and
  `ExceptionHandlerOptions.redactPaths`, which replaces the now-deprecated `hideParams`.

### 🐞 Bug Fixes

* Fixed `PersistenceProvider.clear()` not canceling a pending debounced write, which then
  re-persisted the cleared state.
* Fixed desktop submenus closing as soon as the pointer left the parent item. Submenus now linger
  briefly. Tune with `Menu.defaults.submenuHoverCloseDelay`.
* Fixed right-clicks outside an open desktop `ContextMenu`, or on a desktop `MenuButton` and its
  menu, falling through to the browser or another context menu.
* Fixed the mobile `MenuButton` menu rendering a `'-'` separator as a literal hyphen.
* Fixed `clipboardMenuItem()` misaligning with the items around it. It now returns a proper
  `MenuItem` config and takes a `ClipboardMenuItemSpec`.
* Fixed `Field.defaultValue` holding a raw or a parsed default depending on the source data, such as
  a string default on a `localDate` field. `Field` now parses its default once, so
  `Field.defaultValue` and record data always hold the typed value.
* Fixed `Mask` and `LoadingIndicator` ignoring changes to their `bind` prop after first render.
* Fixed desktop `DateInput` logging a date-fns locale load error in apps installed via npm.
* Fixed `TabContainer` ignoring a `switcher` props object that omitted `orientation`, and routed
  `TabContainerModel` leaving the URL without its active tab when reached via a deep link or a
  lazily rendered parent tab.
* Fixed desktop `SegmentedControl` wrapping a multi-word option label when sized to its content.
* Fixed `checkboxRenderer()` throwing when called with no argument.
* Fixed `HoistModel.matchesSelector()` throwing when a predicate selector returned `undefined`.
* Fixed `DashCanvas` widgets rendering at a placeholder width on load, then animating out to fill
  the canvas. Widgets on a canvas that starts hidden now render when first shown.
* Fixed validation tooltips on an editable column with a custom (element) `tooltip` rendering
  without the standard frame.

### ⚙️ Technical

* Deprecated `GridModel.enableFullWidthScroll`, now a no-op. AG Grid 36 renders one full-width
  horizontal scrollbar natively.
* Improved Cube performance. `AVG` and `AVG_STRICT` aggregations now compose from their direct
  children, and `View`s diff only the fields declared by `StoreTransaction.changedFields`.
* Reduced needless re-renders from model lookup.
* `Promise.linkTo()` no longer logs a spurious "Uncaught (in promise)" error when a linked promise
  rejects and the caller handles the rejection.
* Updated the vendored `public/msal-redirect-bridge.min.js` to match the installed
  `@azure/msal-browser`.

### ⚙️ Typescript API Adjustments

* `RecordActionLike` is now just `RecordAction | RecordActionSpec`. `RecordAction.items` and
  `RestGridConfig.menuActions` now use `GridContextMenuItemLike`.
* Added the `ViewRow` and `ViewLeafRow` interfaces, which type the rows passed to Cube `Aggregator`
  implementations, `Aggregator.forEachLeaf()`, and the `lockFn`, `omitFn`, `bucketSpecFn` and
  `BucketSpec.bucketFn` hooks. Callbacks typed against the unexported `LeafRow` class should switch
  to `ViewLeafRow`. `BucketSpec` and `RowUpdate` are now exported from `@xh/hoist/data`.
* `GridContextMenuItemLike` no longer accepts an open `string`. It accepts the Hoist tokens in
  `GridContextMenuToken`, which gains `'-'`, and the AG Grid `DefaultMenuItem` tokens, re-exported
  from `@xh/hoist/kit/ag-grid`. Apps that build a menu from dynamic strings must annotate or cast
  the array as `GridContextMenuItemLike[]`.
* Added the `MessageButtonSpec` interface to type `MessageSpec.confirmProps` and `cancelProps`,
  previously `any`. Apps passing a plain `string` as `intent` must narrow it to `Intent`.
* Added missing app-facing symbols to their package barrels, including `CardModel`,
  `FilterChooserFieldSpec`, `DashContainerViewModel` and `DynamicTabSwitcherModel`, plus a new
  `@xh/hoist/security` barrel exporting `BaseOAuthClient`.

### 🤖 AI Docs + Tooling

* Rebuilt `hoist-search-docs` (and `hoist-docs search`) as ranked search over doc sections, and
  added `section` and `outline` options to `hoist-read-doc`, so an agent reads one section instead
  of a whole doc.
* Rebuilt `hoist-search-symbols` (`hoist-ts search`) as ranked search over symbols and members, with
  an import path on each hit. `hoist-get-symbol` now shows an import line and a member summary, and
  `hoist-get-members` gained `filter`, `include`, `memberKind`, and `detail`.

### ✨ Styles

* App-wide banners shown via `XH.showBanner()` now render with the new `Banner` component. The
  banner root is no longer a `Toolbar`, and `.xh-banner__click_target` is now `.xh-banner__content`.
  Apps with custom CSS targeting either must retarget.
* Moved grid styling to AG Grid theme params, exported as `xhAgGridTheme` from
  `@xh/hoist/cmp/ag-grid`. Params remain bound to the same `--xh-grid-*` variables.
* Grid cell flag styles are now keyed by `Intent` (`.xh-cell--flag-{intent}`), with size set by
  `--xh-grid-cell-flag-size`. The `.xh-cell--invalid`, `.xh-cell--warning`, and `.xh-cell--info`
  classes are deprecated but still styled. Retarget any CSS overriding these at the new class names.
* Added `.xh-grid-tooltip-frame`, a utility class with Hoist's standard tooltip chrome, for an app's
  custom (element) tooltip to match. Line-break handling moved to a `.xh-grid-tooltip--prewrap`
  modifier.
    * Removed the `.xh-grid-tooltip--default` and `--custom` classes. Retarget CSS at
      `.xh-grid-tooltip`, still applied to every grid tooltip, or the new utility classes.
    * `.xh-grid-tooltip--validation` now sits on the tooltip itself rather than the message list
      inside it. Renamed `--validation--single` to `--validation-single`.
* Added CSS variables to style the new `MenuHeading` in grid context menus, desktop menus, and
  mobile menus, and `--xh-tab-switcher-vertical-group-*` vars for `TabSwitcher` group headers.

### 📚 Libraries

* @auth0/auth0-spa-js `2.24 → 2.27`
* @azure/msal-browser `5.19 → 5.23`
* @azure/msal-common `16.13 → 16.14`
* @blueprintjs/core `6.18 → 6.20`
* @types/react `19.2 → 19.3`
* @types/react-dom `19.2 → 19.3`
* @xh/hoist-dev-utils `15 → 16`
* ag-grid-community `35.3 → 36.2`
* ag-grid-react `35.3 → 36.2`
* date-fns `added @ 4.4`
* minisearch `added @ 7.2` - MCP and CLI doc search only, never bundled
* mobx `6.16 → 7.0`
* mobx-react-lite `4.1 → 5.1`
* moment `2.30 → 2.31`
* react `19.2 → 19.3`
* react-dom `19.2 → 19.3`
* type-fest `5.9 → 5.10`
* zod `4.5 → 4.6`

## 87.3.0 - 2026-09-10

### 🐞 Bug Fixes

* Fixed `SegmentedControl` clipping an option's label when `equalSegmentWidths` divided the tray
  too narrowly - options now hold their own content width, sharing equally only where there is room.
* Fixed `useHotkeys()` throwing a React hook-count error when its arguments changed across
  renders - a collapsible `Panel` given `hotkeys` no longer crashes when first expanded. Hotkeys
  may now also be changed after the first render.
* Fixed mobile `Navigator` back-navigation leaving the page stack and the route permanently out of
  sync when a stale `allowSlidePrev` caused Swiper to silently skip the transition.
* Fixed `RadioInput` and `Checkbox` options overhanging the top of the `Toolbar` - they
  are now centered within the compact item height, sharing one rule with `SwitchInput`.
* Fixed an unlabeled `Slider` (`labelRenderer: false`) sitting high in a compact `Toolbar`.
* Fixed `SegmentedControl` overflowing a compact `Toolbar` - it now takes its compact sizing from
  the toolbar, without needing its own `compact: true`.
* Fixed `dateEditor` crashing when opening its picker on a column backed by a `localDate` field -
  the editor now defaults its `valueType` from the Store field type.

## 87.2.0 - 2026-09-08

### 🎁 New Features

* Added `DateRangePicker` (`desktop/cmp/daterange`), a compact control for selecting a period as a
  preset (Today, MTD, Prev 30 Days, ...), a relative lookback, a calendar month or year, or a custom
  date range. Its `DateRangePickerModel` persists the selection as JSON and resolves it to date
  ranges and `FieldFilterSpec`s.
* Added `IntentInput` (desktop), a compact input for selecting a Hoist `Intent`.
* Added `SegmentedControl.showOptionDividers` and `SegmentedControl.showTrayBackground` (desktop and
  mobile) to provide more structure by default to the input control with easy options to customize.
* Added `SegmentedControl.equalSegmentWidths` to the desktop control, matching the existing mobile
  prop. Defaults to `true`, so a filled control now divides its width into equal segments rather
  than sizing each option to its own label.
* Added `HoistBase.xhName`, an optional developer-facing name for an instance, shown in log output,
  trace spans (new `xh.name` tag), and the Inspector. Set it on any Hoist model config to tell peers
  of the same class apart - instances log as `ClassName [xhName]`, or `ClassName [id]` when unnamed.
  Hoist names services, `XH.appModel`, and models created by a named parent automatically.
* Added read-only detail panels to the Admin Console's Config, User Preferences, and JSON Blobs
  tabs. The Config panel shows every view of a config's value - resolved, instance override,
  database, and typedClass defaults - and renders notes as Markdown. Editing is now confined to the
  grid's editor: double-click no longer opens a view-only dialog for read-only admins.
* Added `domAttrs`, a prop for applying arbitrary `data-*` and `aria-*` attributes to the primary
  DOM element a component renders - the same element that receives `data-testid` from `testId`.
  Supported by `Box` and the layout components built on it (and therefore `Panel`, `Toolbar`, and
  similar containers), `Button`, `ButtonGroup`, `Card`, `Badge`, `FormField`, and the desktop and
  mobile inputs.
* Added `enablePasswordManagers` to `TextInput`, `TextArea`, and `NumberInput` (desktop and mobile).
  Defaults to `false`, applying `data-1p-ignore`, `data-lpignore`, and `data-bwignore` so password
  managers stop offering saved logins on ordinary data-entry fields. Apps with hand-rolled login
  forms should set it `true` on their credential inputs - Hoist's own `LoginPanel` already does.

### 🐞 Bug Fixes

* Fixed `testId` being silently dropped by desktop `Slider`, desktop `FileChooser`, and mobile
  `Label` - all accepted the prop but never emitted a `data-testid` attribute.
* Fixed icon misalignment in desktop `DateInput` when a `leftIcon` is specified.
* Fixed `SegmentedControl.fill: false` leaving an empty run of tray to the right of its options -
  the control now sizes to its options.
* Fixed desktop `SegmentedControl` keeping the last clicked segment highlighted after its bound
  value was cleared programmatically - the control now renders no selection, with `aria-checked`
  cleared, whenever its value matches no option.
* Fixed desktop `Select` not reliably scrolling the selected option into view when opening its
  menu - a regression from the v86 react-select upgrade. Selects with `enableFilter: false` never
  scrolled; others did so intermittently.
* `Store` and `Cube` now throw a clear error at construction when given fields with duplicate
  names. Previously such a `Cube` failed later with a cryptic `Cannot redefine property` error when
  creating a `View` that exposes leaves.

### ✨ Styles

* Desktop `Button` active styling now also keys on Blueprint's `bp6-active` class, so any button
  that opens an *uncontrolled* popover renders in its `active` state while that popover is showing,
  with no per-component code. This brings Hoist's own menu triggers into line (`AppMenuButton`,
  `ExpandToLevelButton`, `DashCanvasAddViewButton`, `DashContainerMenuButton`, and the `Toolbar`,
  `TabSwitcher`, and `DashCanvas` overflow menus) and applies to app buttons as well. A button that
  needs full control of its appearance can opt out by taking ownership of its popover's `isOpen`.
* `SegmentedControl.outlined` now adds a border to the tray without also removing its background,
  and defaults to `true`. Pair with `showTrayBackground: false` for the previous appearance.
* Restyled the `SegmentedControl` tray to draw its background from `--xh-bg-alt` in both themes,
  replacing a bespoke blue-grey mix that read heavier than the surrounding theme.
* Added `--xh-date-range-picker-*` CSS variables for the new `DateRangePicker`.
* The desktop `GroupingChooser` trigger button now renders `outlined` when in button mode
  (`styleButtonAsInput: false`), matching the `ViewManager` trigger.

### 📚 Libraries

* @daypicker/react `added @ 10.0` - replaces react-day-picker under its new package name
* react-day-picker `removed`

## 87.1.1 - 2026-09-02

### 🐞 Bug Fixes

* Fixed `GridModel.getSortedRecords()` throwing e.g. grid exports when grouped by a non-string
  field. Group values are now coerced to string keys before sorting.

## 87.1.0 - 2026-08-28

### 🎁 New Features

* Added new `MessageSpec.suppress` config for `XH.message()` and its `alert`, `confirm`, and
  `prompt` variants. Set to `true` (or a config object) to offer users a "Don't show this message
  again" checkbox. Confirmed responses are saved to browser local or session storage - optionally
  with an expiry - and returned immediately by future calls with the same `messageKey`.
* `FileChooser` now takes as many dropped files as its `maxFiles` limit allows, warning about only
  the surplus rather than discarding the entire drop.
* Added an opt-in `enforceValueInOptions` prop to the desktop and mobile `Select`, constraining the
  value to the current `options` and dropping any selection no longer found there. Enforced once
  `options` is non-null, so pass null while options load.

### ⚙️ Technical

* Upgraded `react-dropzone` to v20, which drops its UMD build and ships as an ESM + CJS package with
  an `exports` map. Requires Node >= 22 to install.
* Extended the package `sideEffects` declaration to cover the vendored golden-layout implementation
  and the barrels with registration or configuration side effects on import - icon, mobx, blueprint
  kit, golden-layout kit, and persist. ~~Required by the tree-shaking in hoist-dev-utils v15.~~
  (Tree-shaking reverted in dev-utils 15.0.1 - take 15.0.1+, see
  [#4640](https://github.com/xh/hoist-react/issues/4640).)
* Restructured `PersistenceProvider` provider registration to remove a base/subclass import cycle
  that breaks under tree-shaking bundlers' re-export optimization. No API change.

### ⚙️ Typescript API Adjustments

* `SelectOption` now admits custom fields alongside the standard `value`/`label`, so extra data
  carried on an option (and already passed through at runtime) can be read within `optionRenderer`,
  `filterFn`, and friends without a cast. Annotate the callback's argument with the app's own option
  type for fully typed access - e.g. `optionRenderer: (opt: MyOption) => ...`.

### 📚 Libraries

* react-dropzone `15.0 → 20.1`

## 87.0.0 - 2026-08-25

### 💥 Breaking Changes (upgrade difficulty: 🟠 MEDIUM - React 19, data layer, column chooser)

See [`docs/upgrade-notes/v87-upgrade-notes.md`](docs/upgrade-notes/v87-upgrade-notes.md) for
detailed, step-by-step upgrade instructions with before/after code examples.

The changes below are grouped by area.

* Requires `hoist-core >= 40.5.0`, enforced at startup. Features that pair with hoist-core v41
  endpoints degrade gracefully against earlier versions.

#### React 19 and Build Tooling

* Upgraded to React 19. Most apps need only minor adjustments, but test carefully.
    * Adjust types as needed to satisfy React 19's stricter typings. See the [React 19 upgrade
      guide](https://react.dev/blog/2024/04/25/react-19-upgrade-guide#typescript-changes).
    * The desktop and mobile `Popover` components now render on Floating UI instead of Popper.js.
      Their DOM structure and CSS classes have changed. Test all popover-based UI, such as menus,
      selects, date inputs and filter choosers, and update any custom styles that targeted Blueprint
      or Popper CSS classes, such as `bp6-minimal`.
    * Removed the `popperOptions` prop from the mobile `Popover`.
    * Requires `@xh/hoist-dev-utils >= 14.0`, which provides the matching `@types/react` 19.x and
      adds optional support for pnpm as the app package manager.

#### Data - Cube, Store, and Records

* `View.result.leafMap` is now null unless the `Query` sets `includeLeaves` or `provideLeaves`. Set
  either flag if an aggregate-only view needs leaf access, or read source records from `Cube.store`.
* Leaf rows published by Cube `View`s now use the id of their source cube record, not a generated id
  that encodes the row's dimension path. Review any code that parses leaf row ids. Aggregate and
  bucket row ids are unchanged. `Store.idEncodesTreePath` can no longer be set on a View-connected
  store.
* Replaced the `ViewRowData.cubeLeaves` getter with an exported `getCubeLeaves()` helper. Update any
  code that reads `row.cubeLeaves` to call `getCubeLeaves(row)`.
* Removed the `Store.reuseRecords` config, replaced by the new `Store.digestSpec`. Reuse keyed on
  raw-object reference identity, the former `reuseRecords: true`, is no longer supported. Have the
  provider stamp each row with a revision and set `digestSpec` to it, or drop the config and fall
  back to Hoist's default value-based reuse.
* `StoreRecord.data` must be read by field name only. Enumerating, spreading, or calling
  `JSON.stringify()` on it does not reliably see default field values. Use `StoreRecord.getValues()`
  or `getModifiedValues()` instead.
* `StoreChangeLog.remove`, returned by `Store.updateData()`, now holds the removed `StoreRecord`s
  instead of their ids. Read `record.id` where you need ids.
* `AggregationContext.filteredRecords` now throws when read by a custom `Aggregator` that does not
  override `dependsOnChildrenOnly` to return `false`. Aggregators that read records beyond their own
  children must declare themselves.

#### Grid - New Column Chooser and Column State

* Re-implemented the desktop grid column chooser. Its UX is improved but different, so review it
  before release to make sure key stakeholders are not surprised.
* Apps that register an explicit list of AG Grid modules, instead of `AllCommunityModule`, must add
  `RowDragModule`. Without it, the chooser's drag-and-drop fails silently.
* `Column.chooserGroup` now groups columns only within the new, opt-in Column Library. Set
  `colChooserModel: {columnLibrary: true}` to keep a grouped presentation of hidden columns.
* Update or remove any custom styles that targeted the chooser's former `LeftRightChooser`-based
  DOM.
* Columns newly added to the code are now hidden initially when column state persists to a
  `ViewManagerModel` or `DashViewModel`, so a release does not add columns to views that users have
  curated. Set `GridModelPersistOptions.hideNewColumns: false` to restore the previous behavior.

#### Grid - Data Update Timing

* Grids now always apply `Store` data changes to AG Grid in a fresh macrotask, so pending UI updates
  paint first and rapid changes coalesce. Route grid reads after a data change through
  `GridModel.whenReadyAsync()`, which now guarantees that all store data has been applied.
* Grids now pace update-driven re-sorts and managed autosizes off their own measured cost, instead
  of re-running them every tick. Managed autosize still runs immediately on a `Store` load or filter
  change. Tune via the `deferredSortFactor` and `deferredAutosizeFactor` experimental flags.

### 🎁 New Features

#### Data - Store and Records

* Reduced the memory use of `Store` records and Cube `View` rows, most for stores with wide records
  and views with wide queries. View builds are also faster.
* Added `Store.projectionOnly` to mark a store as a read-only projection of data that its provider
  parses and owns, such as a store connected to a Cube `View`. Records reference the provider's row
  objects instead of parsing and copying them. Local modification APIs throw in this mode.
* Added `Store.digestSpec`, which replaces `reuseRecords`. Name a raw data property or supply a
  function returning a primitive digest. `Store` reuses the existing record whenever an incoming raw
  object yields an unchanged digest. Digests are exposed as `StoreRecord.digest`.
* Added `Store.retainRaw` (default `true`). Set it to `false` to drop each record's reference to its
  raw source data after parsing, for large stores that do not need `StoreRecord.raw`.
* Added `CubeConfig.store`, to set `StoreConfig` options such as `digestSpec` and `retainRaw` on the
  Cube's internal Store.
* Enhanced Cube `View`s to reuse their rows across data updates, reloads, regrouping and filtering,
  republishing only values that changed. `Cube.loadDataAsync()` now detects reloads of unchanged
  data, so polled reloads cost nothing downstream.
* Added experimental patch-based record collections within `Store`, so the cost of an incremental
  change scales with the size of the change rather than the store. Enable via `Store` config
  `experimental: {maxPatchRatio: 0.1}` or app-wide via the `xhStoreExperimental` soft config.

#### FetchService - ndjson + string interning

* Added `XH.fetchNdjson()` to consume an NDJSON (newline-delimited JSON) response incrementally, as
  a `lines` async iterable plus a `meta` promise for an optional leading metadata record. It can
  pair with hoist-core v41's `BaseController.renderNdjson()`.
* Added `Store.loadDataAsync()` to load a complete dataset from a sync or async iterable without
  buffering the raw dataset in memory. `Cube.loadDataAsync()` also accepts a streaming source.
* Added `FetchOptions.internStrings` to deduplicate repeated string values within large JSON and
  NDJSON responses, optionally across successive fetches of the same dataset. Skip high-cardinality
  fields via `excludeFields`.

#### Grid - New Column Chooser and Grid APIs

* Rebuilt the desktop grid column chooser. Columns appear in grid order across pinned-left, unpinned
  and pinned-right zones. Users drag within or across zones to reorder, pin and unpin, and toggle
  visibility with a checkbox, a double-click or the space key. Drags respect `hideable`, `movable`
  and `lockColumnGroups`.
* Added an optional Column Library to the chooser, a docked list of hidden columns grouped by
  `Column.chooserGroup`. Enable it with `ColChooserConfig.columnLibrary` and customize it with
  `ColLibraryConfig`.
* Added `ColChooserConfig.mode`. Set it to `'docked'` for a side panel that stays open alongside the
  grid and commits immediately. The default `'modal'` keeps the dialog or popover of prior releases.
  Added `ColChooserButton.modalTarget` to open a modal chooser in a `'popover'` (default) or
  `'dialog'`.
* Columns that set a `chooserDescription` show an info icon in the chooser, with the description in
  a tooltip.
* Added `GridModel.isColumnHideable()` and `GridModel.isColumnMovable()`.
* Added a `position` option to `GridModel.ensureRecordsVisibleAsync()`,
  `ensureSelectionVisibleAsync()`, and `selectAsync()`, to scroll a row to the `top`, `middle`, or
  `bottom` of the viewport.
* Improved `Grid` data update performance. Updates that cannot affect row order or structure skip AG
  Grid's model refresh, and re-sorts run on an idle schedule. Added
  `StoreTransaction.changedFields`, so data producers can declare which fields an update touched.
  Cube `View`s supply it automatically.
* Added `GridModel.getSortedRecords()`, which returns the grid's records in the order it renders
  them, without requiring the grid to be rendered.

#### Admin Console

* Enhanced the config editor. JSON configs backed by a typed class or an instance-config override
  now show a tabbed editor over the resolved, instance-override, database and code-default values.
  Requires hoist-core v41.0.0 or later, and degrades gracefully on earlier versions.
* Added a "View Surrounding Lines" right-click action to the log viewer, to reload the log around a
  line found by filtering.
* Enhanced the Roles module to show friendly names for directory groups, such as Entra ID GUIDs and
  LDAP DNs, and added a search-based directory group picker to the role editor. Both require
  hoist-core v41.0.0 or later, and degrade gracefully on earlier versions.

#### Other Improvements

* `ViewManager` groups now support unlimited nesting, shown as nested sub-menus and as tree grids in
  the Manage dialog. Users can drag views and groups to reorganize them, and renaming a group
  renames it for every view beneath it. `ViewManager` also supports bulk editing of the pin and
  visibility state of views.
* Mobile `DateInput` now opens a themeable calendar picker in a dialog, in place of the native
  `<input type="date">` picker. It adds a `formatString` prop and a `dayPickerProps` escape hatch.
* Hoist Inspector now pops out in a separate browser window. It also tracks `Cube` and `View`
  instances, and adds a Diagnostics panel for the data-pipeline `diagnostics` of selected Stores,
  Cubes, Views and GridModels.
* Added `XH.getCubes()` and `XH.getViews()` to list all active `Cube` and `View` instances.
* Added `Badge.icon`, `CodeInput.lineStyles`, `RestGrid.formBbar`, `Select.valueRenderer` and
  `TextInput.leftElement`. `RestGrid` editor forms now validate `json`-type fields.
* Added `useComposedRefs`, a hook variant of `composeRefs`. Prefer it when composing refs within a
  component render function.

### 🐞 Bug Fixes

* Fixed `GridModel.beginEditAsync()` opening an inline editor that never took keyboard focus.
* Fixed `Grid` retaining an extra generation of records in memory indefinitely.
* Fixed grid export ignoring `GridModel.groupBy`, so exports of a grouped grid did not match the
  rendered row order.
* Fixed `GridFindField` on a tree grid permanently reordering the child arrays returned by
  `Store.getChildrenById()`.
* Fixed `View.getDimensionValues()` returning sets of `undefined` instead of the unique values for
  each dimension.
* Fixed stale `ViewRowData.cubeBuckets` values on rows reused across query updates.
* Fixed Cube `View` forcing a full update on every data update when the `Query`'s fields did not
  include a `BucketSpec.dependentFields` entry.
* Fixed `Query.clone()` keeping dimensions dropped by a dimension-only update, which `View`s then
  aggregated on every row.
* Fixed `SumAggregator`, `MinAggregator`, and `MaxAggregator` mishandling `null` values on
  incremental Cube `View` updates.
* Fixed `StoreRecord.getModifiedValues()` omitting fields modified locally back to their default
  value.
* Fixed the default message for routine exceptions appending the underlying server-side cause.
* Fixed `isValidJson` failing on blank values. Null and empty values now defer to `required`, as
  with Hoist's other constraints.
* Fixed `CodeInput` with `autoFormat` committing reformatted text back to its bound value, leaving
  forms dirty after a reset.
* Fixed async `Select` blocking the main thread for seconds on large `queryFn` results, a regression
  in v86.3.0.
* Fixed mobile app bundles pulling in all of Blueprint's JS and global CSS. The internal
  `parseMenuItems` util now lives at `@xh/hoist/desktop/cmp/menu/impl/MenuItems`. Update any app
  imports of this `@internal` API.

### ⚙️ Technical

* Trimmed `static/polyfills.js` to import `core-js/stable` rather than the bare `core-js` root
  entry, so apps drop shims for unfinished proposals from every bundle.
* Replaced `GridExperimentalFlags.deltaSort` with `deltaSortRatio`. Hoist now manages AG Grid delta
  sorting itself, for re-sorts touching fewer than this percentage of rows. Added
  `GridExperimentalFlags.deferredSortFactor` to tune the pacing of managed re-sorts. Set it to 0 to
  re-sort on every change.
* Added `diagnostics` to `Store`, Cube `View`, and `GridModel`, reporting the work done, time taken
  and path taken for each kind of op. Set `diagnostics.logLevel = 'info'` on an instance to focus on
  it. This API is for troubleshooting and benchmarking only, and may change in any release.
* `Store`s with no validation `Rules` on any `Field` now skip record validation entirely.
  `StoreRecord.validationState` now reports `Valid`, not `Unknown`, for records in such a Store.
* Migrated this repo's own package management from yarn classic to pnpm 11. Apps that use the
  published `@xh/hoist` package need no change.
    * Developers who build against a local hoist-react checkout (`inlineHoist`) now need pnpm to
      install this repo's dependencies (`corepack enable pnpm`, then `pnpm install`). Update any
      `startWithHoist`-style app scripts accordingly.

### ⚙️ Typescript API Adjustments

* Retyped `BaseRow.data` from `ViewRowData` to `PlainObject`. Custom `Aggregator` implementations
  may rely only on queried field values. Use row-level getters such as `BaseRow.isLeaf` in place of
  `data.cubeRowType`.
* Corrected the `ChildRawData.rawData` type from `PlainObject[]` to `PlainObject`.

### 📚 Libraries

* @auth0/auth0-spa-js `2.23 → 2.24`
* @azure/msal-browser `5.17 → 5.19`
* @blueprintjs/core `6.3 → 6.18`
* @blueprintjs/datetime `6.0 → 6.2`
* @codemirror/commands `6.10 → 6.11`
* @floating-ui/react `added @ 0.27`
* @fortawesome/* `7.2 → 7.3`
* @fortawesome/react-fontawesome `3.2 → 3.5`
* @modelcontextprotocol/sdk `1.26 → 1.30`
* @xh/hoist-dev-utils `13 → 14`
* react `18.2 → 19.2`
* react-day-picker `added @ 9.14`
* react-popper `removed`
* react-window `2.2 → 2.3`
* swiper `12.1 → 12.2`
* tsx `4.21 → 4.23`
* zod `4.3 → 4.4`

## 86.4.2 - 2026-08-20

### 🎁 New Features

* Mobile `DateInput` now opens a themeable calendar picker (react-day-picker) within a dialog,
  replacing the OS-provided picker of the native `<input type="date">` element. Adds a
  `formatString` prop to control the in-input display of the value, and a `dayPickerProps` escape
  hatch to pass props (e.g. `disabled` day matchers) directly to the underlying calendar.

### 📚 Libraries

* react-day-picker `added @ 9.14`

## 86.4.1 - 2026-08-11

### 🐞 Bug Fixes

* Fixed `DashContainer` sizing regression introduced with the golden-layout fork in v86.0.0. CSS
  padding applied to the container element was incorrectly counted as available layout space,
  causing dashboard content to render oversized and cut off.
* Revert swiper library to previous version to address swiping regressions (#4559)

### 📚 Libraries

* swiper `14.0 → 12.1`

## 86.4.0 - 2026-07-15

### 🎁 New Features

* Added `PrefService.isSet()` to report whether the current user has an explicit value on file for a
  preference vs. receiving its server-side default - a distinction that cannot be reliably inferred
  by comparing the value to the default. Requires a hoist-core version that emits the backing
  `isSet` flag; against older servers all prefs report as unset.

### 🐞 Bug Fixes

* `PrefService.unset()` now performs a true server-side unset, clearing the user's stored value so
  the preference reverts to its (possibly changing) default and `isSet()` reports `false`.
  Previously it persisted the current default as an explicit user value. Falls back to the legacy
  behavior against hoist-core versions that predate the `xh/unsetPrefs` endpoint.
* Fixed `FilterChooser` popover mode to render an opaque background when expanded.

## 86.3.0 - 2026-07-10

### 🎁 New Features

* `Select` now accepts a `generateOptionFn` prop to resolve an option for a selected value that is
  not present in the current options list (e.g. with `queryFn`-based selects or readonly forms),
  ensuring such values render with their proper label rather than falling back to the raw value.
* `SegmentedControl` options (desktop and mobile) now accept a `testId`, emitted on the option's
  rendered button as `data-testid` for E2E targeting. If an option omits its own `testId` but the
  control has one, an id is auto-derived as `${controlTestId}-${value}` - restoring parity with the
  legacy `ButtonGroupInput` test-hook pattern for apps migrating between the two.

### 🐞 Bug Fixes

* Fixed grid columns configured as `hidden` becoming visible after being grouped and then ungrouped.
  `GridModel` now re-asserts each column's configured visibility whenever `groupBy`
  changes, keeping AG Grid's column state in sync with `columnState`.
* Fixed `StoreFilterField` and grid Find so an active quick-filter or find query no longer returns
  different results when the grid's `groupBy` changes.
* Fixed inline grid cell editors to reliably commit their value when editing ends, including popup
  editors (e.g. `textAreaEditor`) within a dialog, which previously dropped edits on Enter or
  click-away.
* Fixed `Select` to correctly handle non-primitive (object) values: selected-option matching and
  async query de-duplication now use deep equality, so object values no longer render as
  `[object Object]` or collide with one another.
* Hardened the grid column filter's Custom tab against filters it previously mishandled -
  multi-value clauses are now expanded into editable rows and recombined on commit, and filters it
  cannot represent are left untouched rather than corrupted.
* Fixed `FilterChooser` popover mode (formerly `PopoverFilterChooser`) so its collapsed control no
  longer disappears when opened - it now always occupies its place in the layout, so surrounding
  elements no longer shift. Its clear and favorites controls also respond to a single click rather
  than requiring the popover to be opened first. This mode is now enabled more naturally via a new
  option `filterChooser({popover: true})`, deprecating `PopoverFilterChooser`, which remains as a
  thin alias.
* Fixed "not a valid MIME type" console warnings from `FileChooser`. Accepted extensions are now
  passed under a dummy MIME type key, silencing the warnings while continuing to filter selected
  files by extension.

### ⚙️ Typescript API Adjustments

* Retyped `GridModel.colChooserModel` as the new cross-platform `IColChooserModel` interface,
  replacing the bare `HoistModel` type and exposing `isOpen`, `open()`, and `close()` directly.
* Added the exported `HoistRoute` type - Router5's `Route` extended with Hoist's `omit` key - and
  retyped `HoistAppModel.getRoutes()` to return it, so declarative route exclusion (e.g.
  `omit: !XH.getUser().isHoistAdmin`) now type-checks without a cast.

### 🤖 AI Docs + Tooling

* Fixed the MCP server and `hoist-ts` CLI TypeScript symbol tools (`search`, `symbol`, `members`)
  returning no results on Windows, where a path-separator mismatch left the symbol index empty. Path
  handling is now normalized so the developer tools work on Windows as well as macOS/Linux.

### 📚 Libraries

* @auth0/auth0-spa-js `2.21 → 2.23`
* @azure/msal-browser `5.14 → 5.16`
* swiper `12.1 → 14.0`

## 86.2.0 - 2026-06-25

### 🎁 New Features

* `CodeInput` / `JsonInput` now auto-format content for display via their configured `formatter`,
  controlled by a new `autoFormat` prop. On editable inputs, content is tidied automatically on blur
  (never mid-edit) - users get clean, consistently-formatted JSON without reaching for the format
  button. For `readonly` inputs it defaults to true, so applications can bind directly to raw source
  values and drop their pre-formatting logic, simplifying call sites substantially.
* Grid column filter specs now support a `sortValue` config, letting the Values tab of the filter
  dialog sort its entries the same way the underlying grid column sorts them. When not provided, the
  column's own `sortValue` is used.
* `GridModel.levelLabels` now accepts a partial array covering only the top levels of a tree or
  grouped grid. The "Expand to..." menu and `ExpandToLevelButton` offer one entry per labelled
  level, so deeper, unlabelled levels (e.g. system-managed) are no longer required and are omitted
  as expand-to targets - previously a too-short array disabled the feature entirely.
* Added a `lossless` option to `fmtQuantity` to compact values to millions / billions units only
  when doing so loses no precision, rendering the full value otherwise (e.g. `7,100,100` stays
  `7,100,100` rather than collapsing to `7.10m`).

### 🐞 Bug Fixes

* Fixed grid `NumberEditor` to allow starting an edit by typing `-`, `+`, or `.` (e.g. to enter a
  negative or decimal value), while reliably rejecting other non-numeric keypresses.
* `fmtNumber` now treats a `precision` of `null` as full, unrestricted precision rather than
  `'auto'`, aligning a `NumberInput` with `precision: null` so its blurred display matches its
  focused and committed (full-precision) value.
* Fixed inline grid editing not ending when clicking empty grid space to the right of the last
  column or below the last row - such clicks now commit the active edit.
* Fixed `Icon.placeholder()` to render with the correct width.
* `CheckboxButton` no longer leaks `HoistInputProps` into underlying HTML `<button>` element.
* Fixed `Select` (and `SelectEditor`) dropdown menu sizing: windowed menus now auto-size to their
  option labels instead of the control/cell width, and an explicit `menuWidth` is respected rather
  than overridden by content auto-sizing.

### ⚙️ Typescript API Adjustments

* `GridFilterFieldSpec.renderer` is now typed as a pure value transform (`GridFilterRenderer`),
  rather than a `ColumnRenderer`. This more accurately represents the existing run-time limitation
  that a complex column renderer would throw.

### ✨ Styles

* Vertical (left/right) `TabContainer` switchers now render a modern rounded-pill treatment by
  default, customizable via new `--xh-tab-switcher-vertical-*` CSS variables.

## 86.1.0 - 2026-06-22

### 🎁 New Features

* Added a mobile `SegmentedControl` input - the mobile counterpart to the desktop component, with a
  matching `options`-driven API for selecting a single value from a set of mutually exclusive
  choices. Built on Hoist's mobile `Button` (no Blueprint dependency).
    * The shared `SegmentedControlOption` option types now export from `@xh/hoist/cmp/input` rather
      than the desktop `SegmentedControl` module; update any direct type imports.
* Added a `leftIcon` prop to mobile `TextInput`.
* `FilterChooser` and grid column filters on a timestamp (`date`) field now filter by calendar day,
  comparing against full-day bounds for range and equality operators rather than midnight - e.g.
  `> 2023-05-31` excludes the 31st and `= 2023-05-31` matches any time that day. Filter specs now
  default a `date` source field to `fieldType: 'localDate'`; set `fieldType: 'date'` for exact
  timestamps. Applications using workarounds to provide similar behavior may be able to unwind that
  behavior and rely on Hoist default behavior.

### 🐞 Bug Fixes

* Fixed the "Is blank" / "Is not blank" grid column filters for `tags`-typed fields - empty tag
  arrays now correctly match "Is blank", and such filters are edited on the Custom tab rather than
  producing a phantom blank entry in the Values list.
* Fixed an issue where `Grid` column headers could fall out of sync with body content during
  horizontal scrolling when both `enableFullWidthScroll` and `useVirtualColumns` were enabled.
* Updated `DynamicTabSwitcher` to properly apply `testId` passed down by `TabContainer`.
* Ensure publication of `router5-plugin-browser` TS module augmentation.
* Set an explicit `%` unit on the `flex-basis: 0` of `TabContainer`'s flex shorthand to ensure that
  the `0` is not interpreted as a `0px` basis and that the container sizes as expected.
    * ⚠️Apps that upgrade to `hoist-dev-utils v13.x` and use `flex: 1 1 0` or `flex-basis: 0` should
      verify that their flex layouts continue to work as expected and add an explicit unit if not
      (e.g. `flex: 1 1 0%` or `flex-basis: 0%`).

### ⚙️ Technical

* `JsonBlobService` and `HoistAuthModel` now accept an optional `CallContextLike` argument on all of
  their public methods, allowing callers to nest their fetches within an existing trace.

### ✨ Styles

* Mobile `Button` now defaults to a more touch-friendly height (40px, up from 28px) and rounder
  corners for buttons in body content. Toolbar buttons derive their height from the toolbar size so
  a single token drives both, landing slightly taller than before (34px, up from 28px).
    * `SegmentedControl` adopts the same standard height for a consistent control row.
    * ⚠️ Mobile buttons outside toolbars are now taller - verify body / form / panel layouts that
      pair tightly with button dimensions.
* Mobile tab content (`TabContainer`) now takes the themed app background, so content reads
  correctly in dark mode rather than showing through to Onsen's light default page background.
* Applied the active theme's `color-scheme` onto `html` and added a `theme-color` meta tag matching
  the active theme's app-bar color, so browser chrome and overscroll / safe-area regions might
  better match the theme.

### 📚 Libraries

* @azure/msal-browser `5.13 → 5.14`

## 86.0.1 - 2026-06-16

### 🐞 Bug Fixes

* Fixed a circular import introduced in v86 that caused problems for apps using `@ComputeOnce`.
* Fixed a regression to favorites icon size for `FilterChooser.`

### ⚙️ Technical

* `TrackService`, `PrefService`, and `TraceService` now flush their pending entries reliably when
  the page is hidden or unloaded, reacting to `XH.pageState` and issuing the flush via
  `fetch({keepalive: true})` (replacing the less reliable `beforeunload` + normal-fetch approach).

### 📚 Libraries

* @azure/msal-browser `5.11 → 5.13`
* mobx `6.15 → 6.16`

## 86.0.0 - 2026-06-12

### 💥 Breaking Changes (upgrade difficulty: 🟠 MEDIUM - library upgrades + component API changes)

See [`docs/upgrade-notes/v86-upgrade-notes.md`](docs/upgrade-notes/v86-upgrade-notes.md) for
detailed, step-by-step upgrade instructions with before/after code examples.

* Requires AG Grid 35. Apps must bump their `ag-grid-community`, `ag-grid-enterprise`, and
  `ag-grid-react` dependencies to `35.x`. No Hoist API changes are required. See the
  [AG Grid v35 upgrade guide](https://www.ag-grid.com/javascript-data-grid/upgrading-to-ag-grid-35/).
* Upgraded `@azure/msal-browser` to v5. Hoist no longer hard-codes `system.iframeHashTimeout`. Apps
  that override MSAL `system`, `cache` or `auth` options via `msalClientOptions` on `MsalClient`
  must review the
  [v4 → v5 migration guide](https://learn.microsoft.com/en-us/entra/msal/javascript/browser/v4-migration)
  for renamed or removed keys.
* Deprecated `HoistBase.withSpan()` and the `FetchOptions.span` / `loadSpec` fields, in favor of the
  `Runner` chain (`runner().span()`) and the new `CallContext` argument to fetch methods (see below
  for more details). Both log a warning and are scheduled for removal in v88.
* Upgraded `CodeInput` to CodeMirror v6 (upgraded from v5).
    * Removed `editorProps` prop - most use cases now supported via first-class `CodeInput` props
      such as `readonly`, `language`, `lineNumbers`, and `lineWrapping`.
    * Replaced the `mode` prop with `language`. See
      [language-data](https://github.com/codemirror/language-data/blob/main/src/language-data.ts)
      for valid language strings (aliases and names are both accepted).
* Redesigned `FileChooser`, moving configuration from component props to the `FileChooserModel`
  constructor config and adding a fully customizable display API.
    * Options such as `accept` and the file-size limits are now set on `FileChooserModel` rather
      than as `FileChooser` props.
    * Renamed `maxSize` / `minSize` to `maxFileSize` / `minFileSize`.
    * Removed `enableMulti` / `enableAddMulti` - use `maxFiles` (set to `1` for single-file
      selection).
    * Removed `targetText` and `showFileGrid` - customize via the new `emptyDisplay` / `fileDisplay`
      content props. The default `fileDisplay` is a file grid, or a compact card with replace /
      remove actions when `maxFiles` is 1.
    * Removed the `onFilesChange()` model hook - react to the observable `files` array or use the
      new `onFileAccepted` / `onFileRejected` callbacks.
* `DashContainerModel` no longer persists per-view `icon` in its layout state, aligning with
  `DashCanvasModel`. Icons now always come from the `DashViewSpec`. Apps that set
  `DashViewModel.icon` at runtime still see it render, but the override is no longer saved.
* Removed the `serializeIcon()` / `deserializeIcon()` helpers from `@xh/hoist/icon`, which existed
  only to support the above.
* Replaced the mobile `DateInput`'s picker with the browser's native `<input type="date">`, dropping
  the abandoned `react-dates` dependency. Removed the obsolete `formatString`,
  `initialMonth`, `placeholder`, and `singleDatePickerProps` props from `DateInputProps`.

### 🎁 New Features

* `FileChooser` gained extensive new capabilities as part of its redesign: a `maxFiles` limit, fully
  customizable `emptyDisplay` / `fileDisplay` content, `onFileAccepted` / `onFileRejected`
  callbacks, configurable rejection toasts, `maskOnDrag` / `maskOnDisabled` options, and a
  programmatic `openFileBrowser()` method. In multi-file mode a persistent drop target sits
  alongside the grid - placement set via the `dropTargetPlacement` prop (`left`, `top`, or
  `hidden`) - so users can keep adding files until the limit is reached.
* Added the `Runner` API - a fluent builder (via `HoistBase.runner()`) that composes spanning,
  logging, activity tracking, metrics, and task-linking around async work and fetch calls. It
  threads a shared `CallContext` (trace + load state) across call boundaries, which fetch methods
  now accept as an optional argument.
* Added a client-side `MetricsService` (`XH.metricsService`) for recording timers and counters,
  batched to the server's Micrometer registry. Recording requires `hoist-core >= 40.0.1`.
* Trace spans can now chain onto a remote `traceparent` received off-channel (e.g. a WebSocket, SSE,
  or queue message), in addition to a local parent span.
* Desktop `DateInput` now supports a `commitOnChange` prop (default `true`). Set to `false` to defer
  parsing and value commit until blur, Enter, or picker selection. Useful when configuring
  `parseStrings` such that one format is a prefix of another (e.g. `MM/DD/YY` and `MM/DD/YYYY`),
  where the eager default would reformat the user's text mid-typing.
* `SegmentedControl` now supports a per-option `intent`, with an option's own intent taking
  precedence over the control-level default. Its control-level `intent` prop was widened from
  `'none' | 'primary'` to `'none' | Intent`, now accepting `success` / `warning` / `danger` as well
  (a backward-compatible widening).
* Added `pathPrefix` to `PersistOptions` - an inheritable prefix prepended to the resolved `path`,
  concatenated through `persistOptions()`. Enables hierarchical namespacing of persistence so a
  parent model can scope all descendants (`@persist` properties, `markPersist` calls, child
  `GridModel` / `PanelModel` / etc.) under a single shared key in one backing store. See
  [`docs/persistence.md`](docs/persistence.md#hierarchical-namespacing-with-pathprefix).
* Added exported `persistOptions()` function for merging one or more `PersistOptions` objects, with
  later arguments overriding earlier ones. Replaces the now-deprecated
  `PersistenceProvider.mergePersistOptions`.

### 🐞 Bug Fixes

* Updated the chart right-to-left "zoom out" gesture to activate for charts configured with the
  modern `chart.zooming.type` Highcharts option, in addition to the legacy `chart.zoomType`.
* Improved desktop `Select` to no longer hijack `Home`/`End` keys, allowing native caret movement in
  the input. See [#3930](https://github.com/xh/hoist-react/issues/3930).
* Fixed `GridFilter` column header values tab crashing with a duplicate-ID error when re-opened for
  a `tags`-typed field with an active filter.
* Fixed `RelativeTimestamp` ignoring an explicitly passed `model` prop when resolving its `bind`
  source - the prop is now honored, falling back to the context model only when unset.
* Fixed `UniqueAggregator` permanently caching `null` on grouped cube rows after a diverge →
  reconverge sequence of child updates; the aggregator now falls back to a sibling re-scan when the
  cache could be transitioning.
* Fixed a set of view title-handling bugs in the Dash components: `DashCanvasModel.loadState()`
  wiped titles omitted from state entries, `DashContainerModel` ignored incoming titles when
  reloading state over existing views (e.g. failing to reset renames on `restoreDefaultsAsync()`),
  and `DashContainer` tab headers lost renames after a drag. Omitted titles now reset to the
  `DashViewSpec` default in both components.
* Fixed `DashCanvasModel` not publishing layout-only state changes - e.g. `restoreDefaults()` after
  a user had only moved or resized widgets - leaving persisted state stale.
* Fixed `GridModel.beginEditAsync()` ignoring a specified `record` with the id `0`.
* Fixed the `DashCanvas` view menu showing a `Replace` option with an empty fly-out when no view
  specs remain available - the option is now hidden, matching the handling of `Add`.

### 🤖 AI Docs + Tooling

* Added a `hoist-read-doc` MCP tool that reads a full document by exact ID, giving MCP parity with
  the `hoist-docs read` CLI and `hoist-core`'s `hoist-core-read-doc`.
* `hoist-read-doc`, the `hoist://docs/{id}` resource, and `hoist-docs read` now tolerate common
  doc-ID shortenings (e.g. `grid`, `core`, `v85`), resolving to the canonical ID or suggesting
  candidates when ambiguous.
* Added a `hoist-docs ping` CLI subcommand mirroring the `hoist-ping` MCP tool; both now report the
  indexed `@xh/hoist` library version.
* MCP/CLI symbol JSDoc is no longer truncated at the first `@`-prefixed line inside a fenced code
  block (e.g. an `@observable.ref` in a usage example), recovering example code, "SEE ALSO" lists,
  and trailing prose that were previously dropped.

### 📚 Libraries

* @azure/msal-browser `4.29 → 5.11`
* @hello-pangea/dnd `added @ 18.0` - a maintained drop-in fork of react-beautiful-dnd
* @seznam/compose-react-refs `removed` - replaced by `composeRefs` in `@xh/hoist/utils/react`
* @xh/hoist-dev-utils `12 → 13`
* ag-grid `34 → 35`
* clipboard-copy `removed` - replaced by `copyToClipboard` in `@xh/hoist/utils/js`
* codemirror `removed` - replaced by the CodeMirror 6 `@codemirror/*` packages
* debounce-promise `removed` - replaced by `debouncePromise` in `@xh/hoist/promise`
* golden-layout `removed` - forked into `kit/golden-layout/`
* jquery `removed` - apps should be able to drop any `jquery` pin in `resolutions`
* react-beautiful-dnd `removed`
* react-dates `removed`
* react-dropzone `10.2 → 15.0`
* react-select `4.3 → 5.10`
* react-windowed-select `3.1 → 5.2`
* semver `7.7 → 7.8`

---

For versions prior to v86, see [CHANGELOG-archive.md](./docs/archive/CHANGELOG-archive.md).
