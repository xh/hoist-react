### 💥 Breaking Changes

* Tree grids write Store updates that change only row values to the ag-Grid row nodes directly,
  so ag-Grid does not fire `rowDataUpdated` for them. If an app sets `agOptions.onRowDataUpdated`
  on a tree grid, react to Store changes instead.

### 🐞 Bug Fixes

* Fixed tree grids that rebuilt the whole tree on the next sort, expand or collapse after a
  streaming update. Large tree grids now respond to these actions much faster.
