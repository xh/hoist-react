### 💥 Breaking Changes

* `TextInput`, `NumberInput`, `TextArea` and `SearchInput` are shared by desktop and mobile. Import
  them from `@xh/hoist/cmp/input`.
* Mobile text inputs change some markup and behavior, such as the `xh-text-area` class and a `null`
  value from an empty `SearchInput`. See the v92 upgrade notes.
* The `style` prop of `TextInput` and `NumberInput` applies to the component's root, as in other
  Hoist components. On desktop it used to reach the native input, and on mobile the input box.

### 🎁 New Features

* Mobile text inputs gain the props and behavior they lacked on desktop. `SearchInput` is now
  available on desktop.

### 🐞 Bug Fixes

* Fixed mobile `NumberInput` parsing, which left float artifacts with shorthand units, and mobile
  text inputs that ignored `id`.
* `NumberInput` now takes `flex` and `minWidth` in a row.

### ✨ Styles

* Mobile text inputs, `DateInput` and `Select` draw the shared input box, with a shadow edge and a
  focus ring in place of a border, at the same size.
