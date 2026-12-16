### 🎁 New Features

* Changed the tooltip on an icon-only button or `SegmentedControl` option to open after 200ms, not
  500ms, because it is the only label. A button with text keeps the 500ms delay.
* Changed grid tooltips to open after about 200ms, both on the first cell and when moving to
  another. The first one opened at once, and the next ones were slower. To change this, set
  AG Grid's `tooltipShowDelay` and `tooltipSwitchShowDelay` in `agOptions`.
