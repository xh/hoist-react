### 🎁 New Features

* Added the `SUPPLIED` Cube aggregator, for measures only the data source can roll up, such as VaR.
  Its group rows read values passed to `Cube.loadDataAsync()`, `updateDataAsync()` or the new
  `updateAggregatesAsync()`, keyed by the group's dimension values. `View.suppliedGroupingSets`
  lists the groupings a View needs values for.
* Added `KeyedAggregator` to `@xh/hoist/data`, to roll up a value copied onto leaves from a coarser
  key, such as a fund's NAV on each position. A row that pins the key shows the value. The root
  counts it once per key, as do rows grouped by its `keyAttributes`, such as a fund's style.
