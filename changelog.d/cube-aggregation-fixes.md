### 💥 Breaking Changes

* Removed `NullAggregator` and `CubeField.nullAggregator`. Use the `'NULL'` aggregator token, or
  leave `aggregator` unset.
* A Cube field with an unknown `aggregator` token now throws. It previously skipped aggregation
  without warning.

### 🐞 Bug Fixes

* Fixed Cube `View` in-place updates to aggregate with a fresh `AggregationContext`. Custom
  aggregators that cache in `context.appData` read the previous pass's cache and could show stale
  group values.
* Changed the Cube `'NULL'` aggregator token to leave a field unaggregated, the same as no
  aggregator. `'NULL'` fields no longer run an aggregator, update every ancestor row on each change,
  or appear in `Cube.measures` as pivot measures with empty cells.
