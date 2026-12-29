### 💥 Breaking Changes

* Renamed `ButtonTooltipConfig` to `TooltipConfig`, and moved it from `@xh/hoist/cmp/button` to
  `@xh/hoist/cmp/tooltip`. Update any imports of this type.

### 🎁 New Features

* Added `tooltip` to `Chip` and `Badge`, which shows a Hoist tooltip as `Button.tooltip` does.
  Desktop only.

### ⚙️ Technical

* Increased the default open delay of `Tooltip` and sparkline tooltips from 100ms to 200ms, to match
  grid tooltips. Set `hoverOpenDelay` on a `Tooltip` to change it.
