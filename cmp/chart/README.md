# Chart Package

## Overview

The chart package draws charts with [Highcharts][highcharts]. It offers two kinds of model:

| Model | Component | Use it for |
|-------|-----------|------------|
| `ChartModel` | `chart` | Any Highcharts chart. You write the Highcharts options and series. |
| `TimeSeriesChartModel` | `timeSeriesChart` | Values over time from a `Store`, with panes, rebase, range buttons and a navigator. You write a short config. |
| `CategoryChartModel` | `categoryChart` | Values over named categories from a `Store`, as columns, bars, lines, areas, a pie or a waterfall. You write a short config. |
| `XYChartModel` | `xyChart` | Scatter, bubble and line charts of one value against another from a `Store`, over a numeric or date x axis. You write a short config. |

To pick a declarative model, look at how the rows map to points:

| Model | One point per | Use it for |
|-------|---------------|------------|
| Time series | Time and series. Two rows at one time log a warning. | Values over time: prices, balances, metrics. |
| Category | Category and series. The last row for a category wins. | Values by name: P&L by sector, a breakdown. |
| XY (scatter) | Row. Rows never merge. | The relationship between two measures: risk against return, a yield curve. |

`TimeSeriesChartModel`, `CategoryChartModel` and `XYChartModel` are declarative models. An app builds each one
from a config that names fields, series and axes, and the model writes the Highcharts options.
They render through `ChartModel` and `chart`, so they share their sizing, theme, context menu,
export and clipboard support. All three extend `BaseStoreChartModel`, which holds what they share: the
store, series edits, series state and colors, and copy and export.

All components in this package are cross-platform. The context menu shows on desktop only.

Highcharts is not bundled with Hoist. An app installs it in `Bootstrap.ts` with
`installHighcharts()`. See the [kit README](../../kit/README.md). `TimeSeriesChartModel` needs
Highcharts Stock, so install it from `highcharts/highstock`. A time series chart in an app that
loaded base Highcharts only shows an error placeholder and logs an error once.

## Chart and ChartModel

`ChartModel` holds a Highcharts options object and a list of series. Both are observable. The
`chart` component builds a Highcharts chart from them and Hoist's light or dark theme.

```typescript
import {chart, ChartModel} from '@xh/hoist/cmp/chart';
import {panel} from '@xh/hoist/desktop/cmp/panel';

const chartModel = new ChartModel({
    highchartsConfig: {
        chart: {type: 'line'},
        xAxis: {type: 'datetime'},
        yAxis: {title: {text: 'Value'}}
    }
});

chartModel.setSeries([{name: 'Series 1', data: [...]}]);

panel({title: 'Values', children: chart({model: chartModel})});
```

| Member | Description |
|--------|-------------|
| `highchartsConfig` | Highcharts options, except `series`. Replace with `setHighchartsConfig()`, or deep-merge with `updateHighchartsConfig()`. A change rebuilds the chart. |
| `series` | Highcharts series options. Set with `setSeries()`, empty with `clear()`. With the same series count, the chart updates in place. |
| `contextMenu` | Desktop menu. True for the defaults in `ChartModel.defaults.contextMenu`, false for none, or a list of `ChartMenuToken`s and items. |
| `emptyText` | Text or element shown centered over the chart while no series has a point, as `GridModel.emptyText` is over an empty grid. Default null, for none. |
| `highchart` | The live Highcharts chart, for reading only. |

The `chart` component takes layout props and `aspectRatio`, a width-to-height ratio the chart
keeps within its space. It builds the chart only once its container has a size. A chart that
mounts hidden is built when it becomes visible.

Use a raw `ChartModel` for chart types and options that no declarative model covers.

### Copy and export

`ChartModel` and the three declarative models share two methods, for an app's own buttons or menus:

| Method | Effect |
|--------|--------|
| `copyToClipboardAsync()` | Copy the chart to the clipboard as a PNG image, and toast the result. WebKit-based browsers only, such as Chrome, Edge and Safari. |
| `localExportAsync(filename, type)` | Download the chart as `png` (default), `jpeg`, `svg` or `pdf`, or its data as `csv`. A null `filename` takes a name from the chart title. |

Both do nothing until the chart has rendered. Exports are built in the browser, so the app must
register the Highcharts `exporting` and `offline-exporting` modules, and `export-data` for CSV.
The context menu items for these actions call the same methods. A declarative model's CSV holds
series names and categories as written, such as `P&L`, not as the escaped text the chart draws.

```typescript
button({text: 'Export', onClick: () => chartModel.localExportAsync('sector-pnl', 'png')});
```

## Time Series Charts

### A first chart

This example charts a fund's NAV against peer indexes, with daily drawdown in a second pane.
The store holds one row per day for the fund, with `fundNav` and `drawdown`, and one row per day
and index, with `symbol` and `indexLevel`. Each series reads only the rows that carry a number
in its field.

```typescript
import {button} from '@xh/hoist/cmp/button';
import {TimeSeriesChartModel, timeSeriesChart} from '@xh/hoist/cmp/chart';
import {hoistCmp, HoistModel, managed, uses, type LoadSpec, XH} from '@xh/hoist/core';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import {toolbar} from '@xh/hoist/desktop/cmp/toolbar';

class PerformanceModel extends HoistModel {
    @managed chartModel = new TimeSeriesChartModel({
        store: {
            fields: [
                {name: 'date', type: 'localDate'},
                {name: 'fundNav', type: 'number', displayName: 'Fund'},
                {name: 'drawdown', type: 'number', displayName: 'Drawdown'},
                {name: 'symbol', type: 'string'},
                {name: 'indexLevel', type: 'number'}
            ]
        },
        persistWith: {localStorageKey: 'fundPerfChart'},
        timeField: 'date',
        panes: [{id: 'main', size: 3}, {id: 'dd', size: 1, title: 'Drawdown'}],
        axes: [
            {id: 'perf', pane: 'main'},
            {id: 'dd', pane: 'dd', format: {name: 'percent', precision: 1}}
        ],
        series: [
            {id: 'fund', field: 'fundNav', axis: 'perf', lineWidth: 2.5},
            {id: 'peers', field: 'indexLevel', axis: 'perf', splitBy: 'symbol', dashStyle: 'dot'},
            {id: 'dd', field: 'drawdown', axis: 'dd', type: 'area', excludeFromRebase: true}
        ],
        rebase: 'percent',
        range: 'ytd',
        rangePresets: ['mtd', 'ytd', {kind: 'relative', count: 3, unit: 'years'}, 'all'],
        showNavigator: true,
        valueLines: [{axis: 'dd', value: -0.1, label: 'Limit', color: 'negative'}],
        onPointClick: e => this.showTrades(e.time, e.splitValue)
    });

    override async doLoadAsync(loadSpec: LoadSpec) {
        const rows = await XH.fetchJson({url: 'fundPerformance'}, {loadSpec});
        this.chartModel.store.loadData(rows);
    }

    showTrades(time: number, symbol: string) {
        // ...
    }
}

export const performancePanel = hoistCmp.factory({
    model: uses(PerformanceModel),

    render({model}) {
        const {chartModel} = model;
        return panel({
            title: 'Performance',
            tbar: toolbar(
                button({
                    text: 'Rebase',
                    active: chartModel.rebase != null,
                    onClick: () => chartModel.setRebase(chartModel.rebase ? null : 'percent')
                })
            ),
            children: timeSeriesChart({model: chartModel})
        });
    }
});
```

The `peers` series has `splitBy: 'symbol'`, so the chart draws one series for each symbol in
the data, with ids such as `peers|SPX`. The drawdown series sits in its own pane and keeps its
values when the chart rebases.

### Config

`TimeSeriesChartConfig` is one flat config, as for a `GridModel`. These keys set up the model:

| Key | Description |
|-----|-------------|
| `store` | A `Store`, or a `StoreConfig` for a store the model creates and owns. One record is one row. A `StoreConfig` without `idSpec` gets a generated id for each row. |
| `seriesDefaults` | Defaults applied under every series spec. They layer as `GridModel` layers `colDefaults`: the series' own values win over these, which win over `TimeSeriesChartModel.defaults.seriesDefaults`. Nested objects such as `highchartsConfig` merge key by key. |
| `persistWith` | Persistence of the user's state. See [Persistence](#persistence). |
| `contextMenu` | Desktop menu. See [Context menu](#context-menu). |
| `onPointClick` | Called with a `ChartPointEvent` when a user clicks a point. |
| `emptyText`, `hideEmptyTextBeforeLoad` | Text or element shown over the chart while no series has a point, and true (default) to hide it until the store first loads. As on `GridModel`. |
| `appData` | App-specific data. An unknown config key throws. |

These keys describe the chart:

| Key | Description |
|-----|-------------|
| `timeField` | Required. The field that holds each row's time: a `Date`, a `LocalDate` or epoch ms. |
| `series` | Required. Series in draw and legend order. See [Series](#series). |
| `panes`, `axes` | Stacked panes and value axes. See [Panes and axes](#panes-and-axes). |
| `title`, `subtitle` | Chart titles. |
| `legend` | `{enabled, position}`. Shown by default when the chart has more than one series. |
| `tooltip` | `{enabled, mode}`. `mode` is `'shared'` (default) or `'single'`. |
| `timeFormat` | Format of the time that heads the tooltip. See [Time formats](#time-formats). |
| `timeAxisFormat` | Format of the time axis labels. See [Time formats](#time-formats). |
| `collapseGaps` | True (default) to close gaps where no data exists, such as weekends. False for a true time scale. |
| `rebase`, `rebaseFrom` | See [Rebase](#rebase). |
| `range`, `rangePresets` | See [Range](#range). |
| `showNavigator` | True to show the navigator below the chart. Default false. |
| `crosshair` | `{enabled}`. Default true. |
| `timeMarkers` | Vertical lines on the time axis: `{date, label, color}`. |
| `timeBands` | Shaded time ranges: `{from, to, label, color}`. |
| `valueLines` | Horizontal lines: `{axis, value, label, color, dashStyle}`. `axis` defaults to the first axis. |
| `highchartsConfig` | Highcharts options, deep-merged last. An `xAxis` or `yAxis` object applies to every axis. An array merges by index. The time axis is `xAxis[0]`. |

The model checks its config when it is built and when its series change. It logs any problems,
such as an unknown field, a bad pane or axis reference, a duplicate id or an unsafe color, and
draws what it can.

### Series

Each series reads one numeric `field` from the store. A series spec takes:

| Key | Description |
|-----|-------------|
| `id` | Required and unique. Must not contain `\|`. |
| `field` | Required. The value field. |
| `name` | Default the field's `displayName`. |
| `type` | `line` (default), `spline`, `step`, `area`, `areaspline` or `column`. |
| `splitBy` | A field. The series becomes a template for one series per value of the field. |
| `splitLimit` | Most series a split makes. Default 20. Values past it are not drawn. See `splitCounts` below. |
| `splitColors` | Colors of some split values, by value: `{AAPL: 'series2'}`. See [Colors](#colors). |
| `pane`, `axis` | Where the series draws. See [Panes and axes](#panes-and-axes). |
| `color` | A `ChartColor`. See [Colors](#colors). |
| `colorBy` | `'sign'` draws values at or above zero in the positive color, or in `color` if set, and values below zero in the negative color. |
| `lineWidth`, `dashStyle` | Line style. `dashStyle` is `solid`, `dash` or `dot`. |
| `excludeFromRebase` | True to keep raw values while the chart rebases. |
| `format` | Tooltip format. Default the format of the series' axis. |
| `hidden` | True to hide the series until a user shows it. |
| `linkedTo` | Id of another series to follow. See [Linked series](#linked-series). |
| `highchartsConfig` | Highcharts series options, deep-merged last. |

A series reads only the rows with a number in its `field`, so one store can hold rows of
several kinds. A series should have one row per time. The model logs a warning once for a
series with more.

`splitBy` partitions rows and never aggregates them. Aggregate in a `Cube` or on the server
first. Split values appear in order of first appearance in the store, so sort the store to set
the order.

A split makes at most `splitLimit` series, from the first values in store order. The chart does
not draw the later values, and the model logs a warning once. Read the model's observable
`splitCounts` to tell users. It holds `{valueCount, seriesCount}` for each series with `splitBy`,
by its id:

```ts
const {valueCount, seriesCount} = chartModel.splitCounts.peers;
if (valueCount > seriesCount) note = `Showing the first ${seriesCount} of ${valueCount} symbols`;
```

To choose which values a chart draws, sort or filter the store.

Each split series gets the id `<seriesId>|<value>`. Apps persist these ids and get them in
`onPointClick`, so the value is written the same way everywhere, never by locale:

- null, undefined and `''` are one blank value: the id is `<seriesId>|` and the name `[blank]`.
- A `LocalDate` is its ISO date, such as `2026-03-31`.
- A `Date` is its ISO date-time, from `toISOString()`.
- Any other value is `String(value)`, so `1.5` and `true` give `1.5` and `true`.

The value, written this way, is also the series' name.

### Linked series

`linkedTo` names another series that this one follows. A linked series shows and hides with its
target, and has no legend item of its own. When both series split by the same field, each split
value follows its own, so a symbol's volume bars hide with its price line:

```typescript
series: [
    {id: 'price', field: 'close', splitBy: 'symbol'},
    {id: 'volume', field: 'volume', splitBy: 'symbol', type: 'column', linkedTo: 'price'}
]
```

A target must not be linked itself, and it must split by the same field as the linked series, or
not split at all. Call `showSeries()` and `hideSeries()` with the target's id. Called with a linked series' id,
they log a warning and change nothing. The model logs a bad link, and the series then draws on
its own.

### Panes and axes

Panes stack vertically and share one time axis. Each pane has an `id`, a relative `size` and an
optional `title`. A chart without panes gets one pane, `main`.

Axes have an `id`, a `pane`, a `side`, a `title`, a `format`, `min`, `max` and a `type`
(`linear` or `logarithmic`). An axis without a `side` sits on the right, where a time series
chart reads best. A category chart puts it on the left instead. An axis without a `pane` goes in
the first pane. A pane without an axis gets one with the pane's id, on the right.

A series draws on its `axis`. Without one, it draws on the first axis of its `pane`, or else on
the first axis of the first pane. A series on a `logarithmic` axis skips values at or below zero,
and the model logs a warning. A log axis also ignores a `min` or `max` at or below zero, and
validation reports it.

### Formats

A `format` is a format reference or a function.

A format reference (`FormatRef`) names a Hoist format, with its options. Chart values are
numbers, so use a number format: the model logs a date format as a config problem. Times and
date categories take a date format instead - see [Time formats](#time-formats) and
[Categories and rows](#categories-and-rows). See
[Named Formats](../../format/README.md#named-formats) for the names and options:

```typescript
format: 'percent'
format: {name: 'millions', precision: 1, label: true}
format: {name: 'percent', precision: 1, withPlusSign: true}
```

A chart draws a reference as `Formats.format(v, ref, {output: 'html'})` does. The `thousands`,
`millions` and `billions` formats show their unit label only with `label: true`, in a span with
the `labelCls` class, `xh-units-label` by default. The `'html'` output escapes the text options of
a reference, such as `prefix` and `label`.

A `ChartFormatFn` takes a value and a `ChartFormatContext`, and returns a string. Use one for a
format that no reference can express. A Hoist number formatter called with `asHtml: true` returns
its output as an HTML string. The formatters are typed to return a `ReactNode`, so wrap the call
in `String()` or a template string:

```typescript
import {fmtNumber} from '@xh/hoist/format';

format: v => `${fmtNumber(v * 10000, {precision: 0, asHtml: true})} bps`
```

The context says where the value shows: `target` is `'axis'` or `'tooltip'`, with the `axisId`
and, in a tooltip, the `seriesId` and the `record` behind the point. Use the record to show other
fields of the row next to the value. The record is null where a point has no row, such as a
category that a split series has no row for. A rebased value in a time series tooltip does not
go through the format.

An axis without a format takes the format of its first series, and a series without one takes the
format of its axis. With neither, values show as `fmtNumber()` shows them.

### Time formats

`timeFormat` and `timeAxisFormat` each take a date format reference or a function:

```typescript
timeFormat: 'dateTime'
timeFormat: {name: 'date', fmt: 'D MMM YYYY'}
timeAxisFormat: {name: 'date', fmt: 'MMM YY'}
```

`timeFormat` formats the time that heads the tooltip. By default the header is a long date, such
as `Fri 2 Jan 2026`, with the time of day when any point has one. A `timeFormat` applies as given,
so pick `'dateTime'` or another format with a time for intraday data.

`timeAxisFormat` formats the labels of the time axis. By default Highcharts changes the label
format with the zoom level, from years down to times of day. A `timeAxisFormat` applies one format
at every zoom level, so set it only where one format suits the whole range a user can zoom to.

The model logs a number format as a config problem. A function takes the time in epoch ms, and a
context whose `target` is `'tooltip'` or `'axis'`.

The string is plain text or simple HTML. The chart draws it as HTML, as given, so the function
must escape any text it takes from data or from users.

### Colors

A `ChartColor` is one of:

- `auto` (default) - the next free palette color.
- `series1` to `series10` - a fixed palette color. The model logs another `seriesN` name as a
  problem.
- `positive`, `negative`, `neutral` - Hoist's value colors.
- A color name registered with `Colors`, such as `teal` or an app's own color - the base color of
  its family. A registered name hides the CSS color keyword of the same name, so `red` is Hoist's
  red. See [Color Families](../../docs/theming.md#color-families).
- Any other CSS color, used as given.

Named colors resolve from the theme's CSS variables, so a chart follows the light and dark
themes. Each series without an explicit color takes a palette slot in order of first appearance,
and keeps it for the life of the model. A new series takes a color that no other series on the
chart draws, while one is free. A split value keeps its color as data reloads and other
values come and go. The model keeps the colors of up to 100 values that have left the data, and
drops the oldest beyond that. A split value has one color in every series split by the same field, so a
symbol's price line and its volume bars match.

`splitColors` sets the color of some split values, by value:

```typescript
{id: 'price', field: 'price', splitBy: 'symbol', splitColors: {AAPL: '#1c7ed6', MSFT: 'series2'}}
```

A listed value takes its color, ahead of the series' `color`, and takes no palette slot. Other
values take `color`, or a palette color if the series sets none. An `auto` entry gives a value a
palette color even when the series sets `color`.

Key each value by its text: a `LocalDate` by its ISO date, a `Date` by its ISO date-time, and a
blank value by `''`. The legend shows a blank value as `[blank]`, but that is not its key.

Each series reads only its own `splitColors`. For two series split by one field, such as a
symbol's price line and its volume bars, set the map once in `seriesDefaults` to keep their colors
in step. A series' own map merges over the default, key by key. A series without `splitBy` ignores
the default. A series with `colorBy: 'sign'` takes its colors from the sign, so the model reports
`splitColors` on it.

Series and pie slices take their colors from these keys and the theme palette. A Highcharts
`colors` option in `highchartsConfig` does not apply to them.

### Rebase

`rebase` shows every series that allows it against a base point:

- `'percent'` - the change from the base, in percent.
- `'index100'` - each value as an index where the base is 100.

`rebaseFrom` sets the base. `'visibleStart'` (default) rebases on the first visible point, so
the base moves as the user zooms. This uses the native `compare` of Highcharts Stock. A date
(`YYYY-MM-DD`) fixes the base at the first point on or after that date. The model computes that
rebase itself.

While a rebase is on, the axes and tooltips of rebased series show the rebase format, a signed
percent or an index. Declared formats apply again when rebase is off. Put a series excluded
from rebase on its own axis, so its axis keeps the declared format. A value line on a rebased
axis is in rebased units: `0` is unchanged in `percent` mode, and `100` in `index100` mode.

A `percent` rebase shows a fall as a value below zero, which a log scale cannot draw. While one is
on, a `logarithmic` axis that holds a rebased series draws as linear. An `index100` rebase keeps
the log scale.

### Range

`range` is the visible window. It takes one of:

- A preset token from `dateRangePresets`, such as `'mtd'`, `'ytd'` or `'all'`.
- A `DateRangeSelection`, such as `{kind: 'relative', count: 3, unit: 'years'}`.
- A `TimeSeriesWindow`, `{kind: 'window', start, end}` with ISO date-times, for a window inside a day.

Presets and relative selections resolve against the last date in the data, not today. So
`'ytd'` on data that ends last December means last year. A null range shows all data.

`rangePresets` adds a row of Hoist buttons above the chart. The button that matches `range` shows
as selected. A null range selects an `'all'` preset. A zoom, a pan, a navigator drag or a range
button sets `range`. Highcharts' own range selector is not used. A zoom on daily data becomes a
`custom` selection of whole days. A zoom on intraday data becomes a `TimeSeriesWindow`.

### Config and state

The model keeps its config apart from the user's state:

| State | Set by | Methods |
|-------|--------|---------|
| `seriesState` | Legend clicks | `showSeries()`, `hideSeries()`, `setSeriesState()` |
| `range` | Zoom, navigator, range buttons | `setRange()`, `resetZoom()` |
| `rebase` | Code or the app UI | `setRebase()` |
| `showNavigator` | Code or the app UI | `setShowNavigator()` |

State follows the `GridModel` pattern: each value is an observable property, written through an
explicit setter that validates it. A setter logs an invalid value and leaves the state as it
was. An input with `bind: 'rebase'` or `bind: 'showNavigator'` writes through these setters.

`rebase`, `range` and `showNavigator` are also config keys. The config value is the default, and
the model observable holds the live value. `restoreDefaults()` clears all state back to the
config. `resetZoom()` returns `range` to the configured range.

The config properties, such as `series` and `panes`, are read-only. Change the series with these
methods. Other config keys are fixed after construction. To change one, build a new model.

| Method | Effect |
|--------|--------|
| `addSeries(spec, index)` | Add a series, at `index` or at the end. |
| `updateSeries(id, changes)` | Merge changes into one series. Objects merge key by key, arrays replace whole, null deletes a key. |
| `removeSeries(id)` | Remove a series. |
| `setSeries(specs)` | Replace the series list, e.g. to reorder it. |

A series change clears state only where the value under it changed. A series whose `hidden`
changed, or that was removed, loses its state. A reorder of the series keeps the user's state.

State changes apply in place on the live chart, without a rebuild. Series changes may rebuild
it. A theme switch, an `aspectRatio` change or a remount also rebuilds it. Any rebuilt chart
draws the current state, range included, on its first paint.

Series state holds `{id, hidden}` entries. An entry for a split series is kept while the value
is missing from the data, so a hidden symbol stays hidden after a reload. The model drops the
oldest such entries beyond twice the template's `splitLimit`.

Derived, read-only members:

- `resolvedSeries` - every series, fixed and split, with defaults, state, layout and color, as
  `ResolvedTimeSeries` objects. An app can read them to build its own legend or controls.
- `visibleSeries` - the series that are not hidden.
- `splitCounts` - the values of each split and the series made from them. See [Series](#series).
- `visibleRange` - the window on screen as `{min, max}` in epoch ms.
- `highchart` - the live Highcharts chart, for reading only.

### Persistence

`persistWith` takes the usual `PersistOptions`, plus:

| Option | Default | Persists |
|--------|---------|----------|
| `path` | `'chart'` | The root path for the keys below. |
| `persistSeries` | true | `seriesState`, at `<path>.series`. |
| `persistRange` | true | `range`, at `<path>.range`, when it is relative. See below. |
| `persistRebase` | true | `rebase`, at `<path>.rebase`. |

Only a relative range persists: null for all data, a preset token, or a `relative` selection.
These resolve against the data on each load, so a returning user sees recent data. An absolute
range, such as a `custom` selection or a `TimeSeriesWindow` from a zoom or a pan, holds for the
session only, and the saved range stays the last relative one. A saved absolute range is
ignored on load.

Each option also takes `PersistOptions` for its own key. Only state persists. The config comes
from code on every load, so a release that changes the chart reaches every user. State equal to
the config clears its saved entry.

### Context menu

The default menu holds the `ChartModel` defaults plus `resetZoom` and `restoreDefaults`. Change
it for the app with `TimeSeriesChartModel.defaults.contextMenu`. A `contextMenu` function and
each custom item get a `TimeSeriesChartMenuContext`, whose `model` is the `TimeSeriesChartModel`.
The standard tokens act on the rendered chart.

### Text and escaping

Chart text can come from a store, a server or user input. Highcharts draws text as HTML, so the
model escapes every text value it places in the chart:

- `title`, `subtitle`, `categoryTitle`, and the titles of panes and axes.
- Series names, whether from `name`, a field's `displayName` or a split value.
- Category values, and the labels of value lines, time markers and time bands.
- The text options of a format reference, such as `prefix` and `label`.

A literal color must be a plain CSS color, or the model logs it and the series takes a palette
color.

Two parts of a config are trusted, and the model passes them to Highcharts as given:

- A format function. Its output is drawn as HTML, so it must escape any text it adds.
- `highchartsConfig`, at the top level or on a series. It can set any Highcharts option,
  including HTML formatters, URLs and the options that load export scripts. Do not build it from
  a source the app does not trust.

## Category Charts

`CategoryChartModel` draws values over named categories: sectors, regions, desks or months. It
draws columns, bars, lines, splines, areas, a pie or a waterfall, and it mixes types in one
chart. It follows `TimeSeriesChartModel` key for key where the meaning is the same, so most of
the time series section applies here too.

### A first category chart

This example charts P&L by sector as columns, one series per fund, with the return as a line on
a second axis. The store holds one row per sector and fund.

```typescript
import {CategoryChartModel, categoryChart} from '@xh/hoist/cmp/chart';
import {hoistCmp, HoistModel, managed, uses, type LoadSpec, XH} from '@xh/hoist/core';
import {panel} from '@xh/hoist/desktop/cmp/panel';

class SectorPnlModel extends HoistModel {
    @managed chartModel = new CategoryChartModel({
        store: {
            fields: [
                {name: 'sector', type: 'string', displayName: 'Sector'},
                {name: 'fund', type: 'string'},
                {name: 'pnl', type: 'number', displayName: 'P&L'},
                {name: 'sectorReturn', type: 'number', displayName: 'Return'}
            ]
        },
        persistWith: {localStorageKey: 'sectorPnlChart'},
        categoryField: 'sector',
        type: 'column',
        axes: [
            {id: 'pnl', title: 'P&L', format: {name: 'millions', precision: 1, label: true}},
            {id: 'ret', side: 'right', format: {name: 'percent', precision: 1}}
        ],
        series: [
            {id: 'pnl', field: 'pnl', axis: 'pnl', splitBy: 'fund'},
            {id: 'ret', field: 'sectorReturn', axis: 'ret', type: 'line', color: 'neutral'}
        ],
        stacking: 'normal',
        valueLines: [{axis: 'pnl', value: 5_000_000, label: 'Target', color: 'positive'}],
        onPointClick: e => this.showPositions(e.category, e.splitValue)
    });

    override async doLoadAsync(loadSpec: LoadSpec) {
        const rows = await XH.fetchJson({url: 'sectorPnl'}, {loadSpec});
        this.chartModel.store.loadData(rows);
    }

    showPositions(sector: string, fund: string) {
        // ...
    }
}

export const sectorPnlPanel = hoistCmp.factory({
    model: uses(SectorPnlModel),

    render({model}) {
        return panel({title: 'P&L by Sector', children: categoryChart({model: model.chartModel})});
    }
});
```

The `pnl` series splits by fund, so each fund gets its own column series, stacked by sector. The
`ret` series sets its own type, so it draws as an unstacked line on the right axis. Each fund's
row repeats the sector's return, and the line shows that value once per sector.

### Config

`CategoryChartConfig` takes the same keys as `TimeSeriesChartConfig` to set up the model:
`store`, `seriesDefaults`, `persistWith`, `contextMenu`, `onPointClick`, `emptyText`,
`hideEmptyTextBeforeLoad` and `appData`. These keys
describe the chart:

| Key | Description |
|-----|-------------|
| `categoryField` | Required. The field that names each row's category. |
| `series` | Required. Series in draw and legend order. |
| `categoryTitle` | Title of the category axis. Default the field's `displayName`. |
| `categoryFormat` | Date format reference for `Date` and `LocalDate` categories. See [Categories and rows](#categories-and-rows). |
| `categoryColors` | Colors of some categories, by category label as shown: `{Cash: 'neutral'}`, or `{'Jan 2026': 'series1'}` with a `categoryFormat`. For a pie, or a chart with one column series. See [Chart types](#chart-types). |
| `type` | Default type of every series: `column` (default), `bar`, `line`, `spline`, `area`, `areaspline`, `pie` or `waterfall`. |
| `axes` | Value axes: `{id, side, title, format, min, max, type}`. Default one axis, `main`. An axis without a `side` sits on the left. |
| `stacking` | `'normal'` or `'percent'`. Stacks the series of the chart's `type`. |
| `title`, `subtitle`, `legend`, `tooltip` | As for a time series chart. |
| `valueLines` | Horizontal lines: `{axis, value, label, color, dashStyle}`. `axis` defaults to the first axis. |
| `highchartsConfig` | Highcharts options, deep-merged last. An `xAxis` or `yAxis` object applies to every axis. An array merges by index. |

A series spec takes `id`, `field`, `name`, `type`, `splitBy`, `splitLimit`, `splitColors`,
`axis`, `color`, `colorBy`, `lineWidth`, `dashStyle`, `format`, `hidden`, `linkedTo` and
`highchartsConfig`, as a time series spec does. A waterfall series also takes `sumField` and
`intermediateSumField`.

### Categories and rows

Categories show in store order, by first appearance. Sort the store, or filter it, to set the
order and the top N. The model skips rows with no category: null, undefined or `''`.

A category shows as a string. A `Date` shows as `fmtDate()` shows it, and a `LocalDate` as its
ISO date. Set `categoryFormat` to a date format reference to format both, on the axis, in tooltips
and in pie slice names:

```typescript
categoryFormat: {name: 'date', fmt: 'D MMM'}
```

The label is also the category. Rows whose dates format to the same label share one category, so
`{name: 'date', fmt: 'MMM YYYY'}` puts every date of a month in one category. The model does not
aggregate those rows - see below. Use a format that gives each date its own label, or load one
row per label.

A store load updates the live chart in place, without a rebuild, even when it re-sorts, adds or
removes categories. A load that changes the set or order of split values rebuilds the chart.

Each series takes one value per category. A series skips rows whose value for its `field` is
null, undefined or NaN, so one store can hold rows for several series. Where two rows of one
series share a category, the last row wins. If their values differ, the model logs a warning. A
series with no value for a category shows a gap there.

`splitBy` partitions rows into series and never aggregates them, as in a time series chart.

### Chart types

`type` on the chart sets the default type of each series. A series can set its own type, except
`bar` and `pie`, to draw a combo chart.

- `bar` draws the chart on its side, with categories down the left. Series that set `line` or
  another type turn with it.
- `pie` draws one series, with one slice per category. It takes no `splitBy`, and it ignores
  `axes` and `stacking`. Its legend is off by default, and each slice shows its category. Each
  slice takes a palette color, which it keeps as data reloads, as a split value does.
- `waterfall` draws each value as a rise or a fall from the running total.

`categoryColors` sets the color of some categories, by category label. It applies to two kinds of
chart:

- A pie. A slice not listed takes a palette color, as above.
- A chart with one series that draws columns or bars, with no `splitBy` and no `colorBy`. A
  column not listed takes the series' color, so one entry highlights one column. An `auto` entry
  also leaves a column in the series' color.

With more than one series, or a split, color tells the series apart, so `categoryColors` does
not apply. A waterfall, a line and a sign-colored series have colors of their own.

`stacking` applies to the series of the chart's `type`. A series that sets another type, such
as a line over stacked columns, does not stack. With `'percent'`, the axis of the stacked series
shows percent labels, and tooltips add each value's share.

`colorBy: 'sign'` draws values at or above zero in the positive color, or in `color` if set, and
values below zero in the negative color. On a waterfall, rises take the
positive color, falls the negative color and sums the neutral color.

An axis with `type: 'logarithmic'` draws a log scale. A series on it skips values at or below
zero, and the model logs a warning. It ignores a `min` or `max` at or below zero. A log scale
cannot draw a waterfall or a percent stack, so an axis that holds one draws as linear. A
`'normal'` stack draws on a log scale.

### Waterfalls

A waterfall marks its sum rows with boolean fields. `sumField` marks a total of every value
before it. `intermediateSumField` marks a subtotal of the values since the last subtotal.
Highcharts computes each sum, so the model ignores the value on a sum row. A sum row needs no
value.

A waterfall series can split, to draw one bridge per fund side by side. A sum row with no split
value applies to every split series, so one `Total` row totals each fund's bridge. A sum row with
a split value applies to that value's series only.

```typescript
const model = new CategoryChartModel({
    store: {fields: ['step', {name: 'amount', type: 'number'}, 'isSubtotal', 'isTotal']},
    categoryField: 'step',
    type: 'waterfall',
    series: [
        {
            id: 'bridge',
            field: 'amount',
            colorBy: 'sign',
            format: {name: 'millions', precision: 1, label: true},
            intermediateSumField: 'isSubtotal',
            sumField: 'isTotal'
        }
    ]
});

model.store.loadData([
    {step: 'Revenue', amount: 12_000_000},
    {step: 'Costs', amount: -7_500_000},
    {step: 'Gross', isSubtotal: true},
    {step: 'Tax', amount: -1_200_000},
    {step: 'Net', isTotal: true}
]);
```

The waterfall series type needs the Highcharts `highcharts-more` module. Import and register it
in `Bootstrap.ts`. Without it, a waterfall chart shows an error placeholder and logs an error
once.

### State and persistence

`resolvedSeries` and `visibleSeries` hold `ResolvedCategorySeries` objects. The state of a
category chart is `seriesState` alone. Legend clicks write it, and
`showSeries()`, `hideSeries()`, `setSeriesState()` and `restoreDefaults()` set it. It applies in
place on the live chart. The series methods are those of a time series chart: `addSeries()`,
`updateSeries()`, `removeSeries()` and `setSeries()`. A series change keeps series state by the
same rules. Other config keys are fixed after construction.

`persistWith` takes `path` (default `'chart'`) and `persistSeries` (default true), which saves
`seriesState` at `<path>.series`.

The model checks its config as a time series chart does. It also logs a pie with more or less
than one series, a pie series with `splitBy` or `type`, `categoryColors` on a chart it does not
apply to, a log axis that holds a waterfall or a percent stack, a series type of `bar` or `pie`,
and a sum field on a series that is not a waterfall, or that names the series' `field` or
`splitBy`.

`onPointClick` gets a `ChartPointEvent` with the point's `category`, its `record`, its
`seriesId` and `splitValue`, and its `value`. The value is the raw value of the record, not a
percent share or a computed waterfall sum. The default context menu holds the `ChartModel`
defaults plus `restoreDefaults`. Change it for the app with `CategoryChartModel.defaults.contextMenu`.
A `contextMenu` function and each custom item get a `CategoryChartMenuContext`, whose `model` is
the `CategoryChartModel`.

## XY Charts

`XYChartModel` draws scatter, bubble and line charts of one value against another. Each store
row is one point, and rows never merge, so a chart can hold any number of points at any x. The x
axis holds numbers or dates.

### A first XY chart

```typescript
import {xyChart, XYChartModel} from '@xh/hoist/cmp/chart';
import {panel} from '@xh/hoist/desktop/cmp/panel';

const model = new XYChartModel({
    store: {
        fields: [
            'fund',
            'sector',
            {name: 'vol', type: 'number', displayName: 'Volatility'},
            {name: 'ret', type: 'number', displayName: 'Return'},
            {name: 'aum', type: 'number', displayName: 'AUM'}
        ]
    },
    xField: 'vol',
    xAxis: {format: {name: 'percent', precision: 0}},
    labelField: 'fund',
    axes: [{id: 'ret', format: {name: 'percent', precision: 1}}],
    series: [{id: 'funds', field: 'ret', splitBy: 'sector'}],
    valueLines: [{value: 0, label: 'Zero'}],
    xLines: [{value: 0.25, label: 'Risk limit'}]
});

model.store.loadData(rows);
panel({children: xyChart({model, flex: 1})});
```

This draws one scatter series per sector. Each point is a fund, named by `fund` in its tooltip.

### Config

`XYChartConfig` takes the same keys as the other models to set up the model: `store`,
`seriesDefaults`, `persistWith`, `contextMenu`, `onPointClick`, `emptyText`,
`hideEmptyTextBeforeLoad` and `appData`. These keys
describe the chart:

| Key | Description |
|-----|-------------|
| `xField` | Required. The field that holds each point's x: a number, a `Date`, a `LocalDate` or epoch ms. |
| `series` | Required. Series in draw and legend order. |
| `xAxis` | The x axis: `{type, title, format, min, max}`. See [The x axis](#the-x-axis). |
| `labelField` | The field that names each point, in its tooltip and in point labels. |
| `axes` | Value axes: `{id, side, title, format, min, max, type}`. Default one axis, `main`, on the left. |
| `title`, `subtitle`, `legend` | As for a time series chart. |
| `tooltip` | `{enabled}`. A tooltip shows one point, so `mode` must be `'single'`, the default. |
| `valueLines` | Horizontal lines: `{axis, value, label, color, dashStyle}`. |
| `xLines` | Vertical lines: `{value, label, color, dashStyle}`. `value` is a number, or an ISO date on a date axis. |
| `highchartsConfig` | Highcharts options, deep-merged last. |

A series spec takes `id`, `field`, `name`, `type`, `splitBy`, `splitLimit`, `splitColors`,
`axis`, `color`, `format`, `hidden`, `linkedTo` and `highchartsConfig`, as in the other models,
and these:

| Key | Description |
|-----|-------------|
| `type` | `scatter` (default), `bubble`, `line` or `spline`. |
| `sizeField` | Bubble only, and required for a bubble. The field that sizes each point. |
| `sizeFormat` | Bubble only. Format of the size in tooltips. |
| `marker` | `{symbol, radius}`. Every series draws circles by default. A bubble ignores `radius`. |
| `lineWidth`, `dashStyle` | Line and spline only. |
| `showLabels` | True to draw each point's label beside it. Needs the chart's `labelField`. Highcharts hides labels that overlap. |

An axis without a title takes the `displayName` of its field. A value axis takes it only when all
its series read the same field.

### Points

A series skips rows with no number for x or y, and a bubble skips rows with no size. On a log
axis, a series skips values at or below zero, and the model logs a warning. A log axis, x or y,
also ignores a `min` or `max` at or below zero.

Scatter and bubble series keep their points in store order. Line and spline series draw their
points in order of x. In each case, `onPointClick` and the tooltip find the record behind the
point.

Highcharts sizes bubbles from the smallest size in the data to the largest, so a negative size
draws as one of the smallest bubbles. Size by a field that holds a magnitude, such as gross
exposure. Scatter markers draw at partial opacity, so points that overlap stay visible.

Points go to Highcharts as plain arrays, so a series is not held to the point limit Highcharts
sets on point objects.

A store load replaces the points of the live chart. The model finds a point's record by its
position, and Highcharts would keep a point it matched to new data at its old position. Points do
not animate from old values to new ones.

### The x axis

`xAxis.type` is `'linear'`, `'logarithmic'` or `'datetime'`. Without it, an `xField` of type
`date` or `localDate` gets a `'datetime'` axis, and any other field a `'linear'` one. An `xField`
that holds epoch ms is a number field, so set `type: 'datetime'` for it.

The x `format` takes a date format reference on a `'datetime'` axis and a number format
otherwise. Without a format, Highcharts formats the axis labels. On a date axis they change with
the zoom level. The tooltip shows a date as a time series chart does: a long date, with the time
of day when any point has one.

On a date axis, `xAxis.min`, `xAxis.max` and `xLines[].value` take ISO dates or date-times.

### Tooltips

A tooltip shows one point. Its header is the point's label, from `labelField`, followed by its
series name. A point with no label shows its series name alone. Then one row each shows x, y and,
for a bubble, size. Each row is named by its field's `displayName` and formatted by its own
format. A format function gets a `dimension` of `'x'`, `'y'` or `'size'` in its context.

### Zoom, state and persistence

A user drags to zoom on both axes. The reset zoom button of Highcharts, `resetZoom()` and the
`resetZoom` menu item zoom out. Unlike a time series chart, a drag from right to left does not zoom
out: it zooms in, as a drag in the other direction does. A zoom is not state: it is not persisted,
and it lasts until the chart is rebuilt.

The state of an XY chart is `seriesState` alone, as for a category chart. `persistWith` takes
`path` (default `'chart'`) and `persistSeries` (default true).

The bubble series type needs the Highcharts `highcharts-more` module. Without it, a bubble chart
shows an error placeholder and logs an error once.

`onPointClick` gets a `ChartPointEvent` with the point's `x`, its y as `value`, its `size` for a
bubble, its `record`, and its `seriesId` and `splitValue`.

[highcharts]: https://www.highcharts.com/
