### 🎁 New Features

* Grids with both `selModel` and `cellSelectionModel` now have a row mode and a cell mode. Each mode
  works as a grid with only that kind of selection does. A drag across cells enters cell mode and
  clears the row selection, and Esc returns to row mode.

### 🐞 Bug Fixes

* Fixed Ctrl+click on a selected cell not deselecting it in a `Grid` on Windows and Linux. Grids
  treated Ctrl+click as a right-click on every platform, but it is one only on a Mac.

### ✨ Styles

* Changed the focused cell border in grids from blue to gray, to set it apart from selected cells.
