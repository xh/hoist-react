### 💥 Breaking Changes

* `fmtQuantity` `precision` now applies only to values shown in a unit. Use the new
  `unscaledPrecision` for unscaled values. It defaults to 0, or to full precision with `lossless`.

### 🎁 New Features

* Added `useThousands` and `useTrillions` to `fmtQuantity` and the `quantity` format, both off by
  default.

### 🐞 Bug Fixes

* Fixed `fmtQuantity` showing `1,000.00m` instead of `1.00b`.
* Fixed `fmtQuantity` dropping the unit when given a string `label`.
