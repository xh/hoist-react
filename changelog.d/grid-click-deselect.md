### 🐞 Bug Fixes

* Fixed a click on the only selected row in a `Grid` deselecting it, new with AG Grid 37.
  `onRowDoubleClicked` handlers read a null `selectedRecord` as a result.
