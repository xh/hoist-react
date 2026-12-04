### 🎁 New Features

* Added `sortBy` and `limit` to the Cube `QueryConfig`. `sortBy` orders the rows under each parent,
  in the form `GridModel.sortBy` takes. `limit` keeps the top N rows of a dimension under each
  parent, such as `{symbol: 5}`, and counts the rest in their parents' totals. Rows with a null
  value sort last in either direction, so a cut keeps rows with values first.
