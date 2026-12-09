### 🎁 New Features

* Added `externalAggregates` and `externalInfo` options to `Cube.loadDataAsync()`. Views apply the
  data and the external values together, so they never show one load's rows with another load's
  external values.
* Added the `EXTERNAL_IGNORE_FILTER` Cube aggregator, and an `ignoreFilter` option on
  `ExternalAggregator`. Each group row reads its value by its own dimension values, under any
  filter.

### 🐞 Bug Fixes

* Fixed `CubeField.canAggregateFn` on pivot cells, which got an empty `appliedDims` and ignored the
  group row. A cell now calls it for its group row's dimension and for its pivot dimension, each
  with the cell's dimension values on both axes, and aggregates only if both return true.
* Fixed pivoted Cube Views keeping the old pivot dimension after a query switched to another
  dimension with the same values. `ViewResult.paths` named the old dimension, and reused pivot
  cells aggregated against it.
