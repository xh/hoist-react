# Hoist React v92 Upgrade Notes

> **From:** v91.x → v92.0.0 | **Released:** 2026-12-08 | **Difficulty:** 🟠 MEDIUM

## Overview

Hoist React v92 removes Blueprint. Hoist's desktop components render their own markup and behavior,
built on Floating UI for popovers and tooltips, and Hoist no longer loads Blueprint's stylesheet.
Desktop overlays and controls look and behave as before, with keyboard and focus improvements.
v92 also rebuilds Hoist's inputs on one input box, one width model and one size system, shared by
desktop and mobile.

Apply the steps in order. Steps 1 to 3 fix imports and TypeScript errors, with a codemod for the
imports. Steps 4 and 5 run codemods. Steps 6 to 8 update app CSS and props. Step 9 replaces the
removed drag-and-drop kit. Step 10 lists what to check in the running app. Step 11 is optional,
and moves grid column renderers to faster named formats.

- **Blueprint removed (required if your app imports from `@xh/hoist/kit/blueprint`)** - see Step 2.
  Replace each Blueprint import with Hoist's equivalent component.
- **Shared buttons and inputs moved (required)** - see Step 3. `Button`, `MenuButton` and other
  buttons used on both platforms now import from `@xh/hoist/cmp/button`. Shared inputs, such as
  `TextInput` and `Checkbox`, import from `@xh/hoist/cmp/input`. Blueprint-only button props, such
  as `small` and `fill`, are gone.
- **Mobile dialog replaced (required if your mobile app imports `@xh/hoist/mobile/cmp/dialog`)** -
  see Step 3. Use the shared `dialog` from `@xh/hoist/cmp/dialog`, which takes other props.
- **Blueprint class names removed (required if your app CSS targets `bp6-*` classes)** - see
  Step 4. A codemod renames them to Hoist's `xh-*` classes.
- **Input box variables renamed (required if your app CSS sets or reads them)** - see Step 5. The
  `--xh-form-field-*` vars that draw an input's edge are now `--xh-input-*`. A codemod renames them.
- **Intent color variables changed (required if your app CSS sets `--xh-intent-*-h/-s/-l*`)** - see
  Step 6. Set one fill color for each intent.
- **Material color functions removed (required if your app SCSS calls `mc()`)** - see Step 7.
- **Input CSS and props changed (required if your app styles inputs or sizes them by hand)** - see
  Step 8. Remove sizes set by hand to fit a compact row, move CSS off removed classes, and style
  each input on its root or its box.
- **FormField label class renamed (required if your app CSS targets `xh-form-field--inline`)** -
  see Step 8. `FormField.labelSide` replaces the deprecated `inline` prop.
- **`kit/react-beautiful-dnd` removed (required if your app imports it)** - see Step 9. Hoist no
  longer installs `@hello-pangea/dnd`. Use the new `SortableList` for a reorderable list, or
  `@xh/hoist/kit/dnd-kit` for custom drag-and-drop. `DynamicTabSwitcherModel.moveTab()` replaces
  `onDragEnd()`.
- **Font scale variables removed (required if your app CSS sets an `--xh-font-size-*-mult`
  variable)** - see Step 10. Set the size itself.

The most significant impacts are:

- **Imports from `@xh/hoist/kit/blueprint` fail to build.** The package is gone. Blueprint
  components an app imports directly from `@blueprintjs/core` also need replacing.
- **Desktop button tooltips are no longer native `title` attributes.** Test automation that finds
  buttons by title no longer matches buttons that set `tooltip`.
- **Inputs fill a parent that stacks them, on desktop as on mobile.** In a row, such as an `hbox`
  or a toolbar, an input takes a natural width, 160px on desktop. An input in a panel body now
  fills it. See Step 10.
- **Compact toolbars and headers size their buttons and inputs.** Compact items are 24px, in a
  28px bar. App CSS that sized buttons or inputs in a compact toolbar should set the compact tokens
  instead. See Step 8.
- **App CSS that targets `bp6-*` classes or reads `--bp-*` variables no longer applies.** Hoist
  renders neither, and logs a development-mode warning naming any left in a stylesheet.
- **Desktop grids and toolbars are denser.** Grid rows are 2px to 4px shorter, a standard grid
  header lines up with a compact bar, and a standard toolbar is 38px, down from 41px. Step 10
  lists the new sizes. Review app overrides of the old ones, and remove those that repeat or
  barely change a default.

## Prerequisites

Before starting, ensure:

- [ ] Running hoist-react v91.x. An app upgrading from an earlier version should complete the
  prior upgrade notes first.
- [ ] **Node.js >= 22.18**, locally and in CI - required by `@xh/hoist-dev-utils` 17.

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

dev-utils 17 has breaking changes of its own. It replaces the `startWithHoist` and `testWithHoist`
scripts, the `inlineHoist` option and Gradle's `runHoistInline` flag with one file of local
checkouts, `xh-checkouts.local.json`. Follow the
[dev-utils v17 upgrade notes](https://github.com/xh/hoist-dev-utils/blob/develop/docs/upgrade-notes/v17-upgrade-notes.md)
to update the app's scripts, Rsbuild config and Gradle build.

Then run `pnpm install`, `yarn install`, or `npm install`.

### 2. Replace Blueprint Imports

Hoist no longer uses Blueprint. Its desktop components render their own markup and behavior,
`@xh/hoist/kit/blueprint` is gone, and `@blueprintjs/core` is no longer a dependency of Hoist. Find
the imports to change:

```bash
grep -rn "@xh/hoist/kit/blueprint\|@blueprintjs\|@xh/hoist/mobile/cmp/popover" src
```

Run the import codemod from `client-app`. It also moves the shared buttons and inputs of Step 3:

```bash
node node_modules/@xh/hoist/docs/codemod/v92/codemod-imports.mjs src
```

It moves each name that kept its API to its new package: `dialog`, `popover`,
`tooltip`, `callout`, `useHotkeys`, `HotkeyConfig` and `showContextMenu`. It splits an import that
also names something else. It lists, with file and line, each import it leaves for you: a
Blueprint name with no Hoist component of the same name, such as `menuItem`, and each import from
`@blueprintjs/*`. Pass `--dry` to see the report without writing. Run the app's formatter
afterwards.

Mobile apps import `popover` from `@xh/hoist/cmp/popover` in place of the removed
`@xh/hoist/mobile/cmp/popover`. Replace each Blueprint component, whether from
`@xh/hoist/kit/blueprint` or `@blueprintjs/core`, with Hoist's equivalent:

| Was (Blueprint) | Now |
|---|---|
| `dialog`, `Dialog` | `dialog` from `@xh/hoist/cmp/dialog`. It also takes layout props, so `width` can replace `style: {width}`. See the dialog height note below |
| `dialogBody` | A `panel` inside the dialog, with `contentBoxProps: {padding: true}`. Set `scrollable: true` when the content can be tall |
| `dialogFooter`, `dialogFooterActions` | The `bbar` of the panel inside the dialog, with `filler()` before the buttons |
| `drawer`, `Drawer` | `drawer` from `@xh/hoist/cmp/drawer`, on desktop or mobile. `side` replaces `position` and defaults to `'left'`, not `'right'`. `size` takes pixels or a CSS length. Drop `transitionName` and `transitionDuration`, and set `animate: true` for a slide |
| `popover`, `Popover` | The same names from `@xh/hoist/cmp/popover` |
| `tooltip`, `Tooltip` | The same names from `@xh/hoist/cmp/tooltip` |
| `menuItem`, `menuDivider` | A `MenuItem` config, and `'-'` or `{heading}` for a divider. Map `onClick` to `actionFn`, `labelElement` to `rightElement`, `shouldDismissPopover: false` to `keepMenuOpen: true`, and a `data-testid` attribute to `testId`. `href` and `target` keep their names |
| `MenuItemProps` | `MenuItem` from `@xh/hoist/core` |
| `menu` | `menu` from `@xh/hoist/desktop/cmp/menu` or `menuButton` from `@xh/hoist/cmp/button`, with `MenuItem` configs |
| `showContextMenu` | `showContextMenu` from `@xh/hoist/desktop/cmp/contextmenu`, with the same arguments. To add a right-click menu to a component, `useContextMenu` from `@xh/hoist/desktop/hooks`, or `PanelProps.contextMenu` |
| `useHotkeys`, `HotkeyConfig` | The same names from `@xh/hoist/desktop/hooks` |
| `OverlayToaster` | `XH.toast()` |
| `alert` | `XH.message()`, `XH.alert()` or `XH.confirm()` |
| `callout` | `callout` from `@xh/hoist/cmp/callout` |
| `bpCard` | `card` from `@xh/hoist/cmp/card` |
| `switchControl` | `switchInput` from `@xh/hoist/cmp/input` |
| `radio`, `radioGroup` | `radioInput` from `@xh/hoist/cmp/input` |
| `textArea` | `textArea` from `@xh/hoist/cmp/input` |
| `rangeSlider` | `slider` from `@xh/hoist/desktop/cmp/input`, with a two-number array as its value |
| `tag` | `chip` from `@xh/hoist/cmp/chip`. For tags in a grid cell, `tagsRenderer` from `@xh/hoist/cmp/grid` |
| `button`, `checkbox`, `inputGroup`, `numericInput`, `slider` and other controls | Hoist's components in `@xh/hoist/cmp/button`, `@xh/hoist/cmp/input` and `@xh/hoist/desktop/cmp/input`. Step 3 maps Blueprint-only button props |
| `tabs`, `tab` | `tabContainer` with a `TabContainerModel`, from `@xh/hoist/cmp/tab`. For a switch with no tabs, `segmentedControl` or `buttonGroupInput` from `@xh/hoist/desktop/cmp/input` |
| `bpSegmentedControl` | `segmentedControl` from `@xh/hoist/desktop/cmp/input` |
| `formGroup`, `label` | `formField` from `@xh/hoist/desktop/cmp/form`, in a `form` from `@xh/hoist/cmp/form`. For a plain label, `label` from `@xh/hoist/cmp/layout` |
| `buttonGroup`, `controlGroup` | `buttonGroup` from `@xh/hoist/cmp/button`, or an `hbox` from `@xh/hoist/cmp/layout` |
| `navbar`, `navbarGroup`, `navbarHeading`, `navbarDivider` | `toolbar` from `@xh/hoist/desktop/cmp/toolbar`, with `'-'` in its items for a divider |
| `tagInput` | `select` from `@xh/hoist/cmp/input`, with `enableMulti: true` |
| `fileInput` | `fileChooser` from `@xh/hoist/desktop/cmp/filechooser` |
| `hotkey`, `hotkeys` | `useHotkeys` from `@xh/hoist/desktop/hooks` |
| `tree`, `overlay`, `editableText`, `overflowList`, `text` | No direct equivalent. Use a `grid` whose `GridModel` sets `treeMode`, a `dialog`, a `textInput`, a toolbar's automatic overflow, or plain markup |
| `Position.BOTTOM_LEFT` and other `Position` values | The string, e.g. `'bottom-left'`, typed as `PopoverPosition` from `@xh/hoist/cmp/popover` |
| `PopoverInteractionKind.HOVER` and other kinds | The string, e.g. `'hover'` |
| `Classes.*` | Your own class name - Hoist styles none of Blueprint's classes, see Step 4 |

Before:

```typescript
import {dialog, tooltip} from '@xh/hoist/kit/blueprint';

dialog({title: 'Edit', isOpen: model.isOpen, onClose: () => model.close(), children: form()});
tooltip({content: 'Refresh now', position: 'bottom', children: button({icon: Icon.refresh()})});
```

After:

```typescript
import {dialog} from '@xh/hoist/cmp/dialog';
import {tooltip} from '@xh/hoist/cmp/tooltip';

dialog({title: 'Edit', isOpen: model.isOpen, onClose: () => model.close(), children: form()});
tooltip({content: 'Refresh now', position: 'bottom', children: button({icon: Icon.refresh()})});

// Or, for a desktop button, pass the tooltip to the button itself
button({icon: Icon.refresh(), tooltip: {content: 'Refresh now', position: 'bottom'}});
```

A dialog is now at most the window height less a 32px margin above and below. Blueprint let a tall
dialog scroll as a whole. Content that does not scroll now clips on a short window. A common
pattern is to render a single `panel` as the dialog's content, with `scrollable: true` and the
buttons in its `bbar`. The panel shrinks to fit and keeps its `bbar` on screen. See the
[Dialog README](../../cmp/dialog/README.md).

Desktop `ButtonProps.tooltip` now shows a Hoist `Tooltip` rather than setting the native `title`.
Test automation that finds buttons by title (e.g. Playwright's `getByTitle`) no longer matches
buttons that set `tooltip` - set `title` on those buttons, or find them by `testId`.

A `Tooltip` stays open while the pointer moves onto it, so users can select or click its content.
Blueprint closed it as soon as the pointer left its target. It still closes once the pointer heads
anywhere else. To restore the old behavior, set `interactionKind: 'hover-target'`. A test that
hovers an element and then clicks a spot under its open tooltip can find the tooltip in the way.
Move the pointer elsewhere first, or set `interactionKind: 'hover-target'` on that tooltip.

A `MenuItem`'s `actionFn` runs a tick after the click, once the menu closes. Blueprint ran `onClick`
at once. A test that checks a menu item's effect right after clicking it should wait for the
effect, with a locator assertion or `expect.poll`.

The props carry over, except Blueprint-only ones. Hoist's `Dialog` always renders in a portal, so
drop `usePortal`. A `Tooltip` has no `targetProps` - set handlers and classes on its child instead.

`Popover`, `Tooltip` and every `popoverProps`, such as `MenuButtonProps.popoverProps`, take
`position`, not `placement`. A popover ignores a `placement` passed in loosely typed props, and
falls back to its default `'auto'`. That opens it on the side with the most room, which can cover
a tab bar. Find them:

```bash
grep -rn "placement" src
```

Rename each to `position`. Blueprint's `-start` and `-end` values become a named side:
`bottom-start` → `bottom-left`, `bottom-end` → `bottom-right`, `top-start` → `top-left`,
`top-end` → `top-right`, `left-start` → `left-top`, `left-end` → `left-bottom`, `right-start` →
`right-top` and `right-end` → `right-bottom`.

A popover no longer takes Popper.js `modifiers`, including in `MenuButtonProps.popoverProps`. Set
`offset` for the distance from the target:

```typescript
// Before
menuButton({popoverProps: {modifiers: {offset: {enabled: true, options: {offset: [0, 4]}}}}});

// After
menuButton({popoverProps: {offset: {mainAxis: 4}}});
```

The typecheck also rejects three more Blueprint-only props, on a component and in any
`popoverProps`:

- `portalClassName` on a popover or tooltip. Use `popoverClassName`. It lands on
  `xh-popover__content-wrapper`, not on the element that Hoist positions. Move a `z-index` or
  other rule for the popover layer to `xh-popover__floating`:

  ```scss
  // Before - Blueprint put `my-popover` on the portal
  .my-popover {
    z-index: 30;
  }

  // After - `popoverClassName: 'my-popover'`
  .xh-popover__floating:has(> .my-popover) {
    z-index: 30;
  }
  ```

- `enforceFocus` on a popover. Drop it. A Hoist popover does not trap focus.
- `fill` on a tooltip. Drop it. To make the target fill its parent, give the tooltip a `className`
  and set the width there.

Do not add `@blueprintjs/core` to an app to keep a Blueprint component. Move it onto Hoist's
nearest component, such as a tree-mode `Grid` for a `Tree` or a `textInput` for `EditableText`.

Builds with `@xh/hoist-dev-utils` may log `Could not resolve @blueprintjs/icons - Blueprint icon
stubs disabled`. With no Blueprint in the app, this is harmless.

A desktop `Mask` with `inline: false` renders in a Hoist portal, not a Blueprint overlay.

### 3. Move to the Shared Buttons, Inputs and Dialog

Buttons used on both platforms now live in `@xh/hoist/cmp/button`. The desktop and mobile button
and menu packages no longer export them, so their old imports fail to build. The import codemod of
Step 2 moves these imports, and those of the shared inputs below. After it runs, this grep finds
only the buttons that stay in the platform packages:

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

`TextInput`, `NumberInput`, `TextArea`, `SearchInput`, `Select`, `Checkbox`, `SwitchInput` and
`RadioInput` are shared the same way. Import them from `@xh/hoist/cmp/input`, with their `*Props`
types. The desktop and mobile input packages no longer export them. Mobile gains `RadioInput`, and
desktop gains `SearchInput`. Find them:

```bash
grep -rn "@xh/hoist/\(desktop\|mobile\)/cmp/input" src
```

Before:

```typescript
import {dateInput, select, textInput} from '@xh/hoist/desktop/cmp/input';
```

After:

```typescript
import {select, textInput} from '@xh/hoist/cmp/input';
import {dateInput} from '@xh/hoist/desktop/cmp/input';
```

The shared buttons and inputs read the app spec to pick their desktop or mobile parts. A unit
test that renders one without booting a test app fails with `Cannot read properties of null
(reading 'isMobileApp')`. Call `initTestAppAsync()` in `beforeAll` - see
[Unit Testing](../unit-testing.md).

Mobile `Select.title` is now `fullscreenTitle`, as it titles only the full-screen view of
`enableFullscreen`. `Select.fullScreenZIndex` is now `fullscreenZIndex`, to match. The app's
typecheck finds each prop to rename.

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

- Desktop `ButtonProps` and `ButtonGroupProps` no longer extend Blueprint's props, so a
  Blueprint-only prop fails to compile. The props types built on them reject it too, such as
  `MenuButtonProps`, `GroupingChooserProps` and `PickerProps.buttonProps`. Map each prop as the
  table below shows.
- Mobile `ButtonProps` extends `ButtonHTMLAttributes` and takes no model type by default, and
  mobile `ButtonGroupProps` extends `HTMLAttributes<HTMLDivElement>`, as on desktop.
- An interface that extends either one along with `HoistInputProps` must omit `onChange` from it,
  as `CheckboxButton` and `ButtonGroupInput` do.
- `Select.rsOptions` takes react-select's own props, as `ReactSelectProps` from
  `@xh/hoist/kit/react-select`. A misspelled option or a wrong value type is now a compile error.
  Custom components keep their own option types.

Find the Blueprint button props:

```bash
grep -rnE "\b(small|large|alignText|ellipsizeText|endIcon|textClassName|variant): |size: '(small|medium)'" src
```

The grep cannot tell a Button's `fill` from other `fill` props. The app's typecheck finds the rest.

| Was (Blueprint) | Now |
|---|---|
| `small: true`, `size: 'small'` | `size: 'compact'`. In a compact toolbar or panel header, drop it - see [Compact Props](#compact-props) in Step 8 |
| `large: true`, `size: 'large'` | `size: 'large'`, now 38px tall on desktop |
| `size: 'medium'` | Drop it. Buttons are `standard` by default |
| `fill: true` on a `Button` | `flex: 1` or `width: '100%'`. `ButtonGroup` keeps its own `fill` |
| `endIcon` | `rightIcon` |
| `variant: 'minimal'`, `variant: 'outlined'` | `minimal: true`, `outlined: true` |
| `alignText`, `ellipsizeText`, `textClassName` | Removed. Button text truncates with an ellipsis. Style `.xh-button__text` with app CSS |

#### Mobile Dialogs

`@xh/hoist/mobile/cmp/dialog` is gone. Mobile apps use the shared `dialog` from
`@xh/hoist/cmp/dialog`, the same component as desktop. Its props differ from the old mobile ones,
so the import codemod lists each use and does not rewrite it. Find them:

```bash
grep -rn "@xh/hoist/mobile/cmp/dialog" src
```

| Was (mobile `dialog`) | Now |
|---|---|
| `content` | `children`. Typically a `panel` from `@xh/hoist/mobile/cmp/panel`, with `contentBoxProps: {padding: true}` |
| `buttons` | The `bbar` of that panel |
| `onCancel` | `onClose` |
| `isCancelable: false` | Pass no `onClose` |
| `isOpen`, `icon`, `title` | Unchanged |

A titled dialog with an `onClose` now shows a close button in its header. Set
`isCloseButtonShown: false` to hide it.

Before:

```typescript
import {dialog} from '@xh/hoist/mobile/cmp/dialog';

dialog({
    isOpen: model.isOpen,
    title: 'Rename',
    content: textInput({bind: 'name'}),
    buttons: [cancelButton, saveButton],
    onCancel: () => model.close()
});
```

After:

```typescript
import {dialog} from '@xh/hoist/cmp/dialog';
import {panel} from '@xh/hoist/mobile/cmp/panel';

dialog({
    isOpen: model.isOpen,
    title: 'Rename',
    onClose: () => model.close(),
    children: panel({
        contentBoxProps: {padding: true},
        children: textInput({bind: 'name'}),
        bbar: [filler(), cancelButton, saveButton]
    })
});
```

A dialog is 500px wide at most, less a margin on each side. It is at most the window height less a
32px margin above and below. A panel inside shrinks to fit and keeps its `bbar` on screen. Set
`scrollable: true` on the panel when its content can be tall, or the content clips on a short
window. For a full-screen form on mobile, use `DialogPanel`. Its props do not change, but its
markup does. See the table below.

Mobile dialogs now render the shared markup. App CSS on the old classes needs new selectors:

| Was | Now |
|---|---|
| `xh-dialog` on the outer wrapper | `xh-dialog` is the card itself, and carries the dialog's `className` |
| `xh-dialog__mask` | `xh-dialog__backdrop` |
| `xh-dialog__frame` | `xh-dialog` |
| `xh-dialog__container` inside the card | `xh-dialog`. `xh-dialog__container` now centers the card in the window |
| `xh-dialog__title` | `xh-dialog__header` for the title bar. `xh-dialog__title` is the heading inside it |
| `xh-dialog__inner` | `xh-panel__content`, in the panel inside the dialog |
| `xh-dialog__toolbar` | The `xh-toolbar` of that panel's `bbar` |
| `xh-dialog-panel > xh-dialog__frame` | `xh-dialog.xh-dialog-panel`, the `DialogPanel` element itself |

The mobile dialog also has a new look, set by the `--xh-popup-*` vars. See Dialogs, Drawers and
Popovers in the styles README to change it.

#### Other TypeScript Changes

Element specs accept HTML data attributes, such as `div({'data-id': id})`. A variable inferred from
an element factory now rejects an element of another type, such as the one `useHotkeys` returns.
Type the variable as `ReactElement`:

```typescript
// Before
let ret = div({children});
ret = useHotkeys(ret, hotkeys);

// After
let ret: ReactElement = div({children});
ret = useHotkeys(ret, hotkeys);
```

The `cellClassRules` on a `TextRenderer` take ag-Grid's `CellClassParams`, as
`Column.cellClassRules` do. Code that calls a rule itself, such as a unit test, must pass
`CellClassParams`:

```typescript
// Before
cellClassRules['my-neg']({value: -5});

// After
cellClassRules['my-neg']({value: -5} as CellClassParams);
```

#### Button Styles

Button styles come from one stylesheet for both platforms, built on CSS variables. Tune buttons
with `--xh-button-height`, `--xh-button-padding`, `--xh-button-minimal-padding` and
`--xh-button-font-feature-settings`. The `--xh-button-compact-*` and `--xh-button-large-*` vars
tune the other sizes. `--xh-icon-gap` sets the space between a button's icon and text, and the
same space in inputs. Buttons now take the app's `--xh-font-feature-settings`, as inputs do.

Hoist's button rules now use single classes, so app CSS that styles a button applies as written.
Some Hoist component styles that the old rules outranked also apply now: larger `PinPad` keys,
muted `CodeInput` toolbar buttons, tighter `DateRangePicker` step buttons, smaller action buttons
in compact `Banner`s and a narrower mobile `TextInput` clear button.

A rule that sets a button's `background-color` now also overrides Hoist's hover and press
backgrounds, which used to outrank it. Find these rules. Step 4 renames `bp6-button` to
`xh-button`, so the grep matches both:

```bash
grep -rnE "(xh|bp6)-button" src --include=*.scss
```

To keep a hover or press look, style it in the same rule:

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

### 4. Rename Blueprint Class Names

Hoist's markup no longer carries Blueprint's `bp6-*` class names, and Hoist no longer ships
Blueprint's styles or its `--bp-*` CSS variables. App CSS that targets a `bp6-*` class, or reads a
`--bp-*` variable, no longer applies. Run the codemod from `client-app` to rename them:

```bash
node node_modules/@xh/hoist/docs/codemod/v92/codemod-bp6-classes.mjs src
```

It renames each component class with one Hoist equivalent, in stylesheets and in TypeScript class
strings, and renames Blueprint's generic modifiers (`bp6-minimal`, `bp6-active`, `bp6-intent-*` and
the like) where the same compound selector names the component, as `.bp6-button` or `.xh-button`.
A `bp6-heading` inside a dialog, drawer or menu header becomes that header's title class. It lists, with file and line, everything it leaves for you: a modifier nested under its component
(`&.bp6-active`), a class with more than one Hoist name, a class Hoist never renders, and each
`--bp-*` variable read. Pass `--dry` to see the report without writing.

In development mode, Hoist logs a console warning listing any `bp6-*` class or `--bp-*` variable
still used in a loaded stylesheet.

A selector that paired a Hoist class with a Blueprint one, such as `.xh-button.bp6-button` or
`.xh-dark.bp6-dark`, becomes `.xh-button.xh-button` or `.xh-dark.xh-dark`. The repeated class keeps
the selector's specificity, so it still outranks the rules it did before.

Blueprint's typography classes - `bp6-code`, `bp6-key`, `bp6-running-text`, `bp6-text-muted`
and the like - have no Hoist equivalent. Style that markup with your own classes. For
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
| `bp6-dialog-body` | None. Style the `.xh-panel__content` of the panel inside the dialog |  |
| `bp6-dialog-footer`, `bp6-dialog-footer-actions` | None. Style the `.xh-toolbar` that holds the buttons |  |
| `bp6-dialog-container` | `xh-dialog__container` |  |
| `bp6-drawer` | `xh-drawer` |  |
| `bp6-drawer-header` | `xh-drawer__header` |  |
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
| `bp6-overlay` | `xh-dialog__overlay` on a Dialog, `xh-drawer__overlay` on a Drawer | |
| `bp6-overlay-content` | `xh-dialog__container` on a Dialog, `xh-drawer__container` on a Drawer | |
| `bp6-overlay-backdrop` | `xh-dialog__backdrop` on a Dialog, `xh-drawer__backdrop` on a Drawer, `xh-popover__content-overlay` on a Popover | |
| `bp6-overlay-open` | nothing on the overlay itself, `xh-overlay-open` on the body | |
| `bp6-overlay-scroll-container` | `xh-dialog__overlay` | |
| `bp6-heading` | `xh-dialog__title` on a dialog title, `xh-drawer__title` on a drawer title, `xh-menu-header__title` on a menu heading. The codemod renames it inside a header | |
| `bp6-button` inside `bp6-segmented-control` | `xh-segmented-control__option` | `bp6-disabled` → `xh-segmented-control__option--disabled`. Blueprint's `bp6-minimal` marked an unselected option - Hoist marks the selected one with `xh-segmented-control__option--selected` |

The SegmentedControl option classes Hoist rendered before, on desktop and mobile, now follow the
same BEM names. The codemod renames these too:

| Was | Now |
|---|---|
| `xh-segmented-control-option` | `xh-segmented-control__option` |
| `xh-segmented-control-option--selected` | `xh-segmented-control__option--selected` |
| `xh-segmented-control-option--{intent}` | `xh-segmented-control__option--intent-{intent}` |
| `xh-segmented-control-option__label` | `xh-segmented-control__option-text` |

A SegmentedControl option no longer renders `xh-button`. The codemod maps a `bp6-button` to the
option class only under `bp6-segmented-control` or `xh-segmented-control`. Under a class of your
own, such as `.my-segmented .bp6-button`, it writes `xh-button`, which no longer matches an option.
The codemod lists each such rule when the class name contains `segmented`. Change those that style
an option to `xh-segmented-control__option`, and check rules under any other class you put on a
SegmentedControl.

Toolbar separators no longer carry `xh-toolbar__separator`. They render the shared `Separator` from
`@xh/hoist/cmp/layout`, as AppBar separators do. Restyle them with `.xh-toolbar .xh-separator`, or
with the `--xh-separator-*` variables. The codemod lists each use of the old class.

Recheck each layout rule the codemod moves onto `xh-popover__target-wrapper`. Apps often set
`display: block` or a width on `bp6-popover-target`, because layout props did not reach Blueprint's
target wrapper. Hoist lays out its own target wrappers, so the old rule now breaks layout. A
`display: block` on a DateInput's wrapper shrinks the input to 16px tall. Delete these rules, and
set layout props on the component. The codemod lists each rule it renames. If you ran it before
it did, find them:

```bash
grep -rn "xh-popover__target-wrapper" src --include=*.scss
```

`appBarSeparator` is deprecated. Put `'-'` in `AppBarProps.leftItems` or `rightItems`, as in a
Toolbar's items, or use `toolbarSep`.

### 5. Rename Input Box Variables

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

Check each renamed value, not only its name. The v91 edge colors were translucent, and the `-top`
and `-bottom` shadows layered on each other. `--xh-input-border-color` is one opaque edge color, so
replace a translucent v91 value with an opaque one. The focused edge is now 2px wide.

New variables set the parts of the edge that were fixed before: `--xh-input-border-width`,
`--xh-input-hover-border-color` and `--xh-input-focused-border-width`. The validation widths
default to `--xh-input-border-width`.

Set these vars on `body.xh-app`, as below. The `-box-shadow` vars compose their colors and widths
on `body`, so a color or width set on a lower element does not reach them.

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

### 6. Update Intent Color Overrides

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

### 7. Replace Material Color Functions

Skip this step if your app SCSS calls none of `mc()`, `mc-muted()` or `mc-trans()` and does not
import `sass-material-colors`.

Hoist no longer defines these functions or depends on `sass-material-colors`, so a call or an
import that relied on Hoist fails to compile.

Replace each call with a Hoist theme var, such as `var(--xh-blue)` or `var(--xh-text-color-muted)`.
Use a fixed color only where no theme var fits. This is the strongly preferred fix: theme vars
follow the light and dark themes and any re-tint, and Material colors do not.

As a last resort, add `sass-material-colors` to your app's own dependencies and define the functions
you use. Treat this as a stopgap. Those colors will not match the Hoist themes.

### 8. Update Input CSS and Props

Hoist's inputs now share one input box, one width model and one size system on both platforms.
Work through each item below. Run each grep from `client-app`. An item with no matches needs no
change.

#### Compact Props

Compact toolbars and compact panel and Dock headers now size the buttons and inputs in them, so an
app no longer sizes them by hand to fit. For each `compact` flag or compact size on a component,
apply one rule:

- In a compact toolbar or header, such as `toolbar({compact: true})` or a panel with
  `compactHeader: true`, drop it.
- Elsewhere, use `size: 'compact'`.

`IconPicker.compact` is removed, so it fails to compile. `compact` on `Picker`, `SegmentedControl`
and `IntentInput` is deprecated and still works. Step 3 maps a Button's `small` to
`size: 'compact'`. Find them:

```bash
grep -rnE "compact: true|size: 'compact'" src
```

The grep also matches the compact toolbar or panel itself, and other components' `compact` flags,
such as a Grid's. Change only the props of a button or input. An explicit size still wins over the
row, so one left in a compact row is harmless but redundant.

```typescript
// Before
toolbar({compact: true, children: [picker({bind: 'region', options, compact: true})]});

// After
toolbar({compact: true, children: [picker({bind: 'region', options})]});
```

#### Removed Classes

The mobile inputs now render the desktop markup, and an input's size class replaces its compact
modifier. These classes are gone:

| Was | Now |
|---|---|
| `xh-textarea`, the mobile TextArea | `xh-text-area` on the root, around a `textarea.xh-text-area__input` that draws the box |
| `xh-text-input__input`, `xh-number-input__input`, `xh-search-input__input` | `xh-input-group__input` |
| `xh-text-input__left-icon`, `xh-search-input__icon` | `xh-input-group__left-element` |
| `xh-text-input__clear-button`, mobile `xh-date-input__clear-button` | `xh-input-group__right-element` |
| `xh-check-box__input`, `__checkmark`, `xh-switch-input__input`, `__toggle`, `__handle` | `xh-control__indicator` in a `label.xh-control`, or the control vars below |
| `xh-segmented-control--compact`, `xh-intent-input--compact` | `xh-input--compact` |

Find them:

```bash
grep -rnE "xh-textarea([^-]|$)|xh-(check-box|switch-input|text-input|number-input|search-input)__|xh-date-input__clear-button|xh-(segmented-control|intent-input)--compact" src
```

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

Mobile `Checkbox` and `SwitchInput` render a `label.xh-control` with an `.xh-control__indicator`, as
desktop does. Move app CSS from their old classes to the indicator, or set these vars:

- `--xh-control-indicator-size`, `--xh-control-indicator-margin-top` and `--xh-control-label-gap`
- `--xh-checkbox-border-radius`
- `--xh-switch-track-width`, `--xh-switch-track-height`, `--xh-switch-knob-size`,
  `--xh-switch-track-box-shadow` and `--xh-switch-knob-box-shadow`
- `--xh-control-checked-bg`, the checked fill. Mobile reads `--xh-accent-color` for it.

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

#### Input Box and `style`

An input's layout props and `style` now apply to its root, on both platforms. The root is the one
element that takes the input's size. `Select`, `Slider` and `CodeInput` now take `style` too. The
box that draws the fill and edge is a separate element inside the root:

| Input | Box |
|---|---|
| `TextInput`, `NumberInput`, `SearchInput`, `DateInput` | `.xh-input-group`. The native `input.xh-input-group__input` inside it is transparent |
| `Select` | `.xh-select__control` |
| `TextArea` | `textarea.xh-text-area__input` |
| `Picker`, `IconPicker`, `DateRangePicker`, `GroupingChooser` | The trigger button, `.xh-button--as-input` |

Apply these rules to app CSS and props:

- Set height and width on the root, with layout props, or with `--xh-input-height` and
  `--xh-input-width` on the root or an ancestor. App CSS that sizes `.xh-input-group`, the native
  input, or a Picker's trigger button must size the root instead.
- Set the fill, edge, radius and box text on the box element above, or with the vars below.
- Desktop `TextInput` and `NumberInput` passed `style` to the native input. Align the text with
  the `textAlign` prop, and set other text styles with app CSS on `.xh-input-group__input`.
- `TextArea` applies `style` to its root, not the `<textarea>`. Style the text with app CSS on
  `.xh-text-area__input`.
- `Picker` and `IconPicker` apply `style` to the root, not the trigger. Style the trigger with
  `buttonProps`.
- On mobile, `style.width` now applies, unless a `width` prop is set.
- Mobile `TextInput`, `NumberInput`, `TextArea`, `SearchInput`, `DateInput` and `Select` draw the
  input box, with an inset shadow edge in place of the 1px border. Remove app CSS that adds a
  border to these inputs, or the edge shows twice.

Find the app CSS and props to check. The second grep finds only single-line calls, so also read
multi-line input calls that set `style`:

```bash
grep -rnE "xh-input-group|xh-text-area|xh-select__control|xh-(text|number|search|date)-input|xh-picker|xh-icon-picker" src --include=*.scss
grep -rnE "(textInput|numberInput|textArea|searchInput|dateInput|select|picker|iconPicker)\(\{.*style:" src
```

```scss
// Before
.my-form .xh-input-group__input {
  border-radius: 0;
  height: 36px;
}

// After
.my-form {
  --xh-input-height: 36px;
}

.my-form .xh-input-group {
  border-radius: 0;
}
```

These vars tune inputs. Set them on `body.xh-app` for the whole app, or on an ancestor for one
area:

- `--xh-input-height` - the box height, 30px on desktop and 36px on mobile.
- `--xh-input-width` - the root width, `auto` by default, so the input fills a parent that stacks
  it.
- `--xh-input-natural-width` - the width in a row, 160px on desktop and 200px on mobile.
- `--xh-input-padding-x` and `--xh-input-icon-inset` - the text inset and the edge icon inset.
- `--xh-input-bg` and `--xh-input-border-radius` - the fill and the corner radius.
- `--xh-input-compact-*` and `--xh-input-large-*` - the `-height`, `-font-size`, `-padding-x`,
  `-icon-inset`, `-icon-gap` and `-natural-width` of each desktop size. Large inputs are 38px tall.
  The natural width is 140px compact, 160px standard and 190px large.

#### Widths

Inputs take their width from CSS, so most widths an app set to make an input fill are no longer
needed. Find them:

```bash
grep -rnE "width: ?('100%'|null)" src
grep -rn "important" src --include=*.scss | grep -i width
```

The first grep also matches grid columns, `div` styles and `formField` props. Change only the
props of an input.

- Remove `width: '100%'` and `width: null` from inputs. Keep `width: '100%'` on a desktop
  `DateInput` or `IconPicker`. These take their natural width in any parent, and `width: '100%'`
  makes them fill.
- Keep `width: '100%'` on a `ButtonGroupInput` or `SegmentedControl`, on desktop and mobile. These
  size to their content, and `width: '100%'` makes them fill.
- Remove app CSS that forces an input to fill, such as `.xh-text-input { width: 100% !important; }`.
- Removing `width: '100%'` from an input inside a plain `div` in a row can push its neighbors out
  of the row. Step 10 gives the fix.

#### SearchInput Values

On mobile, `SearchInput` now reports and commits `null` for a cleared or whitespace-only entry, not
`''`. Find each one, and check handlers and bound fields that call string methods on its value:

```bash
grep -rn "searchInput(" src
```

#### Validation Borders

An invalid, warning or info input now draws an inset edge in the state color, not a border. App CSS
that set a validation `border` on an input now draws a second edge. Set the state vars instead:
`--xh-input-invalid-border-color` and `--xh-input-invalid-border-width`, or their `warning` and
`info` versions. Set them on `body.xh-app`. The edge composes them on `body`, so a value set on a
lower element does not reach it. Find these rules:

```bash
grep -rnE "(xh-input|xh-form-field)--(invalid|warning|info)" src
```

```scss
// Before
.xh-input.xh-input--invalid {
  border: 2px solid var(--xh-red);
}

// After
body.xh-app {
  --xh-input-invalid-border-color: var(--xh-red);
  --xh-input-invalid-border-width: 2px;
}
```

#### Compact Tokens

The compact toolbar no longer styles the buttons and inputs in it. App rules on
`.xh-toolbar--compact .xh-input`, `.xh-toolbar--compact .xh-button` or the inner classes there no
longer size anything. Rules on the compact toolbar itself still apply. The v91 compact toolbar vars
no longer size compact buttons and inputs either:

- `--xh-toolbar-compact-item-height` is read only by `Slider`.
- `--xh-toolbar-compact-min-size` and `--xh-title-compact-height` derive from
  `--xh-button-compact-height`, plus 4px.
- `--xh-toolbar-compact-font-size` sets the compact toolbar's own text, but not its buttons or
  inputs.

Move these var overrides and rules to two tokens, `--xh-button-compact-height` and
`--xh-font-size-compact`, or give one component its own `size`. Find them:

```bash
grep -rnE "toolbar-compact|title-compact|xh-toolbar--compact" src
```

```scss
// Before
body.xh-app {
  --xh-toolbar-compact-min-size: 26px;
  --xh-toolbar-compact-item-height: 22px;
}

.my-app .xh-toolbar--compact .xh-button {
  min-height: 22px;
}

// After
body.xh-app {
  --xh-button-compact-height: 22px;
  --xh-font-size-compact: 10px;
}
```

Compact item and bar heights, and the compact item font, derive from these two tokens. A compact
toolbar or panel header is 4px taller than its items. A compact panel header title takes
`--xh-title-compact-font-size`, which is the base font, not the compact font.

Set both tokens on `body.xh-app`, because the derived tokens resolve on `body`. On a lower element,
`--xh-font-size-compact` has no effect, and `--xh-button-compact-height` reaches only the
buttons under it. These tokens tune the compact components within a standard app. They do not
change the app-wide density.

#### FormField Labels

Desktop `FormField` takes a `labelSide` of `left` or `top`, as `PropertyTable` does. It replaces
`inline`, which is deprecated for removal in v94 and still works. Replace `inline: true` with
`labelSide: 'left'`, and `inline: false` with `labelSide: 'top'`. This applies to a field and to
`fieldDefaults`. Drop `inline: false` only if nothing above the field defaults its label to the
left. A form's `fieldDefaults` can do that, as those of Hoist's `OptionsDialog` do, and so does a
toolbar or panel header. Find them:

```bash
grep -rnE "inline: (true|false)" src
```

`RadioInput` and `SwitchInput` also take `inline`. Change only the props of a `FormField` or a
form's `fieldDefaults`.

```typescript
// Before
form({fieldDefaults: {inline: true, labelWidth: 120}, children: [...]});

// After
form({fieldDefaults: {labelSide: 'left', labelWidth: 120}, children: [...]});
```

The `xh-form-field--inline` class is gone. A field has `xh-form-field--label-left` or
`xh-form-field--label-top`. Find app CSS that names the old class:

```bash
grep -rn "xh-form-field--inline" src
```

A desktop `FormField` also takes a `size`, and follows the size of a compact toolbar or header. In
a toolbar or panel header, a field changes in these ways:

- It defaults to `labelSide: 'left'` and `minimal: true`. Set `minimal: false` to show validation
  messages beside the input, in place of a tooltip.
- Its label fits its text, in place of an 80px minimum width, with a gap before the input. An
  explicit `labelWidth` still wins.
- With `labelSide: 'top'`, the toolbar grows to fit the labels and lines up its other items with
  the inputs.

App CSS that set the gap, width or alignment of a toolbar field's label may no longer be needed.

### 9. Replace `@xh/hoist/kit/react-beautiful-dnd`

Find imports of the removed kit:

```bash
grep -rn "kit/react-beautiful-dnd\|@hello-pangea/dnd" client-app/src
```

**A single reorderable list** becomes a `SortableList`. You render each row, and the list supplies
the handle, the drag preview, the placeholder and keyboard reordering. It reports each completed
move once.

Before:

```typescript
import {dragDropContext, draggable, droppable} from '@xh/hoist/kit/react-beautiful-dnd';

dragDropContext({
    onDragEnd: result => {
        if (!result.destination) return;
        model.moveWidget(result.draggableId, result.destination.index);
    },
    children: droppable({
        droppableId: 'widgets',
        children: dndProps =>
            div({
                ref: dndProps.innerRef,
                children: [
                    ...model.widgets.map((w, idx) =>
                        draggable({
                            key: w.id,
                            draggableId: w.id,
                            index: idx,
                            children: dndProps =>
                                div({
                                    ref: dndProps.innerRef,
                                    ...dndProps.draggableProps,
                                    children: [
                                        div({...dndProps.dragHandleProps, children: Icon.grip()}),
                                        widgetRow({w})
                                    ]
                                })
                        })
                    ),
                    dndProps.placeholder
                ]
            })
    })
});
```

After:

```typescript
import {sortableList} from '@xh/hoist/cmp/sortablelist';

sortableList({
    value: model.widgets,
    getItemLabel: w => w.title,
    onChange: widgets => model.setWidgets(widgets),
    itemRenderer: w => widgetRow({w})
});
```

Pass the array as `value`, not `items`. Or bind it to a model property with `bind` - the list then
writes the new order through the property's setter. See the
[SortableList README](../../cmp/sortablelist/README.md).

**Two lists with drags between them** - such as "on your home" and "available" - use dnd-kit through
`@xh/hoist/kit/dnd-kit`: one `dragDropProvider`, and `useSortable` on each row with a `group` per
list. The provider applies Hoist's drag sensors and plugins by default, and the kit exports the
helpers `SortableList` uses, such as `DND_TRANSITION`, `moveItem` and `stopDragKeys`. Hoist's mobile
column chooser (`mobile/cmp/grid/impl/ColChooser.ts`) is a worked example.
Apply the live order in `onDragOver` and call `e.preventDefault()`, so React moves the rows - if
dnd-kit moves a row's DOM node to another list, React fails when it next updates that list.

#### `DynamicTabSwitcherModel.onDragEnd()`

`onDragEnd(result)` took a react-beautiful-dnd drop result. Call `moveTab(fromIndex, toIndex)`
instead:

```typescript
// Before
switcherModel.onDragEnd({source: {index: 0}, destination: {index: 2}});

// After
switcherModel.moveTab(0, 2);
```

#### GroupingChooser Classes

`GroupingChooser` lists its levels in a `SortableList`, which changes the classes inside it. Find
app CSS that styles the chooser, nested SCSS included:

```bash
grep -rn "xh-grouping-chooser" client-app/src
```

Three classes are gone:

- `xh-grouping-chooser__row--dragging`. Style the lifted row with the `--xh-sortable-list-drag-*`
  variables.
- `xh-grouping-chooser__row__grabber`. Each row uses the list's grip, `xh-sortable-list__handle`.
- `xh-grouping-chooser__add-control__icon`, desktop only. The Add level select shows its icon as a
  `leftIcon`.

The row background moved from `xh-grouping-chooser__row` to the list item,
`xh-sortable-list__item`. On desktop the spacing also moved. `xh-grouping-chooser__list` has a top
margin in place of its bottom margin, and `xh-grouping-chooser__add-control` has its own bottom
margin and background. Check app overrides of this spacing in the open editor, and remove those
that the new layout makes redundant.

### 10. Check the UI

Start the app in development mode. Review it in both light and dark themes, and on mobile if
applicable. Check the areas below, then the popovers, menus, dialogs, tooltips and toasts your app
opens.

#### Widths

Inputs take their width from CSS, on both platforms. Text inputs, `NumberInput`, `TextArea`,
`Select`, `Picker`, `IconPicker`, `DateInput`, `Slider` and `CodeInput` used fixed desktop widths
of 160px to 300px outside a form. Now an input fills a parent that stacks it, such as a block, a
vbox or a `FormField`.

In a row, such as an `hbox`, a toolbar or a panel header, an input takes its natural width. An
input also takes that width in a parent that sizes to its content. An explicit `width` or `flex`
prop still wins. Check these cases:

- On desktop, an input outside a form and outside a row, such as in a panel body, now fills its
  parent. Give it a `width` to keep it narrower.
- On desktop, an input in a row drops from 200px to 160px, or to 140px in a compact toolbar or
  header. A `TextArea` or `CodeInput` in a row drops from 300px to 160px. Give an input a `width`
  to keep it wider. A `Picker` in a toolbar drops from 160px to its content width, and its menu
  stays at least as wide as the trigger.
- A desktop `DateInput` takes a natural width that fits its date format and size, in any parent,
  including a `FormField`. Set `width: '100%'` or `flex` to make it fill. With a custom
  `formatString`, it keeps the natural width of the default format. Set a `width` when the custom
  format is longer or shorter, for example `width: '14em'` for `YYYY-MM-DD h:mm a`. A mobile
  `DateInput` fills its parent.
- An `IconPicker` takes its natural width in a `FormField` or other parent that stacks it, and
  sizes to its content in a toolbar or panel header. Set `width: '100%'` or `flex` to make it fill.
- On any input, `width: 'fit-content'` keeps it at its natural width where it would fill.
- On mobile, an input in a row takes 200px, in place of its content width. Use `flex: 1` to fill
  the row. Mobile `NumberInput` and `SearchInput` now fill their parent's width, as `TextInput`
  does.
- Controls that size to their content, such as `SegmentedControl` and `ButtonGroupInput`, no
  longer stretch to fill a `FormField` in a toolbar. Give the control `flex: 1` to fill it.
- `FormField` no longer rewrites its input's `width`, `flex` and `height`. The input fills the field
  from CSS, and a `width` on the input sizes it within the field. A `TextArea` or `CodeInput` grows
  to fill a field taller than its own height.
- A `Toolbar` never shrinks its items. If a compact toolbar overflows, give an input a smaller
  `width`, or `flex` with a `maxWidth`. The compact font grew, so a tight compact toolbar can now
  overflow.
- In other rows, an input shrinks only when it is the row's flex item. A plain `div` or `span`
  around it cannot shrink below the input's natural width, so a button or icon beside it is
  pushed out of the row. Make the input the flex item, or give the wrapper `minWidth: 0`. A Hoist
  `box`, `hbox` or `vbox` wrapper is safe.

```typescript
// An input in a row takes its natural width, 160px on desktop. Give it flex: 1 to fill the row.
toolbar(select({bind: 'region', options}), textInput({bind: 'query', flex: 1}));

// An input in a panel body fills it. Give it a width to keep it narrower.
panel(numberInput({bind: 'qty', width: 100}));
```

#### Sizes

Desktop inputs take a `size` of `compact`, `standard` or `large`. The text inputs, `NumberInput`,
`TextArea`, the controls, `Select`, `DateInput`, `Picker`, `IconPicker`, `DateRangePicker`,
`GroupingChooser`, `GridFindField`, `SegmentedControl` and `IntentInput` take it.
`ButtonGroupInput` and `CheckboxButton` draw Buttons, which size the same way. Mobile inputs have
one size and ignore `size`.

Compact toolbars, compact panel headers and compact Dock headers size the buttons and inputs in
them. A Button takes the first size it finds: its `ButtonGroup`'s size, its own `size`, the row's
size, then `Button.defaults.size`. An input takes its own `size`, then the row's size.
`FilterChooser` has no `size` prop, but follows the row's size.

Popover and dialog content resets to standard, even when opened from a compact row. Three cases
differ:

- A `MenuItem`'s `rightElement` is always compact, to fit the item's row.
- The `Picker` and `IconPicker` popovers follow their trigger's size.
- The `FilterChooser` popover takes the row's size.

Check these cases:

- Compact toolbars grow from 24px to 28px, and their items from 20px to 24px. Their text and
  icons grow from 10.4px to 11px, the compact font `--xh-font-size-compact`.
- Buttons and inputs in a compact panel header are compact and fit the 28px bar. `DashCanvas`
  widgets take the standard compact header, 28px tall, in place of their own 24px header with a
  12px title.
- A compact `Button` uses the compact font, 11px. A large desktop `Button` uses 14px text.
- A `SegmentedControl` is the input height at its size. Its options take the control's font, in
  place of a fixed 14px.
- A `Picker`, `IconPicker`, `DateRangePicker` or `GroupingChooser` drawn as a button, with
  `styleButtonAsInput: false`, is a compact button in a compact row.
- The desktop login form draws its inputs and button at `size: 'large'`, 38px tall.

#### Trigger Inputs

`Picker`, `IconPicker`, `DateRangePicker` and `GroupingChooser` draw their trigger as an input with
one shared modifier, `xh-button--as-input`. These triggers now show the input hover edge, keep
their fill while open, and color their edge and icons by intent. Set the hover and open fills with
`--xh-input-hover-bg` and `--xh-input-active-bg`. A trigger's font now follows its parent, as other
inputs do, in place of a fixed 13px. App CSS that used `!important` to restyle one of them may no
longer need it.

#### Validation and Disabled Looks

Validation and disabled states look the same on the text inputs, selects, trigger inputs and
checkbox, switch and radio controls, on both platforms:

- An invalid, warning or info input draws a single inset edge in the state color. The field keeps
  its size, and its focus ring takes the state color. `Picker` and `IconPicker` now show
  validation states, as other inputs do.
- A disabled input takes `--xh-input-disabled-bg` and `--xh-input-disabled-text-color`. Mobile
  inputs used to fade their value, and the trigger inputs used to fade as a whole. Mobile no
  longer sets its own values for these vars.
- Mobile checkboxes and switches take the desktop check mark, disabled and pressed fills, and
  validation ring, at mobile sizes.
- Hoist's control rules no longer use `!important` or long selectors, except in intent panel
  headers. App CSS that styles `.xh-control__indicator` now applies as written. Check that it
  still looks right.

`SegmentedControl`, `ButtonGroupInput`, `Slider`, `CodeInput` and `IntentInput` keep their own
validation and disabled looks for now.

#### Behavior

- Mobile `NumberInput` blocks keys that cannot appear in a number, `SearchInput` shows a clear
  button by default, and `TextArea` commits on Enter.
- `FormField`'s default read-only renderer shows an array of plain values as `a, b`. Desktop showed
  JSON, and mobile showed `a,b`. Update test assertions that read these values.
- A mobile `Select` opens its menu at z-index 999, as on desktop, in place of 30002. If an app puts
  a `Select` in its own container with a z-index above 999, its menu now opens behind that
  container. Raise `#xh-select-input-portal` above it in app CSS. A `Select` with
  `enableFullscreen` is not affected.

#### Theme

v92 refreshes the light and dark themes. See [Theming](../theming.md) for the color model and
recipes to re-skin a theme. Check these cases:

- The named colors, such as `--xh-blue` and `--xh-red`, now match the lightness of the intent
  fills, and the named grays, such as `--xh-gray`, read the neutral ramp. App styles that read them
  change color. Check that each still looks right in both themes.
- For text in a named color, use its text variant, such as `--xh-red-text-color` or the
  `.xh-red-text-color` class. These meet 4.5:1 contrast. Keep the base color for icons and graphics.
- To re-tint the whole app, set `--xh-neutral-hue` and `--xh-neutral-tint`, in place of overriding
  individual grays. The dark theme sets its own hue, so set the hue for both themes.
- Re-check app overrides of `--xh-text-color-*`, `--xh-bg*` and the named grays. v92 retunes their
  defaults, so an override written against a v91 value can now move the color the wrong way. For
  example, a light-theme muted text color set to darken v91's muted text now lightens it. Remove
  any override that v92's defaults already cover.
- Remove any override of `--xh-input-disabled-checkmark-svg`. Hoist no longer reads it.
- On mobile, `--xh-viewport-bg` fills only the safe-area padding, and the area inside takes
  `--xh-bg`. An app that set `--xh-viewport-bg` to color its whole background should set `--xh-bg`.
- `--xh-list-select-color` and `--xh-popover-backdrop-bg` now apply on desktop too. An app that set
  them for mobile only should scope the override to `body.xh-mobile`.
- A `FormField` label keeps its color when the field is invalid. In v91 it took the invalid text
  color. Update any test or app style that relied on that.
- The `highlights` and `colors` tree styles fill expanded parent rows only.
- Mobile buttons have a 44px minimum width, or 32px when compact. Check tight mobile toolbars.

#### Type Sizes and Density

v92 sets Hoist's desktop text sizes in whole pixels and puts grids, toolbars and headers on shared
heights. See [Type Sizes](../theming.md#type-sizes) for the system and the variables behind it.

The `--xh-font-size-large-mult`, `--xh-font-size-small-mult` and `--xh-font-size-compact-mult`
variables are gone. Remove any override of them. Find them:

```bash
grep -rn "font-size-.*-mult" src
```

Each size is now a variable of its own. If the app has a specific need for another size, set the
size itself:

```scss
// Before
body.xh-app {
  --xh-font-size-large-mult: 1.3;
}

// After
body.xh-app {
  --xh-font-size-large: 17px;
}
```

The sizes no longer follow `--xh-font-size`. An app that sets `--xh-font-size` to scale all text
must also set `--xh-font-size-large`, `--xh-font-size-small` and `--xh-font-size-compact`.

Desktop text changes as follows. Body text stays 13px.

| Text | v91 | v92 |
|------|-----|-----|
| `--xh-font-size-large`, for titles | 15.6px | 16px |
| `--xh-font-size-small`, for captions and caps labels | 10.4px | 11px |
| `--xh-form-field-label-font-size` | 13px | 12px |
| `--xh-form-field-message-font-size` | 10.4px | 12px |
| `--xh-tooltip-font-size` | 11.7px | 12px |
| Large buttons and inputs | 15.6px | 14px |
| Line height of body text, `--xh-line-height` | 16.7px | 18px |

Mobile text keeps its sizes, rounded to whole pixels: 19px large, 14px compact and 13px small.
Mobile grids and bar heights do not change.

A desktop dialog title takes the panel title weight, regular, in place of semi-bold. A standard
toolbar is 38px tall, in place of 41px, and a standard panel header is 38px, in place of 36px.
The two match, so they line up across adjacent panels. Toolbar buttons and inputs stay 30px. A
top or bottom tab strip is 28px tall, in place of 30px, to line up with a compact panel header.

Desktop grids change the most. The four sizing modes are now two pairs. Tiny and compact share one
text size, as standard and large do, and the modes in a pair differ by row height and padding.

| | Tiny | Compact | Standard | Large |
|---|---|---|---|---|
| Text | 11px | 12px to 11px | 13px | 14px to 13px |
| Row height | 18px to 16px | 24px to 20px | 28px to 26px | 32px to 30px |
| Group row height | 18px to 16px | 22px to 20px | 24px | 28px to 26px |
| Header, with its bottom line | 21px to 20px | 23px to 24px | 25px to 28px | 29px to 32px |
| Cell padding | 2px | 4px to 6px | 11px to 8px | 12px |

Two more grid defaults change:

- Header text is medium weight (500), in place of semi-bold (600).
- Tiny and compact grids track their text 0.02em tighter.

Check these cases:

- A grid shows more rows in the same space. Check a grid that sizes to a fixed count of rows.
- A column with a fixed `width` shows its content at the new padding and text size. Standard cells
  gain 6px of room. Compact cells lose 4px, and the smaller compact text takes less width.
- A renderer or `rowHeight` that assumes a 28px standard row needs the new height, 26px.
- A standard grid header lines up with a compact toolbar or compact panel header beside it, at
  28px.
- A toolbar that holds an item taller than 33px grows to fit it, with 2px above and below the item.

These sizes are deliberate new defaults. Do not set variables to bring back v91 values. Instead,
review the app CSS and code that override Hoist's text sizes, grid density or bar heights. Find
them:

```bash
grep -rnE -- "--xh-[a-z-]*(font-size|font-weight|line-height|letter-spacing|padding-inline|min-size)" src
grep -rnE "ROW_HEIGHTS|HEADER_HEIGHTS" src
```

Sort each override into one of three kinds. Clean up the first two, and leave the third alone.

- **Remove** an override that sets the v91 or v92 default, or a size within 1px of either. Also
  remove one that only patched a v91 size, such as a line height or padding set to fit text in a
  compact row. These repeat Hoist or fix sizes that v92 replaces.
- **Consolidate** the same size set in several places, or a literal size that the scale now names,
  onto its variable. For example, use `var(--xh-font-size-small)` in place of `11px`.
- **Keep** an override that a comment explains, or that sets an app-wide choice such as the base
  font size or family. Also keep one that differs from both defaults by 2px or more. Do not change
  it. List it for the app's developers, with its file, its value and the default it replaces.

If you are not sure which kind an override is, keep it and list it. Make the cleanup a separate
commit, so the developers can review it and revert any part of it.

A theme shared by a client's apps belongs in that client's plugin, not in each app.

#### Chip Classes

The grid `tags` column and `tagsRenderer` show each tag as a minimal `Chip`, without the pointed tag
shape. `xh-tags-renderer__tag` remains on each tag. `FilterChooser` favorites, the version tags in
the changelog dialog and several Admin Console labels also render as `Chip`s, and their old classes
are gone:

- `xh-filter-chooser-favorite__tag`
- `xh-changelog__version__tag--current` and `xh-changelog__version__tag--unreleased`
- `xh-value-type-badge`, now `xh-value-type-chip`

Find app CSS that styles them:

```bash
grep -rnE "xh-filter-chooser-favorite__tag|xh-changelog__version__tag|xh-value-type-badge|xh-tags-renderer__tag" client-app/src
```

Restyle a tag or chip with the `--xh-chip-*` variables. Check that grids with a `tags` column still
look right.

#### Grid, Cube and Chart Changes

- `Column.headerTooltip` no longer defaults from `description`. Code that read `headerTooltip` to
  get the description should read `Column.description`. Headers now show a default tooltip. Set
  `headerTooltip: null` on a column to turn it off.
- A column with no `tooltip` or `editor` ignores `agOptions.tooltipField` and
  `agOptions.tooltipValueGetter`. Move them to `Column.tooltip`. Find them:

  ```bash
  grep -rnE "tooltipField|tooltipValueGetter" src
  ```

- `NullAggregator` and `CubeField.nullAggregator` are removed. Use the `'NULL'` aggregator token,
  or leave `aggregator` unset. A `'NULL'` field no longer appears in `Cube.measures`.
- A Cube field with an unknown `aggregator` token now throws when the Cube is created.
- A pivoted Cube `View` group row now holds every pivot cell field, with `null` for a cell with no
  data. Code that tested for a missing key should test for `null`.
- A `Mask`'s `onClick` now fires on a click anywhere on the mask, not only on its spinner and text.
- `Chart` applies the first `ChartModel.setSeries()` after it builds in place, rather than
  rebuilding the chart. Code that set series to reset the chart should also call
  `setHighchartsConfig()`.
- The zoom-out gesture on a chart with x-axis zooming sets its extremes with `trigger: 'zoom'`. An
  `afterSetExtremes` handler that treats a `'zoom'` trigger as a user zoom now runs on zoom-out too.

### 11. Optional: Move Grid Column Renderers to `format`

A grid column can set `format` to a named format in place of a renderer. Unless an option needs
markup, the column then gets a text renderer, which renders and autosizes much faster. For the
number and date renderer factories, the options carry over as they are. See
[Named Formats](../../cmp/grid/README.md#named-formats) in the grid README. In development builds,
`Column` logs a warning for each column that can move, with the `format` to use.

```typescript
// Before
{field: 'pnl', renderer: numberRenderer({precision: 0, colorSpec: true})}
// After
{field: 'pnl', format: {name: 'number', precision: 0, colorSpec: true}}
```

## Verification Checklist

After completing all steps:

- [ ] `pnpm install` / `yarn install` / `npm install` completes without errors.
- [ ] `pnpm lint` / `yarn lint` / `npm run lint` passes.
- [ ] `npx tsc --noEmit`, or the app's own typecheck script, passes. Lint does not type-check, so a
  removed import or prop can pass lint and still fail here.
- [ ] No imports from `@xh/hoist/kit/blueprint`, `@blueprintjs/core` or
  `@xh/hoist/mobile/cmp/popover` remain (Step 2).
- [ ] Test automation that found buttons by title still finds them (Step 2).
- [ ] The import codemod report has been reviewed (Step 2).
- [ ] No imports of shared buttons or inputs from the platform button, menu or input packages
  remain, no Blueprint-only button prop remains, and no mobile `menuButton` passes a menu `title`
  (Step 3).
- [ ] The Blueprint class codemod report has been reviewed, and the app loads in development mode
  without the warning about Blueprint classes or variables (Step 4).
- [ ] App CSS and code name no `--xh-form-field-*` input box variable, and the input box
  codemod report has been reviewed (Step 5).
- [ ] App CSS sets no `--xh-intent-*-h`, `-s` or `-l*` variable (Step 6).
- [ ] App SCSS compiles with no call to `mc()`, `mc-muted()` or `mc-trans()` (Step 7).
- [ ] No `compact` flag or `size: 'compact'` remains on a button or input inside a compact
  toolbar or header (Step 8).
- [ ] App CSS names none of the removed input classes, and this grep finds nothing (Step 8):

  ```bash
  grep -rnE "xh-textarea([^-]|$)|xh-(check-box|switch-input|text-input|number-input|search-input)__|xh-date-input__clear-button|xh-(segmented-control|intent-input)--compact|xh-toolbar--compact .xh-(input|button)" src
  ```

- [ ] App CSS sets no `--xh-toolbar-compact-*` or `--xh-title-compact-height` override to size
  compact items (Step 8).
- [ ] No `FormField` or `fieldDefaults` sets `inline`, and app CSS names no
  `xh-form-field--inline` class (Step 8).
- [ ] No imports of `@xh/hoist/kit/react-beautiful-dnd` or `@hello-pangea/dnd` remain (Step 9):

  ```bash
  grep -rn "kit/react-beautiful-dnd\|@hello-pangea/dnd" client-app/src
  ```

- [ ] Each reorderable list in the app still reorders by drag and with the keyboard (Step 9).
- [ ] App CSS names no removed `GroupingChooser` class, and its list and Add level spacing look
  right in the open editor (Step 9).
- [ ] App CSS sets no `--xh-font-size-*-mult` variable (Step 10).
- [ ] App overrides of text sizes, grid density and bar heights have been sorted. Repeats and
  patches are removed or consolidated in a separate commit, and kept overrides are listed for the
  app's developers (Step 10).
- [ ] The app has been reviewed in light and dark themes, and on mobile if applicable (Step 10).
- [ ] Optional: the app logs no warning that a column can use a `format` (Step 11).

## Reference

- [Toolbox on GitHub](https://github.com/xh/toolbox) - canonical example of a Hoist app.
- [hoist-dev-utils v17 upgrade notes](https://github.com/xh/hoist-dev-utils/blob/develop/docs/upgrade-notes/v17-upgrade-notes.md) -
  the scripts, Rsbuild config and Gradle build for local checkouts.
- [`codemod-imports.mjs`](../codemod/v92/codemod-imports.mjs) - the import codemod.
- [`codemod-bp6-classes.mjs`](../codemod/v92/codemod-bp6-classes.mjs) - the Blueprint class
  codemod.
- [`codemod-css-vars.mjs`](../codemod/v92/codemod-css-vars.mjs) - the input box variable codemod.
- [`cmp/popover/README.md`](../../cmp/popover/README.md) - Hoist's `Popover` and `Tooltip`.
- [`cmp/sortablelist/README.md`](../../cmp/sortablelist/README.md) - `SortableList` props, handles,
  keyboard and styling.
- [dnd-kit](https://dndkit.com) - the library under `@xh/hoist/kit/dnd-kit`.

