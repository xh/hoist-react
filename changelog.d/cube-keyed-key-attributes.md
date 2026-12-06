### 🎁 New Features

* Added `keyAttributes` to `KeyedUniqueAggregator`, to name the dimensions with one value per key,
  such as a fund's style. Only a row grouped by key fields and these dimensions combines its keys
  with `acrossKeys`. Other rows of several keys show null. Added `AVG` to `acrossKeys`.
