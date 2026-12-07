### 🎁 New Features

* Added `GridFindField.mode`. Set it to `cells` to find and select matching cells, as Excel's Find
  does, and `includeHeaders` to match column headers too. Mode `cells` requires
  `GridConfig.cellSelectionModel`.
* Added `GridFindField.enableHotkey` to let Ctrl+F focus the field in place of the browser's find.

### 🐞 Bug Fixes

* Fixed `StoreFilterField` and `GridFindField` matching empty values to a query such as "null".
* Fixed `GridFindField` step buttons taking focus from the input, which stopped Enter and the arrow
  keys from stepping until the user clicked back into the input.
