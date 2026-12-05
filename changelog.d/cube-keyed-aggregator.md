### 🎁 New Features

* Added `KeyedAggregator` to `@xh/hoist/data`, to roll up a value copied onto leaves from a coarser
  key, such as a fund's NAV on each position. A row that pins the key shows the value. The root
  counts it once per key, as do rows grouped by its `keyAttributes`, such as a fund's style.
