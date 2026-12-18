### 💥 Breaking Changes

* `precision` in `fmtQuantity` and the `quantity` format now applies only to a value in a unit. An
  unscaled value uses the new `unscaledPrecision`, which defaults to 0. This includes a value that
  `lossless` leaves unscaled. If you set `precision` and need decimals on those values, also set
  `unscaledPrecision`.

### 🎁 New Features

* Added `useThousands` and `useTrillions` to `fmtQuantity` and the `quantity` format, both off by
  default.

### 🐞 Bug Fixes

* `fmtQuantity` now moves a value that rounds to 1,000 of a unit into the next unit, such as
  `1.00b`, not `1,000.00m`.
* `fmtQuantity` now keeps the unit before a string `label`, such as `1.20b USD`. The label replaced
  the unit before.
