### 💥 Breaking Changes

* Replaced `SortableList.dividers` with `outlined`, as on `Button` and `ButtonGroup`. Flush items
  share one rounded border, with a line between each. If the list has a `gap` or wraps, each item
  takes its own rounded border.

### 🐞 Bug Fixes

* A `compact` `SortableList` now makes the buttons and inputs in its items compact.

### ✨ Styles

* Removed `--xh-sortable-list-gap`. Set the list's `gap` layout prop instead.
* A lifted `SortableList` item now tilts about the point the user grabbed, not its center.
