### 🎁 New Features

* Added `Cube.loadAsync()`, which loads data and external aggregates together. Views apply both at
  once, so they never show one load's rows with another load's external values.

### 🐞 Bug Fixes

* Fixed `CubeField.canAggregateFn` on pivot cells, which got an empty `appliedDims` and ignored the
  group row. A cell now calls it for its group row's dimension and for its pivot dimension, each
  with the cell's dimension values on both axes, and aggregates only if both return true.
* Fixed pivoted Cube Views keeping the old pivot dimension after a query switched to another
  dimension with the same values. `ViewResult.paths` named the old dimension, and reused pivot
  cells aggregated against it.
