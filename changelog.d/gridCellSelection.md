### 🎁 New Features

* Added `GridConfig.cellSelectionModel` for Excel-style cell range selection, with ranges readable
  from the new `GridModel.cellSelectionModel`. Requires ag-Grid Enterprise `CellSelectionModule`.
  Select cells from code with `cellSelectionModel.selectRangeAsync()`.
* Added `GridModel.ensureColumnVisibleAsync()`, which scrolls to a column, expanding or collapsing
  a column group as needed to display it.

### 🐞 Bug Fixes

* Fixed focused cells shifting their content by 1px in grids without cell borders.

### ✨ Styles

* Added `--xh-grid-range-bg` and `--xh-grid-range-border-color` to style selected cell ranges.
