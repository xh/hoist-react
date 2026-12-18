### 🎁 New Features

* Added `useThousands` and `useTrillions` to `fmtQuantity` and the `quantity` format, both off by
  default.

### 🐞 Bug Fixes

* `fmtQuantity` now moves a value that rounds to 1,000 of a unit into the next unit, such as
  `1.00b`, not `1,000.00m`.
* `fmtQuantity` now keeps the unit before a string `label`, such as `1.20b USD`. The label replaced
  the unit before.
