### 🎁 New Features

* Added `GridExportService.exportWorkbookAsync()`, which exports several grids to one Excel
  workbook, one sheet per grid. Each sheet matches that grid's own Excel export, and can set its
  own tab colour. Requires hoist-core 45.2 or later.
* Added `GridExportService.getExportSheet()`, which returns one grid's sheet without exporting it.
  The new `ExportSheet` type documents the payload that hoist-core renders.
