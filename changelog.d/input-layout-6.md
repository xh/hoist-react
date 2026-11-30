### 💥 Breaking Changes

* Validation draws an inset edge in the state color, in place of a 1px border. A field no longer
  shifts when it turns invalid. App CSS that styled a validation `border` on
  an input should set the `--xh-form-field-*-box-shadow` vars instead.
* Disabled inputs on both platforms take the disabled fill and muted text. Mobile inputs and the
  Picker and IconPicker triggers used to fade their value.

### 🐞 Bug Fixes

* `Picker` and `IconPicker` show validation states, and a desktop `Select` shows its validation
  edge outside a `FormField`.

### ✨ Styles

* A focused input with a validation state shows its focus ring in the state color.
