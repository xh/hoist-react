### 💥 Breaking Changes

* `Chart` now applies the first `ChartModel.setSeries()` after it builds in place, with
  `setData()` or `series.update()`, as it does later calls. It previously rebuilt the chart. An app
  that relied on that rebuild to reset the chart should call `setHighchartsConfig()` as well. New
  options and series set together now build the chart once, with both.
* The zoom-out gesture on a chart with x-axis zooming now sets the axis extremes with
  `trigger: 'zoom'`, as Highcharts' reset zoom button does. An `afterSetExtremes` handler that
  checks `e.trigger` now sees it as a user zoom.

### 🎁 New Features

* Added `TimeSeriesChartModel` and its `timeSeriesChart` component to `@xh/hoist/cmp/chart`: a
  declarative time series chart over a `Store`, drawn with Highcharts Stock. Its config sets panes,
  axes, `splitBy` and linked series, rebase, range presets, a navigator and annotations. User state
  persists with `persistWith`. See `cmp/chart/README.md`.
* Added `CategoryChartModel` and its `categoryChart` component to `@xh/hoist/cmp/chart`: a
  declarative chart over named categories, drawn as columns, bars, lines, areas, a pie or a
  waterfall. Series can mix types and value axes, stack, and `splitBy` a field. Series visibility
  persists with `persistWith`. A waterfall needs the Highcharts `highcharts-more` module.
* Added support for a `FormatRef`, such as `{name: 'millions', precision: 1}`, as the `format` of
  a series or value axis in `TimeSeriesChartModel` and `CategoryChartModel`. A format function
  also works.
* Added `copyToClipboardAsync()` and `localExportAsync()` to `ChartModel`, `TimeSeriesChartModel`
  and `CategoryChartModel`, so an app can copy a chart or download it as an image, a PDF or CSV
  from its own controls.

### 🐞 Bug Fixes

* Fixed `Chart` building its Highcharts chart twice when its config and series count change
  together.
