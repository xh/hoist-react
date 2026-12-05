### 💥 Breaking Changes

* Replace Blueprint's `drawer` with `drawer` from `@xh/hoist/cmp/drawer`. Its `side` prop
  replaces `position` and defaults to `'left'`. See Step 2 of the upgrade notes.
* Removed `@xh/hoist/mobile/cmp/dialog`. Mobile apps use the shared `dialog` from
  `@xh/hoist/cmp/dialog`. Its content is a `panel`, with the old `buttons` in the panel's `bbar`.
  `onClose` replaces `onCancel` and `isCancelable`. A titled dialog with an `onClose` now shows a
  close button. See Step 3 of the upgrade notes.
* A dialog is now at most the window height less a 32px margin above and below, on desktop and
  mobile. The panel inside shrinks to fit and keeps its `bbar` on screen. Content in a panel that
  is not `scrollable` clips on a short window, where the whole dialog used to scroll. Set
  `scrollable: true` on a dialog's panel when its content can be tall.

### 🎁 New Features

* Added `Drawer` to `@xh/hoist/cmp/drawer`, a modal panel docked to one side of the window, for
  desktop and mobile. Use it for a menu blade or a side panel. Set `animate` to slide it in and
  out. Set `inline` to dock it within a panel instead of the window.
* `Dialog` in `@xh/hoist/cmp/dialog` now serves desktop and mobile. Its content is a `panel`, with
  buttons in the panel's `bbar`. `DrawerProps` extends its `DialogProps`.

### ✨ Styles

* Mobile dialogs are now borderless cards with large corners that fade in. The title is a bold
  headline on the card, and the panel inside and its toolbars sit on the card. In dark theme,
  mobile dialogs, drawers and popovers sit on a raised surface. Mobile popovers keep their border.
  These are new mobile defaults for the `--xh-popup-*` vars. See the styles README.
* Hoist's built-in dialogs, such as messages, exceptions, About, Options and Keyboard Shortcuts,
  now pad their content with the standard panel padding of 10px, where the dialog body used 20px.
  Alerts, confirms and prompts keep 20px above and below the message.
* Added `--xh-popup-title-border-color`, for the line under a dialog or drawer title. It is
  transparent on mobile.
* Desktop dialog titles now read `--xh-popup-title-font-size`, a little larger than Blueprint's
  14px. Set that var to `14px` to keep the old size.
