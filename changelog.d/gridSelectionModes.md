### 🎁 New Features

* Grids with both `selModel` and `cellSelectionModel` switch more cleanly between row and cell
  selection. A drag or Shift+Left/Right selects cells, and a click or Esc returns to selecting rows.
* `GridConfig.cellSelectionModel` takes `'singleRange'`, `'multipleRanges'` or `'disabled'`.

### 🐞 Bug Fixes

* Fixed Ctrl+click not deselecting a selected grid cell on Windows and Linux.

### ✨ Styles

* The focused grid cell has a gray border, also shown for keyboard focus.
