### 🎁 New Features

* Added support for `bigint` values in `Store`, `Cube` and the number formatters. `int`, `number`,
  `date` and `localDate` fields convert a `bigint` to a number, and throw an exception that names
  the field if the value is outside the safe integer range. Record IDs can be a `bigint`, which
  becomes a number, or a string outside that range.
