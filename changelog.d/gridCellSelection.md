### 🎁 New Features

* Added `GridConfig.cellSelectionModel` for Excel-style cell range selection, with ranges readable
  from the new `GridModel.cellSelectionModel`. Requires ag-Grid Enterprise `CellSelectionModule`.
  Select a cell from code with `cellSelectionModel.selectCellAsync()`.
* Added `GridModel.ensureColumnVisibleAsync()`, which scrolls to a column, expanding or collapsing
  a column group as needed to display it.

### ✨ Styles

* Added `--xh-grid-range-bg` and `--xh-grid-range-border-color` to style selected cell ranges.
