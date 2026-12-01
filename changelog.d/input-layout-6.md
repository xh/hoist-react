### 💥 Breaking Changes

* Validation draws a single inset edge in the state color, in place of a 1px border. A field no
  longer shifts when it turns invalid. App CSS that set a validation `border` on an input should
  set the `--xh-form-field-*-border-color` and `-border-width` vars instead.
* Disabled text inputs, selects and trigger inputs take the disabled fill and muted text on both
  platforms. Mobile inputs and the Picker, IconPicker, DateRangePicker and GroupingChooser
  triggers used to fade.

### 🐞 Bug Fixes

* `Picker` and `IconPicker` show validation states, and a desktop `Select` shows its validation
  edge outside a `FormField`.

### ✨ Styles

* A focused input with a validation state shows its focus ring in the state color.
