### 💥 Breaking Changes

* `Chart` now applies the first `ChartModel.setSeries()` after it builds in place, as it does later
  calls, rather than rebuilding the chart. To reset the chart with its series, also call
  `setHighchartsConfig()`.
* The zoom-out gesture on a chart with x-axis zooming now sets the axis extremes with
  `trigger: 'zoom'`, as Highcharts' reset zoom button does. An `afterSetExtremes` handler that
  checks `e.trigger` now sees it as a user zoom.

### 🎁 New Features

* Added `TimeSeriesChartModel` and `timeSeriesChart`, a declarative time series chart over a
  `Store`, with panes, linked series, rebase, range presets and a navigator. It needs Highcharts
  Stock, installed from `highcharts/highstock`. See `cmp/chart/README.md`.
* Added `CategoryChartModel` and `categoryChart`, a declarative chart over named categories, drawn
  as columns, bars, lines, areas, a pie or a waterfall. A waterfall needs the Highcharts
  `highcharts-more` module.
* Added `XYChartModel` and `xyChart`, a declarative scatter, bubble or line chart of one value
  against another, over a numeric or date x axis. Each store row is one point. A bubble needs the
  Highcharts `highcharts-more` module.
* The new chart models extend `BaseStoreChartModel`. They take a `FormatRef` for series and axis
  formats, and persist user state with `persistWith`.
* Added `copyToClipboardAsync()` and `localExportAsync()` to `ChartModel` and the new models, so an
  app can copy or export a chart from its own controls.

### 🐞 Bug Fixes

* Fixed `Chart` building its Highcharts chart twice when its config and series count change
  together.
