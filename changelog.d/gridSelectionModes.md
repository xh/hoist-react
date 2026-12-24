### 🎁 New Features

* Grids with both `selModel` and `cellSelectionModel` now have a row mode and a cell mode. Each mode
  works as a grid with only that kind of selection does. A drag across cells enters cell mode and
  clears the row selection, and a plain click or Esc returns to row mode. Set `selModel: 'disabled'`
  for a grid that puts cells first.
* Sorting, filtering or expanding a `Grid` now keeps the active cell selected on its record, rather
  than clearing every selected cell.
* `GridConfig.cellSelectionModel` now takes a mode: `'singleRange'`, `'multipleRanges'` or
  `'disabled'`. `true` and `false` still work, as `'multipleRanges'` and `'disabled'`.

### 🐞 Bug Fixes

* Fixed Ctrl+click on a selected cell not deselecting it in a `Grid` on Windows and Linux. Grids
  treated Ctrl+click as a right-click on every platform, but it is one only on a Mac.

### ✨ Styles

* Changed the focused cell border in grids from blue to gray, to set it apart from selected cells.
  Keyboard focus on a cell now shows this border too, in place of the blue outline ring.
