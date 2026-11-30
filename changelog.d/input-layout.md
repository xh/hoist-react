### 🎁 New Features

* Added `size` to `Picker`, `IconPicker` and `DateRangePicker`. A `compact` trigger matches the
  height of a compact toolbar.

### 💥 Breaking Changes

* Removed `IconPicker.compact`. Use `size: 'compact'` instead.

### 🐞 Bug Fixes

* Fixed unreadable text on a `Picker` in a panel header, which took the header's text color.

### ⚙️ Technical

* Deprecated `Picker.compact`. Use `size: 'compact'` instead.

### ✨ Styles

* Picker, IconPicker, DateRangePicker and GroupingChooser draw their trigger as an input with one
  shared modifier, `xh-button--as-input`. Style its fills with the new `--xh-input-hover-bg` and
  `--xh-input-active-bg` variables.
* These triggers now show the input hover edge, keep their fill while open, and color their edge
  and icons by intent. Picker, IconPicker and DateRangePicker inset their text and icons as inputs
  do.
* Compact Picker and IconPicker popovers keep the standard font and only tighten their spacing.
  Compact Picker options are 24px tall.
* Added `--xh-icon-gap`, the space between an icon and its text in buttons and inputs, and
  `--xh-input-padding-x` and `--xh-input-icon-inset` for the input edges. Icons at either edge of
  an input now share one layout.
