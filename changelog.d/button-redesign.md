### 💥 Breaking Changes

* `Button` and `ButtonGroup` are now one component for desktop and mobile, in the new
  `@xh/hoist/cmp/button` package. A component that renders a button can now be shared across
  platforms.
    * `MenuButton` and the buttons that both platforms had their own copy of also move there:
      `FeedbackButton`, `LogoutButton`, `OptionsButton`, `RefreshButton`,
      `RestoreDefaultsButton`, `ThemeToggleButton`, `ColAutosizeButton` and `ExpandCycleButton`.
      The platform button and menu packages no longer export them. Update the imports, as per the
      v92 upgrade notes. `@xh/hoist/mobile/cmp/menu` is removed.
    * These buttons now behave as on desktop. On mobile, `LogoutButton` and
      `RestoreDefaultsButton` take the `'danger'` intent, and `RefreshButton` takes `'success'`
      with the refresh icon.
    * A mobile `MenuButton` no longer takes a menu `title`. Start `menuItems` with a
      `MenuHeading` to title the menu. `title` now sets the button's native title, as on desktop.
    * `ColAutosizeButton` no longer logs an error or disables itself when an app passes its own
      `onClick`, on desktop as on mobile.
    * A collapsible `Card` header is now one component for both platforms. On mobile it now
      shows the Card's `icon`, with its expand chevron as a right icon, as on desktop.
    * A mobile button shows no `tooltip`. Its text still names an icon-only button for assistive
      tech.
    * A mobile button now renders a native `<button>`, as on desktop, in place of a `div` with
      the button role. It takes keyboard focus and a native `disabled`. Like any native button, it
      sizes to its content in a block container, where the `div` filled the width. Give it
      `width: 100%` or a flex parent to fill a row.
    * Mobile button text now sits in an `xh-button__text` span, as on desktop, and truncates with
      an ellipsis.
    * A `ButtonGroup`'s `intent`, `minimal`, `outlined` and `size`, when set, now apply to each
      `Button` within it, on desktop as on mobile. That includes buttons rendered by wrappers such
      as `RecordActionButton`, but not those in a menu or popover opened from the group.
    * Mobile `ButtonProps` takes no model type by default, as desktop's does.
    * `Button.defaults.minimal` is now `null`, for the platform default: minimal on desktop,
      standard on mobile.
* Rewrote the button stylesheet around CSS variables, at the weight of a single class. Hoist's
  former button rules used doubled classes, which outranked many app and component rules that
  style buttons. Those rules now apply as written. Check app CSS that targets `.xh-button`.

### 🎁 New Features

* Added `ButtonProps.size` - `'compact'`, `'standard'` or `'large'`, as for `Callout` and
  `StatCard`. A `ButtonGroup` passes its `size` on to its buttons.
* Added `ButtonProps.loading`, `true` or a `TaskObserver`, to show a spinner while a task runs.
  The spinner takes the place of the icon, or covers a button with none. A loading button keeps
  its size, and its focus on desktop, and ignores clicks.
* Added `SplitButton` to `@xh/hoist/cmp/button`, a button for a primary action joined to an arrow
  button that opens a menu of related actions, on desktop and mobile.

### 🐞 Bug Fixes

* `AppMenuButton` now has an accessible name, "App menu", on desktop and mobile. It rendered an
  icon-only button with none.

### ⚙️ Typescript API Adjustments

* Mobile `ButtonProps` now extends `ButtonHTMLAttributes`, and mobile `ButtonGroupProps` extends
  `HTMLAttributes<HTMLDivElement>`, as on desktop. An interface that extends either one along with
  `HoistInputProps` must omit `onChange` from it, as `CheckboxButton` and `ButtonGroupInput` do.

### ✨ Styles

* Button styles now come from one stylesheet for desktop and mobile, a sixth the size of the
  two before. Set the new `--xh-button-height`, `--xh-button-padding`,
  `--xh-button-minimal-padding` and `--xh-button-gap` variables to tune them.
* Component styles that Hoist's former button rules outranked now apply: larger `PinPad` keys,
  muted `CodeInput` toolbar buttons, tighter `DateRangePicker` step buttons, smaller action
  buttons in compact `Banner`s and a narrower mobile `TextInput` clear button.
* Buttons now use the app's `--xh-font-feature-settings`, as inputs do. Set the new
  `--xh-button-font-feature-settings` variable to change them alone.
