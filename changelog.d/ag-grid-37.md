### 💥 Breaking Changes

* Hoist now requires AG Grid `37`. Apps must bump their `ag-grid-community`, `ag-grid-react`, and
  (if used) `ag-grid-enterprise` dependencies to `37.0` or later. See AG Grid's "Upgrading to AG
  Grid 37" guide for its own breaking changes.
* `AgGrid` now sets AG Grid's `scrollGestureMode: 'axisLocked'`, which needs `ScrollGestureModule`.
  `AllCommunityModule` includes it. Apps that register an explicit list of modules must add it.

### 🐞 Bug Fixes

* Fixed grids scrolling diagonally on touch devices. `AgGrid` now locks each wheel, trackpad or
  touch gesture to its dominant axis with AG Grid's `scrollGestureMode`, which replaces Hoist's
  own wheel-only workaround.

### ⚙️ Technical

* `GridModel.localExport()` now reports a failed export with `XH.handleException()`. AG Grid 37
  runs exports asynchronously.

### ✨ Styles

* Removed Hoist's cell focus and range border rules for grids. AG Grid 37 draws focus and range
  edges as overlays, so the focused cell in a cell-selection grid no longer shows a 2px right edge.

### 📚 Libraries

* ag-grid `36.3 → 37.0`
