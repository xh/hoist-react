### 🎁 New Features

* Grids with both `selModel` and `cellSelectionModel` now have a row mode and a cell mode. Each mode
  works as a grid with only that kind of selection does. A drag across cells enters cell mode and
  clears the row selection, and Esc returns to row mode. A `GridFindField` step in `cells` mode
  also enters cell mode. `selModel` mode `multiple` now works with cell selection.
