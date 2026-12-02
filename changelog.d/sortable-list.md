### 💥 Breaking Changes

* Removed `@xh/hoist/kit/react-beautiful-dnd` and the `@hello-pangea/dnd` dependency. Use the new
  `SortableList` for reorderable lists, or `@xh/hoist/kit/dnd-kit` for custom drag-and-drop.
* Replaced `DynamicTabSwitcherModel.onDragEnd()` with `moveTab(fromIndex, toIndex)`.

### 🎁 New Features

* Added `SortableList`, a list users reorder by dragging or with the keyboard. Callers render each
  item. The list supplies handles, the drop placeholder, auto-scrolling and screen reader
  announcements, and reports each completed move once through `bind` or `onReorder`. Users can
  also remove items, add them with a built-in button or the caller's own picker, and expand an
  item to show a detail under its row. See
  [`cmp/sortablelist/README.md`](cmp/sortablelist/README.md).
* Users can now reorder `GroupingChooser` and the mobile column chooser with the keyboard, and
  remove a `GroupingChooser` dimension with Delete or Backspace on its handle.
* Added `Icon.gripVertical()`.

### 🐞 Bug Fixes

* Fixed `GroupingChooser` rows drifting away from the pointer during a drag inside its popover.

### ✨ Styles

* Added `--xh-sortable-list-*` variables for the new `SortableList`.
* Rebuilt `GroupingChooser` on `SortableList`. Its rows use the list's grip handle, and its
  "Add level..." select sits in the list's Add row, `xh-sortable-list__add`. Desktop dimension
  selects show a dropdown chevron and a hover tint. Removed the
  `xh-grouping-chooser__row--dragging`, `xh-grouping-chooser__row__grabber`,
  `xh-grouping-chooser__row__remove-btn`, `xh-grouping-chooser__add-control` and
  `xh-grouping-chooser__add-control__icon` classes.

### 📚 Libraries

* @dnd-kit/react, @dnd-kit/dom and @dnd-kit/abstract `added @ 0.5`
* @hello-pangea/dnd `removed`
