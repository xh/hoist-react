### 💥 Breaking Changes

* `Button`, `ButtonGroup`, `MenuButton` and the buttons that both platforms had their own copy of,
  such as `RefreshButton`, are now one component each for desktop and mobile, in
  `@xh/hoist/cmp/button`. Run `docs/codemod/v92/codemod-imports.mjs` to update the imports. See
  Step 3 of the upgrade notes.
* Mobile buttons render a native `<button>`, which sizes to its content in a block container, and
  show no tooltip.
  Shared buttons such as `refreshButton` take their desktop intent and icon on mobile.
* Rewrote the button stylesheet around CSS variables and single-class selectors, so Hoist's rules
  no longer outrank app CSS. An app rule that sets a button's `background-color` now also replaces
  its hover and pressed colors.

### 🎁 New Features

* Added `ButtonProps.size` and `ButtonProps.loading`, which shows a spinner while a task runs.
* Added `SplitButton`, a button for a primary action joined to a menu of related actions.

### 🐞 Bug Fixes

* `AppMenuButton` now has an accessible name, "App menu", on desktop and mobile.

### ⚙️ Typescript API Adjustments

* Mobile `ButtonProps` and `ButtonGroupProps` now extend the same HTML attribute types as
  desktop's.

### ✨ Styles

* Added `--xh-button-*` CSS variables to tune button size, padding and font on both platforms.
