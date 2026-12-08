### 🎁 New Features

* Added `KeyedUniqueAggregator` to `@xh/hoist/data`, to roll up a value copied onto leaves from a
  coarser key, such as a fund's NAV on each position. A row grouped by the key, or in a View
  filtered to it, shows its value. Other rows combine each key's value once with `acrossKeys`, or
  show null.
* Added `Aggregator.dependsOnFilter`, for a custom Cube aggregator whose value depends on the
  View's filter.
