### 💥 Breaking Changes

* Renamed the desktop `xh-form-field--inline` class to `xh-form-field--label-left`.
* A desktop `FormField` in a toolbar or panel header now defaults to `minimal: true`.

### 🎁 New Features

* Added desktop `FormField.size` and `FormField.labelSide`. A field follows the size of its toolbar
  or header, and a toolbar of fields with `labelSide: 'top'` grows to fit their labels.

### 🐞 Bug Fixes

* Fixed the alignment and spacing of desktop `FormField` side labels, most visibly in toolbars.
* Fixed a read-only `FormField` showing its validation message.

### ⚙️ Technical

* Deprecated desktop `FormField.inline`, for removal in v94. Use `labelSide: 'left'`.
