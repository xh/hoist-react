### 🐞 Bug Fixes

* Fixed `FilterChooserFieldSpec` rescanning every source record on each Store update, even with the
  control idle. Specs now load suggested values when the user queries, and only if the source
  changed since the last query.
