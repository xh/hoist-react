### 🐞 Bug Fixes

* Fixed `NumberInput` with `selectOnFocus` trapping focus in an endless loop with a neighboring
  `selectOnFocus` input when focus moved between them quickly. Its deferred select now runs only if
  the input still has focus.
