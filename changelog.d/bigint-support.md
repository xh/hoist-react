### 🎁 New Features

* `Store`, `Cube`, `FieldFilter` and the number formatters now accept `bigint` values and convert
  them. `int`, `number`, `date` and `localDate` fields convert a `bigint` to a number, and throw an
  exception that names the field if the value is outside the safe integer range. Record IDs become
  strings. Filter values become a number, or a string outside that range.
