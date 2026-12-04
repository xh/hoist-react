### 🎁 New Features

* Added a default tooltip to grid column and group headers with no `headerTooltip`. It shows the
  full name and any `description`, and shows only the name when the header label hides it. Set
  `headerTooltip: null` to turn it off.

### 🐞 Bug Fixes

* Fixed a truncated grid header with a `description` not showing its full name on hover. Truncated
  headers now use the grid tooltip, not the browser `title` tooltip.

### ⚙️ Technical

* `Column.headerTooltip` no longer defaults from `description` - it holds only the value an app
  sets. Read `Column.description` directly.
* A column with no `tooltip` or `editor` now sets ag-Grid's `tooltip: false`, so
  `agOptions.tooltipField` and `agOptions.tooltipValueGetter` no longer apply on their own. Use
  `Column.tooltip` instead.
