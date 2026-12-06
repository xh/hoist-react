### 🎁 New Features

* Added `keyAttributes` to `KeyedUniqueAggregator`, to name the dimensions with one value per key,
  such as a fund's style. A row combines its keys with `acrossKeys` only if its grouping and the
  View's filter test nothing but key fields and these dimensions. Other rows of several keys show
  null. Added `AVG` to `acrossKeys`.
