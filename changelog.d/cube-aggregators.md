### 🎁 New Features

* Added `LastAggregator` and `FirstAggregator` to `@xh/hoist/data`, to roll a group up to the value
  of its latest or earliest leaf by a second field, such as the latest price of each symbol by
  date.
* Added `SeriesSumAggregator` to `@xh/hoist/data`, as the `SERIES_SUM` token, to sum series values
  such as daily P&L point by point, aligned from the end.
