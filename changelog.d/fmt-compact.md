### 🎁 New Features

* Added `fmtCompact`, with `compactRenderer` and `compactTextRenderer`, to show a number in the
  largest unit it fills - k, m, b or t - with three significant digits, such as `48.5b`. Its
  `compactPrecision` sets the places of a compacted value, and `precision` those of a whole one.
  Its units are lower case, as `fmtMillions` and the other scaled formats label them.
* Added `compact` to the built-in named formats, over `fmtCompact`. It takes the number options,
  so a reference cannot set `compactPrecision`.
