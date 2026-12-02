### 🎁 New Features

* Added `GridFindField.mode`. Set it to `cells` to find matching grid cells and select each in
  turn, as Excel's Find does, expanding any collapsed row or column group that hides a match. Set
  `includeHeaders` to find column headers too. Mode `cells` requires
  `GridConfig.cellSelectionModel`. The default `rows` mode finds and selects matching records, as
  before.
* Added `GridFindField.enableHotkey` to let Ctrl+F focus the field in place of the browser's find.

### 🐞 Bug Fixes

* Fixed `StoreFilterField` and `GridFindField` matching empty values to a query such as "null".
* Fixed `GridFindField` step buttons taking focus from the input, which stopped Enter and the arrow
  keys from stepping until the user clicked back into the input.
