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
