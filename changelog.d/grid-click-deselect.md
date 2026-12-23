### 🐞 Bug Fixes

* Fixed a click on the only selected row in a `Grid` deselecting it, a new default in AG Grid 37.
  A double-click on a selected row also cleared the selection, so `onRowDoubleClicked` handlers
  read a null `selectedRecord`. Ctrl/Cmd+click still deselects a row, but the Space key no longer
  does.
