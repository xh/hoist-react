### 💥 Breaking Changes

* Removed `@xh/hoist/kit/react-beautiful-dnd` and the `@hello-pangea/dnd` dependency. Use the new
  `SortableList` for reorderable lists, or `@xh/hoist/kit/dnd-kit` for custom drag-and-drop.
* Replaced `DynamicTabSwitcherModel.onDragEnd()` with `moveTab(fromIndex, toIndex)`.

### 🎁 New Features

* Added `SortableList`, a list users reorder by dragging or with the keyboard. Callers render each
  item, and the list supplies handles, the drop placeholder, auto-scrolling and screen reader
  announcements, then reports each completed move once via `bind` or `onReorder`. Items can be
  removed, added from a built-in button or the caller's own picker, and expanded to show a detail
  under their row. See [`cmp/sortablelist/README.md`](cmp/sortablelist/README.md).
* `GroupingChooser` and the mobile column chooser can now be reordered with the keyboard, and
  `GroupingChooser` dimensions can be removed with Delete or Backspace on their handle.
* Added `Icon.gripVertical()`.

### 🐞 Bug Fixes

* Fixed `GroupingChooser` rows drifting away from the pointer while dragged inside its popover.

### ✨ Styles

* Added `--xh-sortable-list-*` variables for the new `SortableList`.
* `GroupingChooser` is built on `SortableList`. Its rows use the list's grip handle, its desktop
  dimension selects show a dropdown chevron and a hover tint, and its "Add level..." select sits in
  the list's Add row, `xh-sortable-list__add`. Removed the `xh-grouping-chooser__row--dragging`,
  `xh-grouping-chooser__row__grabber`, `xh-grouping-chooser__add-control` and
  `xh-grouping-chooser__add-control__icon` classes.

### 📚 Libraries

* @dnd-kit/react, @dnd-kit/dom and @dnd-kit/abstract `added @ 0.5`
* @hello-pangea/dnd `removed`
