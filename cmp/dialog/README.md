# Dialog Package

## Overview

`Dialog` is a modal dialog shown over the app with a backdrop, for desktop and mobile. Use it for a
form, a grid or other rich content that needs the user's attention. It takes no model. For alerts,
confirmations and simple prompts, use `XH.message()`, `XH.confirm()` and `XH.prompt()` instead. See
the [appcontainer README](../../appcontainer/README.md#messages).

While open, a dialog holds keyboard focus and stops the page behind it from scrolling. It asks to
close through `onClose` on Escape, on its close button and on a click outside it. When it closes,
focus returns to where it was before the dialog opened. A select or popover opened within it counts
as inside it, so Escape closes only that popover.

## Usage

```typescript
import {dialog} from '@xh/hoist/cmp/dialog';
import {filler} from '@xh/hoist/cmp/layout';
import {panel} from '@xh/hoist/desktop/cmp/panel';

dialog({
    title: 'Edit Task',
    icon: Icon.edit(),
    isOpen: model.isOpen,
    onClose: () => model.close(),
    children: panel({
        contentBoxProps: {padding: true},
        scrollable: true,
        children: taskForm(),
        bbar: [
            filler(),
            button({text: 'Cancel', onClick: () => model.close()}),
            button({text: 'Save', intent: 'primary', onClick: () => model.saveAsync()})
        ]
    })
})
```

A dialog renders nothing while closed, so a parent can render it unconditionally beside its other
children. A dedicated model often holds its open state and form data. See
[Dialogs](../../desktop/README.md#dialogs) in the desktop README for that pattern.

### A panel as content

A common pattern is to render a single `panel` as the dialog's content, with any buttons in the
panel's `bbar`. Use the desktop or mobile `panel` to match the app. The panel brings the standard
toolbars, padding, scrolling and masks:

- Set `contentBoxProps: {padding: true}` to pad the content with the standard panel padding.
- Set `scrollable: true` when the content can be tall. The panel then scrolls its content and keeps
  its `bbar` on screen.
- Set `mask` to mask the content while it loads or saves.

Other content works too. The dialog lays out its children in a column, below the optional title
bar.

## Size

A dialog is 500px wide. Set `width` to change it. A dialog takes the standard layout props, such as
`width`, `height` and `minWidth`, and applies them to the dialog element. They win over `style`.

A dialog is at most the window width less a margin on each side, and at most the window height less
a 32px margin above and below. A `maxWidth` or `maxHeight` prop replaces that limit. A panel inside
shrinks to fit the dialog height. Content that does not scroll clips on a short window.

On mobile, a dialog is a borderless card with large corners, and fades in. A panel and its toolbars
inside sit on the card surface. The `--xh-popup-*` vars set this look. See "Dialogs, Drawers and
Popovers" in the [styles README](../../styles/README.md#dialogs-drawers-and-popovers). For a
full-screen form on mobile, use `DialogPanel` from `@xh/hoist/mobile/cmp/panel`.

While the on-screen keyboard is open on mobile, a dialog fits in the area above it, so a panel's
`bbar` stays in view. A drag scrolls only an element that can scroll, not the page behind.

## Props

| Prop | Type | Default | Notes |
|---|---|---|---|
| `isOpen` | `boolean` | `false` | Shows the dialog |
| `onClose` | `(e?) => void` | | Called when the user asks to close the dialog |
| `title`, `icon` | | | Title bar content. With no title, there is no title bar |
| `isCloseButtonShown` | `boolean` | `true` with an `onClose` | Close button in the title bar |
| `canOutsideClickClose` | `boolean` | `true` | False to stay open on a click outside |
| `canEscapeKeyClose` | `boolean` | `true` | False to stay open on Escape |
| `autoFocus` | `boolean` | `true` | False to leave focus where it is on open |
| `enforceFocus` | `boolean` | `true` | False to let keyboard focus leave the open dialog |
| `shouldReturnFocusOnClose` | `boolean` | `true` | False to leave focus in place on close |
| `lazy` | `boolean` | `true` | False to create the portal on first render, so popups within always stack above it |
| `portalContainer` | `HTMLElement` | `document.body` | Element to render the dialog in |
| `width`, `height` and other layout props | | `width` 500px | Size of the dialog element. They win over `style` |

A dialog also takes `className`, `style` and `testId`, set on the dialog element itself.

## Related

- [Drawer](../drawer/README.md) - a modal container docked to one side of the window. It takes the
  same props, through `DrawerProps`, which extends `DialogProps`.
