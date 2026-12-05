### 🎁 New Features

* Added `MaxByAggregator` and `MinByAggregator` to `@xh/hoist/data`, to roll a group up to the value
  of the leaf with the greatest or least value of a second field, such as the latest price of each
  symbol by date. Order by one field, several fields, or a function. A row is null where the
  leaves tied for its sort value disagree on the value.
