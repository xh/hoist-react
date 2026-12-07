### 🎁 New Features

* Added the `EXTERNAL` Cube aggregator, for measures only the data source can roll up, such as VaR.
  Load its group values with `Cube.loadExternalAggregatesAsync()` and
  `updateExternalAggregatesAsync()`, apart from the data.
* Added `View.groupShape`, describing a View's groupings and the dimension values its filter fixes -
  what an app needs to fetch values for each group row.
