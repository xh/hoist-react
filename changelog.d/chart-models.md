### 🎁 New Features

* Added `TimeSeriesChartModel` and its `timeSeriesChart` component to `@xh/hoist/cmp/chart`: a
  declarative time series chart over a `Store`, drawn with Highcharts Stock. Its definition is plain
  JSON, with panes, axes, `splitBy` series, rebase, range presets, a navigator and annotations. User
  state persists with `persistWith`, and `validateTimeSeriesChartSpec()` checks a spec without a
  model. See `cmp/chart/README.md`.

### 🐞 Bug Fixes

* Fixed `Chart` building its Highcharts chart twice when its config and series count change
  together.
