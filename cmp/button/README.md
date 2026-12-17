# Button Package

## Overview

`Button`, `ButtonGroup`, `MenuButton` and `SplitButton` are shared by desktop and mobile. A
component built on them works on both platforms, with no platform-specific code. Import them from
`@xh/hoist/cmp/button`.

This package also holds the preconfigured buttons that both platforms use: `FeedbackButton`,
`LogoutButton`, `OptionsButton`, `RefreshButton`, `RestoreDefaultsButton`, `ThemeToggleButton`,
and the grid buttons `ColAutosizeButton` and `ExpandCycleButton`. The desktop and mobile button
packages hold only buttons specific to their platform, such as `AppMenuButton` and
`ColChooserButton`.

The props and their defaults are documented in each component's source file.

## Usage

```typescript
import {button, buttonGroup, splitButton} from '@xh/hoist/cmp/button';
import {Icon} from '@xh/hoist/icon';

// Text, icon and intent
button({text: 'Save', icon: Icon.check(), intent: 'primary', onClick: () => model.saveAsync()})

// An icon-only button. Its tooltip text also names it for assistive tech.
button({icon: Icon.refresh(), tooltip: 'Refresh', onClick: () => model.refreshAsync()})

// Sizes - 'compact', 'standard' (the default) or 'large'
button({text: 'Details', size: 'compact'})

// A spinner while a task runs, with clicks ignored until it ends
button({text: 'Save', icon: Icon.check(), loading: model.saveTask, onClick: () => model.saveAsync()})

// Joined buttons, sized together
buttonGroup({
    size: 'compact',
    children: [button({icon: Icon.chartLine()}), button({icon: Icon.chartBar()})]
})

// A primary action, with related actions in a menu
splitButton({
    text: 'Save',
    icon: Icon.check(),
    onClick: () => model.saveAsync(),
    menuItems: [
        {text: 'Save As...', actionFn: () => model.saveAsAsync()},
        {text: 'Save a Copy', actionFn: () => model.saveCopyAsync()}
    ]
})
```

## Styles

A button has one of three styles:

- **Standard** - a filled background. The default on mobile.
- **Minimal** - no background or border until hovered or pressed. The default on desktop.
- **Outlined** - a border and no background.

Set `minimal` or `outlined`, or change the default for an app with `Button.defaults.minimal`. An
`intent` colors any style.

`active` draws a button pressed in, as for a toggle that is on. A button that is the target of
an uncontrolled click `popover` takes the active look while the popover is open. A `MenuButton`
does not, because it controls its own popover.

## Sizes

`size` sets a button's height, padding and font size. A button takes the first size it finds:

1. The size of a `ButtonGroup` or `SplitButton` that holds it.
2. Its own `size`.
3. The size of the row that holds it. A compact `Toolbar` and a compact panel header make their
   buttons compact.
4. `Button.defaults.size`, `standard` unless the app sets it.

Each size reads CSS variables, so an app can tune them:

| Size | Variables |
|---|---|
| `compact` | `--xh-button-compact-height`, `-padding`, `-minimal-padding`, `-font-size`, `-icon-gap` |
| `standard` | `--xh-button-height`, `--xh-button-padding`, `--xh-button-minimal-padding`, `--xh-button-font-size` |
| `large` | `--xh-button-large-height`, `-padding`, `-minimal-padding`, `-font-size` |

On desktop, a compact button is 24px tall, with the compact font, `--xh-font-size-compact`
(11px). A large button is 38px tall, with 14px text. Mobile sets its own values for the same
variables. Compact inputs match compact buttons. See [Input Size](../input/README.md#input-size).

To tune compact density, set `--xh-button-compact-height` and `--xh-font-size-compact` on
`body.xh-app`. Compact inputs, toolbars and panel headers follow. See
[Tuning compact density](../input/README.md#tuning-compact-density).

## Loading

`loading` shows a spinner while an operation runs. Pass `true`, or a `TaskObserver` such as a
model's `loadObserver` - the button shows the spinner while the task is pending. The spinner takes
the place of the button's icon, or covers the content of a button without one. A loading button:

- keeps its size, so nothing around it moves;
- ignores clicks, and is marked busy and disabled for assistive tech (`aria-busy`,
  `aria-disabled`);
- stays focusable on desktop, so keyboard focus and its tooltip are not lost.

## ButtonGroup

`ButtonGroup` joins buttons into one control. Its `intent`, `minimal`, `outlined` and `size`, when
set, apply to each `Button` within it, including those rendered by wrappers such as `RefreshButton`
or `RecordActionButton`. Buttons in a menu or popover opened from the group keep their own. A `MenuButton` or other popover target sits in a group
like a plain button. `fill` stretches the buttons across the group's width, and `vertical` stacks
them.

To bind a group of buttons to a value, use `ButtonGroupInput` from the platform input package.

## MenuButton

`MenuButton` opens a menu of `MenuItem` configs, `'-'` separators and `{heading}` entries. Start
the items with a heading to title the menu. Pass `menuItems` as a function to build the items each
time the menu opens.

```typescript
menuButton({
    icon: Icon.ellipsisVertical(),
    menuItems: [
        {text: 'Edit', icon: Icon.edit(), actionFn: () => model.edit()},
        {text: 'Delete', icon: Icon.delete(), actionFn: () => model.deleteAsync()}
    ]
})
```

## SplitButton

`SplitButton` joins a button for a primary action to an arrow button that opens a menu of related
actions. Each is its own button, with its own tab stop on desktop. Props for a Button apply to the primary
button. `intent`, `minimal`, `outlined`, `size` and `disabled` apply to both. Pass
`menuButtonProps` to set the arrow button's own props.

Put actions in the menu that relate to the primary one, and leave the primary action out of it.

## Platform differences

The component and its props are the same on desktop and mobile, and both render a native
`<button>`. What differs:

- **Default style** - minimal on desktop, standard on mobile.
- **Size** - mobile buttons are taller, with rounder corners, from the `.xh-mobile` values of the
  same CSS variables.
- **Hover** - mobile buttons have no hover look, which would stick after a tap.
- **Groups** - mobile groups space their buttons 1px apart. Desktop groups join their edges.
- **Tooltips** - a mobile button shows no `tooltip`, which has no hover to open it. Its text
  still names an icon-only button for assistive tech.
- **Menus** - `MenuButton` renders the platform's menu. On desktop it drops below the button, and
  supports submenus and keyboard navigation. On mobile it opens over a backdrop.

## Related

- [`/cmp/tooltip/`](../tooltip/README.md) - the `Tooltip` a button's `tooltip` prop shows.
- [`/desktop/cmp/menu/`](../../desktop/cmp/menu/Menu.ts) - the desktop `Menu` that `MenuButton` renders.
