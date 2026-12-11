### 🎁 New Features

* Added `GridExportService.exportWorkbookAsync()`, which exports several grids to one Excel
  workbook, one sheet per grid. Each sheet matches that grid's own Excel export. Sheets of one
  `report` share a tab colour, and a workbook with several reports starts each sheet name with its
  report. Requires a hoist-core version with multi-sheet export support.
* Added `GridExportService.getExportSheet()`, which returns one grid's sheet without exporting it.
  The new `ExportSheet` type documents the payload that hoist-core renders.
