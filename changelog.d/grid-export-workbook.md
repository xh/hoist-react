### 🎁 New Features

* Added `GridExportService.exportWorkbookAsync()`, which exports several grids to one Excel
  workbook, one sheet per grid. Each sheet matches that grid's own Excel export. Sheets of one
  `report` share a tab colour, and a workbook with several reports starts each sheet name with its
  report. Requires hoist-core with multi-sheet export support
  (xh/hoist-core#677).
* Added `GridExportService.getExportSheet()`, which returns one grid's sheet without exporting it.
  The new `ExportSheet` type documents the payload that hoist-core renders.
