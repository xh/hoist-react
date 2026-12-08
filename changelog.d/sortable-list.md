### 💥 Breaking Changes

* Removed `@xh/hoist/kit/react-beautiful-dnd` and the `@hello-pangea/dnd` dependency. Use the new
  `SortableList` for reorderable lists, or `@xh/hoist/kit/dnd-kit` for custom drag-and-drop.
* Replaced `DynamicTabSwitcherModel.onDragEnd()` with `moveTab(fromIndex, toIndex)`.

### 🎁 New Features

* Added `SortableList`, a container users reorder by dragging or with the keyboard. Callers render
  each item. The list supplies handles, the drop placeholder, auto-scrolling and screen reader
  announcements, and reports each completed move once through `bind` or `onChange`. A `compact`
  list makes the buttons and inputs in its items compact. See
  [`cmp/sortablelist/README.md`](cmp/sortablelist/README.md).
* Added `@xh/hoist/kit/dnd-kit` for custom drag-and-drop. Its `dragDropProvider` applies Hoist's
  drag sensors and plugins by default, and it exports the helpers `SortableList` uses, such as
  `DND_TRANSITION`, `moveItem` and `stopDragKeys`.
* Users can now reorder `GroupingChooser` and the mobile column chooser with the keyboard.
* Added `Icon.gripVertical()`.

### 🐞 Bug Fixes

* Fixed `GroupingChooser` rows drifting away from the pointer during a drag inside its popover.

### ✨ Styles

* Added `--xh-sortable-list-*` variables for the new `SortableList`.
* Rebuilt `GroupingChooser` on `SortableList`. Its rows use the list's grip handle, and desktop
  dimension selects show a dropdown chevron and a hover tint. Removed the
  `xh-grouping-chooser__row--dragging`, `xh-grouping-chooser__row__grabber` and
  `xh-grouping-chooser__add-control__icon` classes, and added `xh-grouping-chooser__empty`.

### 📚 Libraries

* @dnd-kit/react, @dnd-kit/dom and @dnd-kit/abstract `added @ 0.5`
* @hello-pangea/dnd `removed`
