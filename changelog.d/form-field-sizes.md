### 💥 Breaking Changes

* Replaced the desktop `xh-form-field--inline` class with `xh-form-field--label-left`. A field with
  its label on top now has `xh-form-field--label-top`. Update app CSS that names the old class.
* A desktop `FormField` in a toolbar or panel header now defaults to `minimal: true`, so it shows
  validation in a tooltip. Set `minimal: false` to show messages beside the input.

### 🎁 New Features

* Added desktop `FormField.size`. A field takes its own `size`, then the one in `fieldDefaults`,
  then the size of the toolbar or header that holds it. The size applies to the field's label,
  spacing and input.
* Added desktop `FormField.labelSide`, `left` or `top`, as on `PropertyTable`. A field defaults to
  `left` in a toolbar or header and to `top` elsewhere.
* A toolbar that holds a field with `labelSide: 'top'` grows to fit its labels, and lines up its
  other items with the inputs. Use it to build toolbars with labels above the inputs.

### 🐞 Bug Fixes

* A side label now centers on the first line of its input, so a checkbox or switch sits on the
  label's line. A taller input, such as a `TextArea`, starts at the label's line.
* A side label no longer touches its input, and a label in a toolbar fits its text in place of an
  80px minimum width.
* Fixed a read-only `FormField` showing its validation message.

### ⚙️ Technical

* Deprecated desktop `FormField.inline`, for removal in v94. Use `labelSide: 'left'` in place of
  `inline: true`, and drop `inline: false`.

### ✨ Styles

* Added CSS vars for the gap and minimum width of a side label, and for the compact and large
  `FormField` sizes.
