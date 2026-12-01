### 💥 Breaking Changes

* Desktop inputs take a `size` of `compact`, `standard` or `large`. A compact `Toolbar` or panel
  header makes the buttons and inputs in it compact, and an explicit `size` wins. Compact items are
  24px with an 11.7px font, and compact toolbars are 28px, as compact headers are. See the v92
  upgrade notes.
* `SegmentedControl` and `IntentInput` take `size`, and their `compact` flag is deprecated.

### 🐞 Bug Fixes

* Inputs in a compact panel header fit the bar, and trigger inputs follow their parent's font.
* Escape with the grid date editor's calendar open closes only the calendar.
