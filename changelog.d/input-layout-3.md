### 💥 Breaking Changes

* Mobile `TextArea` uses the class `xh-text-area`, as on desktop, in place of `xh-textarea`. It
  renders the `<textarea>` as its root element, with no wrapping `div`.
* Mobile `TextInput`, `NumberInput` and `SearchInput` render their native input as
  `.xh-input-group__input`, inside the `.xh-input-group` box. Their `__input`, `__left-icon`,
  `__clear-button` and `__icon` element classes are gone, as is mobile DateInput's
  `__clear-button`. Style the edge elements as `.xh-input-group__left-element` and
  `.xh-input-group__right-element`.

### 🎁 New Features

* `TextInput`, `NumberInput`, `TextArea` and `SearchInput` are now shared by desktop and mobile,
  and exported from `@xh/hoist/cmp/input`. The platform packages re-export them.
* Mobile `TextInput`, `NumberInput` and `TextArea` gained the desktop props they lacked, such as
  `inputRef` and `autoFocus`. Mobile `TextInput` also takes `leftElement`, `rightElement` and
  `round`.
* `SearchInput` is now available on desktop. It shows a clear button by default.
* Mobile `TextArea` commits its value on Enter, as desktop does.

### 🐞 Bug Fixes

* Mobile `SearchInput` commits `null` for a cleared or whitespace-only entry, not `''`.
* Mobile `NumberInput` parses with the shared `parseNumber`. Shorthand units no longer leave float
  artifacts, such as `8.2m` committing `8199999.999999999` with `precision: null`.
* Mobile `TextInput`, `NumberInput` and `SearchInput` apply their `id` prop to the native input.

### ✨ Styles

* Mobile text inputs, `DateInput` and `Select` draw the shared input box, with an inset shadow edge
  and a 2px focus ring, in place of a 1px border. Mobile `--xh-input-height` is 36px, so these
  inputs keep their size on screen.
* Mobile `--xh-input-padding-x` and `--xh-input-icon-inset` are 10px, today's mobile insets.
* Mobile `CheckboxButton` is 36px tall, up from 34px, as it reads `--xh-input-height`.
