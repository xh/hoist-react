### 🎁 New Features

* Enhanced `Tooltip` to stay open while the pointer moves onto it, so users can select or click its
  content. It closes as soon as the pointer heads anywhere else. Set the new
  `Tooltip.interactionKind` to `'hover-target'` to close it as the pointer leaves its target.
* Enhanced `hover` popovers, including menu submenus, to stay open while the pointer heads toward
  them across the gap from their target.

### 🐞 Bug Fixes

* Fixed a `hover` popover reopening, and staying open, when it closed with focus inside it and
  returned focus to its target.
