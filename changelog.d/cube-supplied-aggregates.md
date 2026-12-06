### 🎁 New Features

* Added the `SUPPLIED` Cube aggregator, for measures only the data source can roll up, such as VaR.
  Its group rows read values passed to `Cube.loadDataAsync()`, `updateDataAsync()` or the new
  `updateAggregatesAsync()`, keyed by the group's dimension values. `View.suppliedGroupingSets`
  lists the groupings a View needs values for.
