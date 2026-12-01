### 💥 Breaking Changes

* Desktop inputs take a `size` of `compact`, `standard` or `large`. A compact `Toolbar` or panel
  header makes the buttons and inputs in it compact, and an explicit `size` wins. Compact items are
  24px with an 11.7px font, and compact toolbars are 28px, as compact headers are. See the v92
  upgrade notes.
* `SegmentedControl` and `IntentInput` take `size`, and their `compact` flag is deprecated.
* A desktop `DateInput` keeps its natural width, which fits its date format, in any parent,
  including a `FormField`. Set `width: '100%'` or `flex` to make it fill.
* Renamed the `--xh-form-field-*` CSS vars that draw an input's edge to `--xh-input-*`, such as
  `--xh-input-border-color` and `--xh-input-focused-border-color`. The old names are gone. A
  codemod renames them - see Step 7 of the v92 upgrade notes.

### 🐞 Bug Fixes

* Inputs in a compact panel header fit the bar, and trigger inputs follow their parent's font.
* Escape with the grid date editor's calendar open closes only the calendar.
