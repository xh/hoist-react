### 🐞 Bug Fixes

* Fixed `CategoryChartModel` and `TimeSeriesChartModel` passing values at or below zero to a
  logarithmic axis. They now skip those values and log a warning, as `XYChartModel` does. A log
  axis draws as linear where it holds a waterfall or a percent stack, or a series rebased in
  `percent` mode.
* Fixed a logarithmic axis with a `min` or `max` at or below zero throwing a Highcharts error in
  the declarative chart models. The model now drops that bound and logs a warning.
