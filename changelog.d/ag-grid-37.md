### 💥 Breaking Changes

* Requires AG Grid `37`. See AG Grid's "Upgrading to AG Grid 37" guide.
* `AgGrid` now sets AG Grid's `scrollGestureMode: 'axisLocked'`, which needs `ScrollGestureModule`.
  `AllCommunityModule` includes it. Apps that register an explicit list of modules must add it.

### 🐞 Bug Fixes

* Fixed grids scrolling diagonally on touch devices. `AgGrid` now locks each wheel, trackpad or
  touch gesture to its dominant axis with AG Grid's `scrollGestureMode`, which replaces Hoist's
  own wheel-only workaround.

### ⚙️ Technical

* `Grid` tooltips still open below the pointer, not above the cell as AG Grid 37 does by default. To
  place them elsewhere, set AG Grid's `tooltipAnchor`, `tooltipPosition` and `tooltipOffset` in
  `agOptions`.

### 📚 Libraries

* ag-grid `36.3 → 37.0`
