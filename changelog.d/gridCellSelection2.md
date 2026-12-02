### 🎁 New Features

* `StoreFilterField` and `GridFindField` now match what each cell shows: the text of a column's
  `textRenderer`, else the raw value. A number matches as formatted, such as `1,234.50`, and no
  longer on hidden digits. Without a grid, a date matches as `YYYY-MM-DD`.

### 🐞 Bug Fixes

* Fixed focused cells shifting their content by 1px in grids without cell borders.
