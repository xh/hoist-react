### 🎁 New Features

* Enhanced the `EXTERNAL` Cube aggregator:
    * Pivot cells now take their values from `EXTERNAL` aggregates. `View.groupShape.cellGroupings`
      lists the groupings a pivoted View reads.
    * Added `Cube.loadAsync()`, which loads data and external aggregates in one update.
* Enhanced Cube Views to pivot on a dimension that is also a row dimension.

### 🐞 Bug Fixes

* Fixed `CubeField.canAggregateFn` on pivot cells to also check the cell's group row.
* Fixed pivoted Cube Views keeping the old pivot dimension after a query switched to another
  dimension with the same values.
