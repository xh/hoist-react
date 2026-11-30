### 💥 Breaking Changes

* `Grid` writes Store updates that change only row values to the ag-Grid row nodes directly, so
  ag-Grid does not fire `rowDataUpdated` for them. If an app sets `agOptions.onRowDataUpdated`,
  react to Store changes instead.

### 🐞 Bug Fixes

* Fixed tree grids that rebuilt the whole tree on the next sort, expand or collapse after a
  streaming update. Large tree grids now respond to these actions much faster.
