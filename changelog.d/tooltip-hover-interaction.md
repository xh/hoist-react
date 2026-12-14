### 🎁 New Features

* Enhanced `Tooltip` to stay open while the pointer moves onto it, so its content can be clicked.
  Set the new `Tooltip.interactionKind` to `'hover-target'` for the old behavior.
* Changed `Tooltip` to open above its target by default, and below when there is no room. Set
  `position` to choose another side.
* Enhanced `hover` popovers, including submenus, to stay open as the pointer crosses the gap to them.

### 🐞 Bug Fixes

* Fixed a `hover` popover reopening when it closed with focus inside.
