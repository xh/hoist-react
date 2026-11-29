### 💥 Breaking Changes

* `Button`, `ButtonGroup`, `MenuButton` and the buttons that both platforms had their own copy of,
  such as `RefreshButton`, are now one component each for desktop and mobile, in
  `@xh/hoist/cmp/button`. Update their imports, as the v92 upgrade notes list.
* Mobile buttons render a native `<button>`, take desktop's defaults and show no tooltip. See the
  v92 upgrade notes for these and other behavior changes.
* Rewrote the button stylesheet around CSS variables, with single-class rules. App CSS that styles
  buttons now applies as written. Check rules that target `.xh-button`.

### 🎁 New Features

* Added `ButtonProps.size` and `ButtonProps.loading`, which shows a spinner while a task runs.
* Added `SplitButton`, a button for a primary action joined to a menu of related actions.

### 🐞 Bug Fixes

* `AppMenuButton` now has an accessible name, "App menu", on desktop and mobile.

### ⚙️ Typescript API Adjustments

* Mobile `ButtonProps` and `ButtonGroupProps` now extend the same HTML attribute types as
  desktop's.

### ✨ Styles

* Tune buttons on both platforms with new `--xh-button-*` CSS variables, including
  `--xh-button-font-feature-settings`.
