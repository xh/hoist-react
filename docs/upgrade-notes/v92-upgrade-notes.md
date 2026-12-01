# Hoist React v92 Upgrade Notes

> **From:** v91.x → v92.0.0 | **Released:** TBD | **Difficulty:** 🟠 MEDIUM

## Overview

Hoist React v92 removes Blueprint. Hoist's desktop components render their own markup and behavior,
built on Floating UI for popovers and tooltips, and Hoist no longer loads Blueprint's stylesheet.
Desktop overlays and controls look and behave as before, with keyboard and focus improvements.

- **Blueprint removed (required if your app imports from `@xh/hoist/kit/blueprint`)** - see Step 2.
  Replace each Blueprint import with Hoist's equivalent component.
- **Blueprint class names removed (required if your app CSS targets `bp6-*` classes)** - see
  Step 3. A codemod renames them to Hoist's `xh-*` classes.
- **Shared buttons and inputs moved (required)** - see Step 4. `Button`, `MenuButton` and other
  buttons used on both platforms now import from `@xh/hoist/cmp/button`. Shared inputs, such as
  `TextInput` and `Checkbox`, import from `@xh/hoist/cmp/input`.
- **Intent color variables changed (required if your app CSS sets `--xh-intent-*-h/-s/-l*`)** - see
  Step 5. Set one fill color for each intent.
- **Material color functions removed (required if your app SCSS calls `mc()`)** - see Step 6.
- **Input box variables renamed (required if your app CSS sets or reads them)** - see Step 7. The
  `--xh-form-field-*` vars that draw an input's edge are now `--xh-input-*`. A codemod renames them.

The most significant impacts are:

- **Imports from `@xh/hoist/kit/blueprint` fail to build.** The package is gone. Blueprint
  components an app imports directly from `@blueprintjs/core` also need replacing.
- **Desktop button tooltips are no longer native `title` attributes.** Test automation that finds
  buttons by title no longer matches buttons that set `tooltip`.
- **Inputs fill a parent that stacks them, on desktop as on mobile.** In a row, such as an `hbox`
  or a toolbar, an input takes a natural width, 160px on desktop. An input in a panel body now
  fills it. See Step 8.
- **Compact toolbars and headers size their buttons and inputs.** Compact items are 24px, in a
  28px bar. App CSS that styles buttons or inputs in a compact toolbar should set the size tokens.
  See Step 8.
- **App CSS that targets `bp6-*` classes or reads `--bp-*` variables no longer applies.** Hoist
  renders neither, and logs a development-mode warning naming any left in a stylesheet.

## Prerequisites

Before starting, ensure:

- [ ] Running hoist-react v91.x. An app upgrading from an earlier version should complete the
  prior upgrade notes first.

## Upgrade Steps

### 1. Update `package.json`

**File:** `client-app/package.json`

Before:

```json
"dependencies": {
    "@xh/hoist": "^91.0.0"
},
"devDependencies": {
    "@xh/hoist-dev-utils": "^16.6.0"
}
```

After:

```json
"dependencies": {
    "@xh/hoist": "^92.0.0"
},
"devDependencies": {
    "@xh/hoist-dev-utils": "^17.0.0"
}
```

Upgrade both together. dev-utils 17 drops the Blueprint icon stubs and requires hoist-react 92.
See [Version Compatibility](../version-compatibility.md).

Then run `pnpm install`, `yarn install`, or `npm install`.

### 2. Replace Blueprint Imports

Hoist no longer uses Blueprint. Its desktop components render their own markup and behavior,
`@xh/hoist/kit/blueprint` is gone, and `@blueprintjs/core` is no longer a dependency of Hoist. Find
the imports to change:

```bash
grep -rn "@xh/hoist/kit/blueprint\|@blueprintjs\|@xh/hoist/mobile/cmp/popover" src
```

Mobile apps import `popover` from `@xh/hoist/cmp/popover` in place of the removed
`@xh/hoist/mobile/cmp/popover`. Replace each Blueprint component, whether from
`@xh/hoist/kit/blueprint` or `@blueprintjs/core`, with Hoist's equivalent:

| Was (Blueprint) | Now |
|---|---|
| `dialog`, `Dialog` | `dialog` from `@xh/hoist/desktop/cmp/dialog` |
| `dialogBody`, `dialogFooter`, `dialogFooterActions` | The same names from `@xh/hoist/desktop/cmp/dialog` |
| `popover`, `Popover` | The same names from `@xh/hoist/cmp/popover` |
| `tooltip`, `Tooltip` | The same names from `@xh/hoist/cmp/tooltip` |
| `menuItem`, `menuDivider` | A `MenuItem` config, and `'-'` or `{heading}` for a divider. Map `onClick` to `actionFn`, `labelElement` to `rightElement`, `shouldDismissPopover: false` to `keepMenuOpen: true`, and a `data-testid` attribute to `testId`. `href` and `target` keep their names |
| `menu` | `menu` from `@xh/hoist/desktop/cmp/menu` or `menuButton` from `@xh/hoist/cmp/button`, with `MenuItem` configs |
| `showContextMenu` | `useContextMenu` from `@xh/hoist/desktop/hooks`, or `PanelProps.contextMenu` |
| `useHotkeys`, `HotkeyConfig` | The same names from `@xh/hoist/desktop/hooks` |
| `OverlayToaster` | `XH.toast()` |
| `alert` | `XH.message()`, `XH.alert()` or `XH.confirm()` |
| `callout` | `callout` from `@xh/hoist/cmp/callout` |
| `bpCard` | `card` from `@xh/hoist/cmp/card` |
| `switchControl` | `switchInput` from `@xh/hoist/desktop/cmp/input` |
| `radio`, `radioGroup` | `radioInput` from `@xh/hoist/desktop/cmp/input` |
| `textArea` | `textArea` from `@xh/hoist/desktop/cmp/input` |
| `rangeSlider` | `slider` from `@xh/hoist/desktop/cmp/input`, with a two-number array as its value |
| `tag` | No standalone equivalent. For tags in a grid cell, `tagsRenderer` from `@xh/hoist/cmp/grid` |
| `button`, `checkbox`, `inputGroup`, `numericInput`, `slider` and other controls | Hoist's components in `@xh/hoist/cmp/button` and `@xh/hoist/desktop/cmp/input` |
| `Position.BOTTOM_LEFT` and other `Position` values | The string, e.g. `'bottom-left'`, typed as `PopoverPosition` from `@xh/hoist/cmp/popover` |
| `PopoverInteractionKind.HOVER` and other kinds | The string, e.g. `'hover'` |
| `Classes.*` | Your own class name - Hoist styles none of Blueprint's classes, see Step 3 |

Before:

```typescript
import {dialog, tooltip} from '@xh/hoist/kit/blueprint';

dialog({title: 'Edit', isOpen: model.isOpen, onClose: () => model.close(), children: form()});
tooltip({content: 'Refresh now', position: 'bottom', children: button({icon: Icon.refresh()})});
```

After:

```typescript
import {tooltip} from '@xh/hoist/cmp/tooltip';
import {dialog} from '@xh/hoist/desktop/cmp/dialog';

dialog({title: 'Edit', isOpen: model.isOpen, onClose: () => model.close(), children: form()});
tooltip({content: 'Refresh now', position: 'bottom', children: button({icon: Icon.refresh()})});

// Or, for a desktop button, pass the tooltip to the button itself
button({icon: Icon.refresh(), tooltip: {content: 'Refresh now', position: 'bottom'}});
```

Desktop `ButtonProps.tooltip` now shows a Hoist `Tooltip` rather than setting the native `title`.
Test automation that finds buttons by title (e.g. Playwright's `getByTitle`) no longer matches
buttons that set `tooltip` - set `title` on those buttons, or find them by `testId`.

A `MenuItem`'s `actionFn` runs a tick after the click, once the menu closes. Blueprint ran `onClick`
at once. A test that checks a menu item's effect right after clicking it should wait for the
effect, with a locator assertion or `expect.poll`.

The props carry over, except Blueprint-only ones. Hoist's `Dialog` always renders in a portal, so
drop `usePortal`. A `Tooltip` takes `position`, not `placement`, and has no `targetProps` - set
handlers and classes on its child instead.

A popover no longer takes Popper.js `modifiers`, including in `MenuButtonProps.popoverProps`. Set
`offset` for the distance from the target:

```typescript
// Before
menuButton({popoverProps: {modifiers: {offset: {enabled: true, options: {offset: [0, 4]}}}}});

// After
menuButton({popoverProps: {offset: {mainAxis: 4}}});
```

Do not add `@blueprintjs/core` to an app to keep a Blueprint component. Move it onto Hoist's
nearest component, such as a tree-mode `Grid` for a `Tree` or a `textInput` for `EditableText`.

Builds with `@xh/hoist-dev-utils` may log `Could not resolve @blueprintjs/icons - Blueprint icon
stubs disabled`. With no Blueprint in the app, this is harmless.

A desktop `Mask` with `inline: false` renders in Hoist's own overlay, not a Blueprint one.

### 3. Rename Blueprint Class Names

Hoist's markup no longer carries Blueprint's `bp6-*` class names, and Hoist no longer ships
Blueprint's styles or its `--bp-*` CSS variables. App CSS that targets a `bp6-*` class, or reads a
`--bp-*` variable, no longer applies. Run the codemod from `client-app` to rename them:

```bash
node node_modules/@xh/hoist/docs/codemod/v92/codemod-bp6-classes.mjs src
```

It renames each component class with one Hoist equivalent, in stylesheets and in TypeScript class
strings, and renames Blueprint's generic modifiers (`bp6-minimal`, `bp6-active`, `bp6-intent-*` and
the like) where the same compound selector names the component. It lists, with file and line,
everything it leaves for you: a modifier nested under its component (`&.bp6-active`), a class with
more than one Hoist name, a class Hoist never renders, and each `--bp-*` variable read. Pass
`--dry` to see the report without writing.

In development mode, Hoist logs a console warning listing any `bp6-*` class or `--bp-*` variable
still used in a loaded stylesheet.

A selector that paired a Hoist class with a Blueprint one, such as `.xh-button.bp6-button`, becomes
`.xh-button.xh-button`. The repeated class keeps the selector's specificity, so it still outranks
the rules it did before.

Blueprint's typography classes - `bp6-code`, `bp6-key`, `bp6-running-text`, `bp6-text-muted`,
`bp6-heading` and the like - have no Hoist equivalent. Style that markup with your own classes. For
`--bp-*` variables, use the value or the nearest `--xh-*` variable.

| Blueprint | Hoist | Modifiers on it |
|---|---|---|
| `bp6-button` | `xh-button` | `bp6-minimal` → `xh-button--minimal`, `bp6-outlined` → `xh-button--outlined`, `bp6-active` → `xh-button--active`, `bp6-disabled` → `xh-button--disabled`, `bp6-intent-*` → `xh-button--intent-*` |
| `bp6-button-group` | `xh-button-group` | `bp6-minimal` → `xh-button-group--minimal`, `bp6-outlined` → `xh-button-group--outlined`, `bp6-vertical` → `xh-button-group--vertical`, `bp6-fill` → `xh-button-group--fill` |
| `bp6-button-text` | `xh-button__text` |  |
| `bp6-menu` | `xh-menu-list` |  |
| `bp6-menu-item` | `xh-menu-item` | `bp6-active` → `xh-menu-item--active`, `bp6-disabled` → `xh-menu-item--disabled`, `bp6-intent-*` → `xh-menu-item--intent-*` |
| `bp6-menu-item-icon` | `xh-menu-item__icon` |  |
| `bp6-menu-item-label` | `xh-menu-item__label` |  |
| `bp6-menu-header` | `xh-menu-header` |  |
| `bp6-menu-divider` | `xh-menu-divider` |  |
| `bp6-submenu-icon` | `xh-menu-item__submenu-icon` |  |
| `bp6-context-menu-popover` | `xh-context-menu` |  |
| `bp6-context-menu-backdrop` | `xh-context-menu__backdrop` |  |
| `bp6-popover` | `xh-popover__content-wrapper` | `bp6-minimal` → `xh-popover__content-wrapper--minimal` |
| `bp6-popover-content` | `xh-popover__content` |  |
| `bp6-popover-arrow` | `xh-popover__arrow` |  |
| `bp6-popover-arrow-border` | `xh-popover__arrow-border` |  |
| `bp6-popover-arrow-fill` | `xh-popover__arrow-fill` |  |
| `bp6-popover-target` | `xh-popover__target-wrapper` |  |
| `bp6-popover-open` | `xh-popover__target-wrapper--open` |  |
| `bp6-active` on a popover's target | `xh-popover__target--active` | Set while an uncontrolled click popover is open. The target itself carries `xh-popover__target` |
| `bp6-popover-transition-container` | `xh-popover__floating` |  |
| `bp6-popover-dismiss` | `xh-popover-dismiss` |  |
| `bp6-popover-match-target-width` | `xh-popover__content-wrapper--match-target-width` |  |
| `bp6-popover-placement-top` | `xh-popover__content-wrapper--top` |  |
| `bp6-popover-placement-bottom` | `xh-popover__content-wrapper--bottom` |  |
| `bp6-popover-placement-left` | `xh-popover__content-wrapper--left` |  |
| `bp6-popover-placement-right` | `xh-popover__content-wrapper--right` |  |
| `bp6-tooltip` | `xh-tooltip` | `bp6-compact` → `xh-tooltip--compact`, `bp6-intent-*` → `xh-tooltip--intent-*` |
| `bp6-dialog` | `xh-dialog` |  |
| `bp6-dialog-header` | `xh-dialog__header` |  |
| `bp6-dialog-close-button` | `xh-dialog__close-button` |  |
| `bp6-dialog-body` | `xh-dialog__body` |  |
| `bp6-dialog-footer` | `xh-dialog__footer` |  |
| `bp6-dialog-footer-actions` | `xh-dialog__footer-actions` |  |
| `bp6-dialog-container` | `xh-dialog__container` |  |
| `bp6-toast` | `xh-toast` | `bp6-intent-*` → `xh-toast--intent-*` |
| `bp6-toast-message` | `xh-toast__message` |  |
| `bp6-toast-container` | `xh-toast-container` |  |
| `bp6-toast-container-in-portal` | `xh-toast-container--portal` |  |
| `bp6-toast-container-inline` | `xh-toast-container--anchored` |  |
| `bp6-toast-container-top` | `xh-toast-container--top` |  |
| `bp6-toast-container-bottom` | `xh-toast-container--bottom` |  |
| `bp6-toast-container-left` | `xh-toast-container--left` |  |
| `bp6-toast-container-right` | `xh-toast-container--right` |  |
| `bp6-input-group` | `xh-input-group` | `bp6-disabled` → `xh-input-group--disabled`, `bp6-read-only` → `xh-input-group--read-only`, `bp6-round` → `xh-input-group--round` |
| `bp6-input-action` | `xh-input-group__right-element` |  |
| `bp6-input-left-container` | `xh-input-group__left-element` |  |
| `bp6-text-area` | `xh-text-area__input` |  |
| `bp6-control` | `xh-control` | `bp6-disabled` → `xh-control--disabled`, `bp6-inline` → `xh-control--inline`, `bp6-align-left` → `xh-control--align-left`, `bp6-align-right` → `xh-control--align-right` |
| `bp6-checkbox` | `xh-control--checkbox` |  |
| `bp6-switch` | `xh-control--switch` |  |
| `bp6-radio` | `xh-control--radio` |  |
| `bp6-control-indicator` | `xh-control__indicator` |  |
| `bp6-control-input` | `xh-control__input` |  |
| `bp6-control-group` | `xh-control-group` |  |
| `bp6-numeric-input` | `xh-numeric-input` |  |
| `bp6-radio-group` | `xh-radio-input` |  |
| `bp6-segmented-control` | `xh-segmented-control__options` |  |
| `bp6-slider` | `xh-slider__body` | `bp6-disabled` → `xh-slider__body--disabled`, `bp6-vertical` → `xh-slider__body--vertical` |
| `bp6-slider-unlabeled` | `xh-slider__body--unlabeled` |  |
| `bp6-slider-track` | `xh-slider__track` |  |
| `bp6-slider-progress` | `xh-slider__progress` | `bp6-intent-*` → `xh-slider__progress--intent-*` |
| `bp6-slider-handle` | `xh-slider__handle` | `bp6-start` → `xh-slider__handle--start`, `bp6-end` → `xh-slider__handle--end`, `bp6-active` → `xh-slider__handle--active` |
| `bp6-slider-label` | `xh-slider__label` |  |
| `bp6-slider-axis` | `xh-slider__axis` |  |
| `bp6-tabs` | `xh-tab-list` | `bp6-vertical` → `xh-tab-list--vertical` |
| `bp6-tab-list` | `xh-tab-list__tabs` |  |
| `bp6-tab` | `xh-tab-list__tab` |  |
| `bp6-tab-indicator-wrapper` | `xh-tab-list__indicator-wrapper` |  |
| `bp6-tab-indicator` | `xh-tab-list__indicator` |  |
| `bp6-navbar` | `xh-appbar` |  |
| `bp6-navbar-group` | `xh-appbar__group` | `bp6-align-left` → `xh-appbar__group--left`, `bp6-align-right` → `xh-appbar__group--right` |
| `bp6-navbar-divider` | `xh-separator` | AppBar and Toolbar separators are both a shared `Separator` |
| `bp6-overflow-list` | `xh-overflow-list` |  |
| `bp6-overflow-list-spacer` | `xh-overflow-list__spacer` |  |
| `bp6-dark` | `xh-dark` |  |
| `bp6-focus-disabled` | `xh-focus-disabled` |  |
| `bp6-input` | `xh-input-group__input` on an InputGroup input, `xh-text-area__input` on a TextArea | |
| `bp6-overlay` | `xh-dialog__overlay` on a Dialog, `xh-overlay` on an Overlay | |
| `bp6-overlay-content` | `xh-dialog__container` on a Dialog, `xh-overlay__content` on an Overlay | |
| `bp6-overlay-backdrop` | `xh-dialog__backdrop`, `xh-overlay__backdrop` or `xh-popover__content-overlay` | |
| `bp6-overlay-open` | nothing on the overlay itself, `xh-overlay-open` on the body | |
| `bp6-overlay-scroll-container` | `xh-dialog__overlay` on a Dialog, `xh-overlay--scroll-container` on an Overlay | |
| `bp6-heading` | `xh-dialog__title` on a dialog title, `xh-menu-header__title` on a menu heading | |
| `bp6-button` inside `bp6-segmented-control` | `xh-segmented-control__option` | `bp6-disabled` → `xh-segmented-control__option--disabled`. Blueprint's `bp6-minimal` marked an unselected option - Hoist marks the selected one with `xh-segmented-control__option--selected` |

The SegmentedControl option classes Hoist rendered before, on desktop and mobile, now follow the
same BEM names. The codemod renames these too:

| Was | Now |
|---|---|
| `xh-segmented-control-option` | `xh-segmented-control__option` |
| `xh-segmented-control-option--selected` | `xh-segmented-control__option--selected` |
| `xh-segmented-control-option--{intent}` | `xh-segmented-control__option--intent-{intent}` |
| `xh-segmented-control-option__label` | `xh-segmented-control__option-text` |

Toolbar separators no longer carry `xh-toolbar__separator`. They render the shared `Separator` from
`@xh/hoist/cmp/layout`, as AppBar separators do. Restyle them with `.xh-toolbar .xh-separator`, or
with the `--xh-separator-*` variables. The codemod lists each use of the old class.

`appBarSeparator` is deprecated. Put `'-'` in `AppBarProps.leftItems` or `rightItems`, as in a
Toolbar's items, or use `toolbarSep`.

### 4. Move to the Shared Buttons and Inputs

Buttons used on both platforms now live in `@xh/hoist/cmp/button`. The desktop and mobile button
and menu packages no longer export them, so their old imports fail to build. Find them:

```bash
grep -rn "@xh/hoist/\(desktop\|mobile\)/cmp/\(button\|menu\)" src
```

Import these from `@xh/hoist/cmp/button`, with their `*Props` types:

- `button`, `buttonGroup`, `splitButton` and `menuButton`
- `feedbackButton`, `logoutButton`, `optionsButton`, `refreshButton`, `restoreDefaultsButton` and
  `themeToggleButton`
- `colAutosizeButton` and `expandCycleButton`

Other buttons stay where they were. An import that names both kinds splits in two.

Before:

```typescript
import {button, colChooserButton, refreshButton} from '@xh/hoist/desktop/cmp/button';
import {menuButton} from '@xh/hoist/desktop/cmp/menu';
```

After:

```typescript
import {button, menuButton, refreshButton} from '@xh/hoist/cmp/button';
import {colChooserButton} from '@xh/hoist/desktop/cmp/button';
```

`@xh/hoist/mobile/cmp/menu` is gone. `@xh/hoist/desktop/cmp/menu` still exports `Menu`.

`TextInput`, `NumberInput`, `TextArea`, `SearchInput`, `Checkbox`, `SwitchInput` and `RadioInput`
are shared the same way. Import them from
`@xh/hoist/cmp/input`, with their `*Props` types. The desktop and mobile input packages no longer
export them. Find them:

```bash
grep -rn "@xh/hoist/\(desktop\|mobile\)/cmp/input" src
```

Before:

```typescript
import {select, textInput} from '@xh/hoist/desktop/cmp/input';
```

After:

```typescript
import {textInput} from '@xh/hoist/cmp/input';
import {select} from '@xh/hoist/desktop/cmp/input';
```

The shared buttons behave the same on both platforms, so mobile apps see some changes:

- `logoutButton` and `restoreDefaultsButton` take the `'danger'` intent, and `refreshButton` takes
  `'success'` with `Icon.refresh()`, as on desktop. Pass `intent` or `icon` to override.
- `restoreDefaultsButton` is no longer minimal by default on mobile.
- A mobile `menuButton` no longer takes a menu `title`. A `title` now sets the button's native
  `title` attribute, as on desktop. To title the menu, start `menuItems` with a `{heading}` entry.
- A mobile button shows no `tooltip`. Its tooltip text still names an icon-only button for
  assistive tech.
- A mobile button renders a native `<button>`, not a `div`. In a block container it now sizes to
  its content, where the `div` filled the width. Give a button `width: 100%`, or put it in a
  flex column, to fill the row. Test automation that found mobile buttons by `role="button"`
  still works, because a native button has that role. A selector on `div.xh-button` no longer
  matches.
- Mobile button text sits in an `xh-button__text` span, as on desktop, and truncates with an
  ellipsis.
- A collapsible `Card` header shows the Card's `icon` on mobile, with its chevron as a right icon.

Changes on both platforms:

- A `ButtonGroup`'s `intent`, `minimal`, `outlined` and `size`, when set, apply to each `Button`
  within it. That includes buttons rendered by wrappers such as `RecordActionButton`, but not
  buttons in a menu or popover opened from the group.
- `Button.defaults.minimal` is now `null`, which means the platform default: minimal on desktop,
  standard on mobile. Set it to `true` or `false` to apply one style on both.
- `colAutosizeButton` no longer logs an error or disables itself when the app passes its own
  `onClick`.

TypeScript changes:

- Mobile `ButtonProps` extends `ButtonHTMLAttributes` and takes no model type by default, and
  mobile `ButtonGroupProps` extends `HTMLAttributes<HTMLDivElement>`, as on desktop.
- An interface that extends either one along with `HoistInputProps` must omit `onChange` from it,
  as `CheckboxButton` and `ButtonGroupInput` do.
- `Select.rsOptions` takes react-select's own props, as `ReactSelectProps` from
  `@xh/hoist/kit/react-select`. A misspelled option or a wrong value type is now a compile error.
  Custom components keep their own option types.

### 5. Update Intent Color Overrides

Skip this step if your app CSS sets none of the `--xh-intent-*-h`, `--xh-intent-*-s` or
`--xh-intent-*-l1` to `-l5` variables.

Hoist removed those variables. Each intent is now one fill color per theme, in
`--xh-intent-<name>`. Hoist derives the hover, pressed, tint and text shades from that fill, so an
app re-colors an intent by setting one variable for each theme.

Before:

```scss
body {
  --xh-intent-primary-h: 280;
  --xh-intent-primary-s: 60%;
  --xh-intent-primary-l3: 35%;
}
```

After:

```scss
body.xh-app {
  --xh-intent-primary: hsl(280, 60%, 35%);

  &.xh-dark {
    --xh-intent-primary: hsl(280, 60%, 50%);
  }
}
```

Choose a fill that is dark enough for a white button label. To set a derived shade yourself,
override it directly, for example `--xh-intent-primary-darker`.

### 6. Replace Material Color Functions

Skip this step if your app SCSS calls none of `mc()`, `mc-muted()` or `mc-trans()` and does not
import `sass-material-colors`.

Hoist no longer defines these functions or depends on `sass-material-colors`, so a call or an
import that relied on Hoist fails to compile.

Replace each call with a Hoist theme var, such as `var(--xh-blue)` or `var(--xh-text-color-muted)`.
Use a fixed color only where no theme var fits. This is the strongly preferred fix: theme vars
follow the light and dark themes and any re-tint, and Material colors do not.

As a last resort, add `sass-material-colors` to your app's own dependencies and define the functions
you use. Treat this as a stopgap. Those colors will not match the Hoist themes.

### 7. Rename Input Box Variables

Skip this step if your app CSS sets or reads none of the `--xh-form-field-*` variables below.

The variables that draw an input's edge style the input, not `FormField`, so Hoist renamed them to
`--xh-input-*`. Each is named for the color or width an app sets. Hoist draws the edge as an inset
box-shadow, and the `-box-shadow` vars compose it from those colors and widths. The old names are
gone, with no aliases. Run the codemod from `client-app` to rename them:

```bash
node node_modules/@xh/hoist/docs/codemod/v92/codemod-css-vars.mjs src
```

It renames each variable in stylesheets and code. It lists a name built with SCSS interpolation and
each Markdown line that names an old variable. Pass `--dry` to see the report without writing.

| v91 | v92 |
|-----|-----|
| `--xh-form-field-box-shadow` | `--xh-input-box-shadow` |
| `--xh-form-field-box-shadow-color-top` | `--xh-input-border-color` |
| `--xh-form-field-box-shadow-color-bottom` | `--xh-input-border-color` |
| `--xh-form-field-focused-border-color` | `--xh-input-focused-border-color` |
| `--xh-form-field-focused-box-shadow` | `--xh-input-focused-box-shadow` |
| `--xh-form-field-invalid-border` | `--xh-input-invalid-border` |
| `--xh-form-field-invalid-border-color` | `--xh-input-invalid-border-color` |
| `--xh-form-field-invalid-border-width` | `--xh-input-invalid-border-width` |
| `--xh-form-field-invalid-box-shadow` | `--xh-input-invalid-box-shadow` |
| `--xh-form-field-warning-border` | `--xh-input-warning-border` |
| `--xh-form-field-warning-border-color` | `--xh-input-warning-border-color` |
| `--xh-form-field-warning-border-width` | `--xh-input-warning-border-width` |
| `--xh-form-field-warning-box-shadow` | `--xh-input-warning-box-shadow` |
| `--xh-form-field-info-border` | `--xh-input-info-border` |
| `--xh-form-field-info-border-color` | `--xh-input-info-border-color` |
| `--xh-form-field-info-border-width` | `--xh-input-info-border-width` |
| `--xh-form-field-info-box-shadow` | `--xh-input-info-box-shadow` |

The input edge draws in one color, so the `-top` and `-bottom` colors merge into
`--xh-input-border-color`. The codemod keeps one declaration where a rule set both to the same
value, and lists a rule that set them to different values.

New variables set the parts of the edge that were fixed before: `--xh-input-border-width`,
`--xh-input-hover-border-color` and `--xh-input-focused-border-width`. The validation widths
default to `--xh-input-border-width`.

The `FormField` label, message and layout variables keep their names, as do the validation
message colors, such as `--xh-form-field-invalid-text-color`.

Before:

```scss
body.xh-app {
  --xh-form-field-box-shadow-color-top: #b0b8c0;
  --xh-form-field-box-shadow-color-bottom: #b0b8c0;
  --xh-form-field-focused-border-color: var(--xh-orange);
}
```

After:

```scss
body.xh-app {
  --xh-input-border-color: #b0b8c0;
  --xh-input-focused-border-color: var(--xh-orange);
}
```

### 8. Check the UI

Button styles come from one stylesheet for both platforms, built on CSS variables. Tune buttons
with `--xh-button-height`, `--xh-button-padding`, `--xh-button-minimal-padding` and
`--xh-button-font-feature-settings`. `--xh-icon-gap` sets the space between a button's icon and
text, and the same space in inputs. Buttons now take the app's `--xh-font-feature-settings`, as
inputs do.

Hoist's button rules now use single classes, so app CSS that styles a button applies as written.
Some Hoist component styles that the old rules outranked also apply now: larger `PinPad` keys,
muted `CodeInput` toolbar buttons, tighter `DateRangePicker` step buttons, smaller action buttons
in compact `Banner`s and a narrower mobile `TextInput` clear button.
A rule that sets a button's `background-color` now also overrides Hoist's hover and press
backgrounds, which used to outrank it. To keep a hover or press look, style it in the same rule:

```scss
.my-chip.xh-button {
  background-color: var(--my-chip-bg);

  &.xh-button--enabled:hover {
    background-color: var(--my-chip-bg-hover);
  }

  &.xh-button--enabled:active {
    background-color: var(--my-chip-bg-pressed);
  }
}
```

Picker, IconPicker, DateRangePicker and GroupingChooser draw their trigger as an input with one
shared modifier, `xh-button--as-input`. Set its hover and open fills with `--xh-input-hover-bg` and
`--xh-input-active-bg`. These triggers now show the input hover edge, keep their fill while open,
and color their edge and icons by intent. App CSS that used `!important` to restyle one of them
may no longer need it.

`IconPicker.compact` is removed and `Picker.compact` is deprecated. Use `size: 'compact'` on either.
A trigger's font now follows its parent, as other inputs do, in place of a fixed 13px.

Desktop `TextInput` and `NumberInput` draw their box on `.xh-input-group`, the element that holds
the native input and any icons or buttons at its edges. The native input inside is transparent.
Their `style` prop now applies to the component's root, as in other Hoist components, not to the
native input. Use `textAlign` to align the text, and app CSS on `.xh-input-group__input` for other
text styles. Move app CSS that styles the box from the input to
the group:

```scss
// Before
.my-form .xh-input-group__input {
  border-radius: 0;
  height: 36px;
}

// After
.my-form .xh-input-group {
  --xh-input-height: 36px;
  border-radius: 0;
}
```

Mobile `TextInput`, `NumberInput`, `TextArea`, `SearchInput`, `DateInput` and `Select` draw the
same input box, with an inset shadow edge in place of the 1px border. Remove app CSS that adds a
border to these inputs, or the edge shows twice. Style the box on `.xh-input-group`. On both
platforms, `TextArea` renders a root `.xh-text-area`, which takes its layout props, around a
`textarea.xh-text-area__input`, which draws the box. Mobile used `xh-textarea`:

```scss
// Before
.my-notes .xh-textarea textarea {
  padding: 12px;
}

// After
.my-notes .xh-text-area__input {
  padding: 12px;
}
```

Other mobile text input changes:

- The inner element classes are gone: `xh-text-input__input`, `__left-icon` and `__clear-button`,
  `xh-number-input__input`, `xh-search-input__input` and `__icon`, and DateInput's
  `__clear-button`. Style `.xh-input-group__input` and the `.xh-input-group__left-element` and
  `__right-element` edges instead.
- `SearchInput` reports and commits `null` for a cleared or whitespace-only entry, not `''`. Check
  handlers that call string methods on its value.
- The `style` prop applies to the component's root, which now wraps the input box. It no longer
  reaches the box itself. Size the box with layout props such as `height`, and style it with CSS
  on `.xh-input-group`. `style.width` now applies, unless a `width` prop is set.
- `NumberInput` and `SearchInput` fill their parent's width by default, as `TextInput` does. Set
  `width` to size one to its content.
- `NumberInput` blocks keys that cannot appear in a number, `SearchInput` shows a clear button by
  default, and `TextArea` commits on Enter.

`Checkbox`, `SwitchInput` and `RadioInput` are shared too, and mobile gains `RadioInput`. Mobile
`Checkbox` and `SwitchInput` render the desktop markup, a `label.xh-control` with an
`.xh-control__indicator`. Move app CSS from their old `__input`, `__checkmark`, `__toggle` and
`__handle` classes, or set the `--xh-control-*` and `--xh-switch-*` vars:

```scss
// Before
.my-form .xh-check-box__checkmark {
  width: 24px;
  height: 24px;
}

// After
.my-form {
  --xh-control-indicator-size: 24px;
}
```

Hoist's control rules no longer use `!important` or long selectors, except in intent panel
headers, so app CSS that styles `.xh-control__indicator` now applies as written. Check that it
still looks right. These vars size and color the controls:

- `--xh-control-indicator-size`, `--xh-control-indicator-margin-top` and `--xh-control-label-gap`
- `--xh-checkbox-border-radius`
- `--xh-switch-track-width`, `--xh-switch-track-height`, `--xh-switch-knob-size`,
  `--xh-switch-track-box-shadow` and `--xh-switch-knob-box-shadow`
- `--xh-control-checked-bg`, the checked fill. Mobile reads `--xh-accent-color` for it.

Mobile checkboxes and switches take the desktop check mark, disabled and pressed fills, and
validation ring, at mobile sizes. A disabled mobile input keeps its fill and fades its value
through `--xh-input-disabled-bg` and `--xh-input-disabled-text-color`.

Inputs take their width from CSS, on both platforms. Text inputs, `NumberInput`, `TextArea`,
`Select`, `Picker`, `IconPicker`, `DateInput`, `Slider` and `CodeInput` used fixed desktop widths
of 140px to 300px outside a form. Now an input fills a parent that stacks it, such as a block, a
vbox or a `FormField`.

In a row, such as an `hbox`, a toolbar or a panel header, an input takes its natural width,
`--xh-input-natural-width`. It is 160px on desktop and 200px on mobile. An input also takes that
width in a parent that sizes to its content. `DateInput`'s natural width fits its date format, and
a `Picker` or `IconPicker` in a toolbar or panel header sizes to its content. An explicit `width`
or `flex` prop still wins. Check these cases:

- On desktop, an input outside a form and outside a row, such as in a panel body, now fills its
  parent. Give it a `width` to keep it narrower.
- A desktop `DateInput` takes its natural width, which fits its date format, in any parent,
  including a `FormField`. Set `width: '100%'` or `flex` to make it fill. A mobile `DateInput`
  fills its parent. On any input, `width: 'fit-content'` keeps it at its natural width where it
  would fill.
- An `IconPicker` takes its natural width in a `FormField` or other parent that stacks it, and
  sizes to its content in a toolbar or panel header. Set `width: '100%'` or `flex` to make it fill.
- A desktop `DateInput` with a custom `formatString` keeps the natural width of the default
  format. Set a `width` when the custom format is longer or shorter, for example
  `width: '14em'` for `YYYY-MM-DD h:mm a`.
- On desktop, an input in a row drops from 200px to 160px, or to 140px in a compact toolbar or
  header. A `TextArea` or `CodeInput` in a row drops from 300px to 160px. Give an input a `width`
  to keep it wider. A `Picker` in a toolbar drops from 160px to its content width, and its menu
  stays at least as wide as the trigger.
- On mobile, an input in a row takes 200px, in place of its content width. Use `flex: 1` to fill
  the row.
- An input's layout props and `style` apply to its root, the element that holds the box. App CSS
  that sizes `.xh-input-group`, the native input, or a Picker's trigger button must size the root
  instead. `Select`, `Slider` and `CodeInput` now take `style` too.
- `Picker` and `IconPicker` apply `style` to the root, not the trigger. Style the trigger with
  `buttonProps`. `TextArea` applies `style` to its root, not the `<textarea>`. Style the text with
  app CSS on `.xh-text-area__input`.
- Controls that size to their content, such as `SegmentedControl` and `ButtonGroupInput`, no
  longer stretch to fill a `FormField` in a toolbar. Give the control `flex: 1` to fill it.
- `FormField` no longer rewrites its input's `width`, `flex` and `height`. The input fills the field
  from CSS, and a `width` on the input sizes it within the field. A `TextArea` or `CodeInput` grows
  to fill a field taller than its own height.
- `width: null` and `width: '100%'` on an input still work, but most are no longer needed. Remove
  app CSS such as `.xh-text-input { width: 100% !important; }`.
- A `Toolbar` never shrinks its items. If a compact toolbar overflows, give an input a smaller
  `width`, or `flex` with a `maxWidth`. The compact font grows from 10.4px to 11.7px in v92, so a
  tight compact toolbar can now overflow.
- In other rows, an input shrinks only when it is the row's flex item. A plain `div` or `span`
  around it cannot shrink below the input's natural width, so a button or icon beside it is
  pushed out of the row. Make the input the flex item, or give the wrapper `minWidth: 0`. A Hoist
  `box`, `hbox` or `vbox` wrapper is safe. Removing `width: '100%'` from an input inside a plain
  flex wrapper causes this.

```typescript
// An input in a row takes its natural width, 160px on desktop. Give it flex: 1 to fill the row.
toolbar(select({bind: 'region', options}), textInput({bind: 'query', flex: 1}));

// An input in a panel body fills it. Give it a width to keep it narrower.
panel(numberInput({bind: 'qty', width: 100}));
```

Validation and disabled states look the same on the text inputs, selects, trigger inputs and
checkbox, switch and radio controls, on both platforms:

- An invalid, warning or info input draws a single inset edge in the state color, in place of a
  1px border. The field keeps its size, and its focus ring takes the state color. App CSS that set
  a validation `border` on an input should set the `--xh-input-invalid-border-color` and
  `--xh-input-invalid-border-width` vars, or their `warning` and `info` versions, instead.
- A disabled input takes `--xh-input-disabled-bg` and `--xh-input-disabled-text-color`. Mobile
  inputs used to fade their value, and the Picker, IconPicker, DateRangePicker and GroupingChooser
  triggers used to fade as a whole. Mobile no longer sets its own values for these vars.
- `Picker` and `IconPicker` now show validation states, as other inputs do.

`SegmentedControl`, `ButtonGroupInput`, `Slider`, `CodeInput` and `IntentInput` keep their own
validation and disabled looks for now.

Desktop inputs take a `size` of `compact`, `standard` or `large`. The text inputs, `NumberInput`,
`TextArea`, the controls, `Select`, `DateInput`, `Picker`, `IconPicker`, `DateRangePicker`,
`GroupingChooser`, `GridFindField`, `SegmentedControl` and `IntentInput` take it.
`ButtonGroupInput` and `CheckboxButton` draw Buttons, which size the same way. Popovers and dialogs
keep their inputs and buttons standard. Mobile inputs have one size and ignore `size`.

Compact toolbars and compact panel headers now size the buttons and inputs in them, through
context. A compact item is 24px tall, with the compact font, `--xh-font-size-compact` (0.9 x the
base font, 11.7px on desktop). A compact toolbar is 28px tall, as a compact panel header is. A
Button takes the first size it finds: its `ButtonGroup`'s size, its own `size`, the row's size,
then `Button.defaults.size`. An input takes its own `size`, then the row's size. Check these
cases:

- The compact toolbar no longer styles the buttons and inputs in it. App CSS that targets
  `.xh-toolbar--compact .xh-input`, `.xh-toolbar--compact .xh-button` or the inner classes there
  should set the compact tokens on `body.xh-app`, as shown below, or give the component its own
  `size`.
- Compact toolbars grow from 24px to 28px, and their items from 20px to 24px. Their text and
  icons grow from 10.4px to 11.7px.
- Buttons and inputs in a compact panel header are compact, 24px tall, and fit the 28px bar. So
  are the buttons in a compact `Dock` header. `DashCanvas` widgets take the standard compact
  header, 28px tall, in place of their own 24px header with a 12px title.
- Compact and large `Button`s use fixed fonts, `--xh-font-size-compact` and
  `--xh-font-size-large`, not 0.9em or 1.2em of their parent's font.
- `SegmentedControl` and `IntentInput` take `size`. Their `compact` flag is deprecated, in favor
  of `size: 'compact'`. A `SegmentedControl` is the input height at its size, and its options take
  the control's font, in place of a fixed 14px. Its `xh-segmented-control--compact` and
  `xh-intent-input--compact` classes are gone. Style `.xh-input--compact` instead.
- A `Picker`, `IconPicker`, `DateRangePicker` or `GroupingChooser` drawn as a button, with
  `styleButtonAsInput: false`, is a compact button in a compact row.
- The desktop login form draws its inputs and button at `size: 'large'`, 38px tall.

Remove sizes that an app set by hand to fit a component to a compact row. This is likely rare. Look
for `compact: true` on a `Picker`, `SegmentedControl` or `IntentInput`, or `size: 'compact'` on a
`Picker`, `IconPicker`, `DateRangePicker`, `GroupingChooser` or `Button`, inside `toolbar({compact:
true})` or a panel with `compactHeader: true`. An explicit size still wins, so one left in place is
harmless but redundant.

```typescript
// Before
toolbar({compact: true, children: [picker({bind: 'region', options, compact: true})]});

// After
toolbar({compact: true, children: [picker({bind: 'region', options})]});
```

```scss
// Before
.my-app .xh-toolbar--compact .xh-input {
  --xh-input-height: 22px;
}

// After
body.xh-app {
  --xh-button-compact-height: 22px;
}
```

To tune compact density, set the compact item height and the compact font scale on `body.xh-app`.
Compact buttons, inputs, toolbars and panel headers all derive from these two tokens. Set them on
`body.xh-app`, because the derived tokens resolve on `body`, so an override on a lower element
reaches only the buttons. This tunes the compact components within a standard app. It does not
change the app-wide density.

```scss
body.xh-app {
  --xh-button-compact-height: 22px;
  --xh-font-size-compact-mult: 0.85;
}
```

Start the app in development mode and review it in both light and dark themes, and on mobile if
applicable. Check the popovers, menus, dialogs, tooltips and toasts your app opens.

## Verification Checklist

After completing all steps:

- [ ] `pnpm install` / `yarn install` / `npm install` completes without errors.
- [ ] `pnpm lint` / `yarn lint` / `npm run lint` passes.
- [ ] No imports from `@xh/hoist/kit/blueprint`, `@blueprintjs/core` or
  `@xh/hoist/mobile/cmp/popover` remain (Step 2).
- [ ] Test automation that found buttons by title still finds them (Step 2).
- [ ] The Blueprint class codemod report has been reviewed, and the app loads in development mode
  without the warning about Blueprint classes or variables (Step 3).
- [ ] No imports of shared buttons from the platform button or menu packages remain, and no
  mobile `menuButton` passes a menu `title` (Step 4).
- [ ] App CSS sets no `--xh-intent-*-h`, `-s` or `-l*` variable (Step 5).
- [ ] App SCSS compiles with no call to `mc()`, `mc-muted()` or `mc-trans()` (Step 6).
- [ ] App CSS and code name no `--xh-form-field-*` input box variable, and the input box
  codemod report has been reviewed (Step 7).

## Reference

- [Toolbox on GitHub](https://github.com/xh/toolbox) - canonical example of a Hoist app.
- [`codemod-bp6-classes.mjs`](../codemod/v92/codemod-bp6-classes.mjs) - the Blueprint class
  codemod.
- [`codemod-css-vars.mjs`](../codemod/v92/codemod-css-vars.mjs) - the input box variable codemod.
- [`cmp/popover/README.md`](../../cmp/popover/README.md) - Hoist's `Popover` and `Tooltip`.
