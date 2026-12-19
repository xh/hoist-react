### 💥 Breaking Changes

* Changed `fmtQuantity` `precision` to apply only to a value shown in a unit, such as `2.50m`. A
  value shown without a unit uses the new `unscaledPrecision`, default 0. A call that passes
  `precision` for fractional values below the smallest unit must also set `unscaledPrecision` to
  keep their decimals.

### 🎁 New Features

* Added `useThousands` and `useTrillions` to `fmtQuantity` and the `quantity` format, both off by
  default.

### 🐞 Bug Fixes

* Fixed `fmtQuantity` showing `1,000.00m` instead of `1.00b`.
* Fixed `fmtQuantity` dropping the unit when given a string `label`.
