### 💥 Breaking Changes

* Replace Blueprint's `drawer` with `drawer` from `@xh/hoist/cmp/drawer`. Its `side` prop
  replaces `position` and defaults to `'left'`. See Step 2 of the upgrade notes.

### 🎁 New Features

* Added `Drawer` to `@xh/hoist/cmp/drawer`, a modal panel docked to one side of the window, for
  desktop and mobile. Use it for a menu blade or a side panel. Set `animate` to slide it in and
  out. Set `inline` to dock it within a panel instead of the window.

### ⚙️ Typescript API Adjustments

* Added `BaseDialogProps` in `@xh/hoist/cmp/dialog/Types`, the props that the desktop `Dialog`
  and `Drawer` share. `DialogProps` extends it and keeps the same members.
