### 💥 Breaking Changes

* Replace Blueprint's `drawer` with `drawer` from `@xh/hoist/cmp/drawer`. Its `side` prop
  replaces `position` and defaults to `'left'`. See Step 2 of the upgrade notes.
* Removed `@xh/hoist/mobile/cmp/dialog`. Mobile apps use the shared `dialog` from
  `@xh/hoist/cmp/dialog`, which takes `children` in place of `content` and `buttons`, and `onClose`
  in place of `onCancel` and `isCancelable`. A titled dialog with an `onClose` now shows a close
  button. See Step 3 of the upgrade notes.
* A dialog with a `dialogBody` is now at most the height of the window, on desktop and mobile. It
  keeps its title and buttons on screen and scrolls the body. A dialog without one scrolls as a
  whole when it is taller than the window.

### 🎁 New Features

* Added `Drawer` to `@xh/hoist/cmp/drawer`, a modal panel docked to one side of the window, for
  desktop and mobile. Use it for a menu blade or a side panel. Set `animate` to slide it in and
  out. Set `inline` to dock it within a panel instead of the window.
* `Dialog` in `@xh/hoist/cmp/dialog` now serves desktop and mobile, with `dialogBody` for its
  content. Put buttons in the `bbar` of a panel inside the dialog, or in a toolbar as its last
  child. `DrawerProps` extends its `DialogProps`.

### ✨ Styles

* Mobile dialogs are now borderless cards with large corners that fade in. The title is a bold
  headline on the card, and a toolbar of buttons sits on the card. In dark theme, mobile dialogs,
  drawers and popovers sit on a raised surface. Mobile popovers keep their border. These are new
  mobile defaults for the `--xh-popup-*` vars. See the styles README.
* Added `--xh-popup-title-border-color`, for the line under a dialog or drawer title. It is
  transparent on mobile.
* Desktop dialog titles now read `--xh-popup-title-font-size`, a little larger than Blueprint's
  14px. Set that var to `14px` to keep the old size.
