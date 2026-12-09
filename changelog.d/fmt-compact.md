### 🎁 New Features

* Added `fmtCompact`, with `compactRenderer` and `compactTextRenderer`, to show a number in the
  largest unit it fills - K, M, B or T - with three significant digits, such as `48.5B`. Its
  `compactPrecision` sets the places of a compacted value, and `precision` those of a whole one.
* Added `compact` to the built-in named formats, over `fmtCompact`. It takes the number options,
  so a reference cannot set `compactPrecision`.
