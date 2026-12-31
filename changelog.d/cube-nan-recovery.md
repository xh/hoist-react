### 🐞 Bug Fixes

* `number` fields now read `NaN` and `Infinity` as null, as `int` fields and JSON do. This fixes
  Cube totals that stayed `NaN` after the value beneath them was corrected.
