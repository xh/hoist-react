### 💥 Breaking Changes

* Removed `Menu.defaults` and its `submenuHoverCloseDelay`. That delay was a workaround to keep a
  submenu open on a diagonal move toward it. Submenus now stay open while the pointer heads toward
  them, and close at once when it turns away. Delete any line that sets it.

### 🎁 New Features

* Enhanced `Tooltip` to stay open while the pointer moves onto it, so its content can be clicked.
  Set the new `Tooltip.interactionKind` to `'hover-target'` for the old behavior, which also lets
  the pointer pass through the tooltip. Anchored tooltips default to it, so one that opens under the
  pointer, such as over a chart point, does not close and reopen.
* Changed `Tooltip` to open above its target by default, and below when there is no room. Set
  `position` to choose another side.
* Enhanced `hover` popovers, including submenus, to stay open as the pointer crosses the gap to
  them.

### 🐞 Bug Fixes

* Fixed a `hover` popover reopening when it closed with focus inside.
