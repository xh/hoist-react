### 🎁 New Features

* Added `KeyedUniqueAggregator` to `@xh/hoist/data`, to roll up a value copied onto leaves from a
  coarser key, such as a fund's NAV on each position. A row grouped by the key shows its value.
  Other rows combine each key's value once with `crossKeyAggregator`, or show null.
