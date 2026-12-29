# Drawer Package

## Overview

`Drawer` is a modal container docked to one side of the window. Use it for a menu blade on the
left, or for a form or detail view on the right. Set `inline` to dock it within a panel instead. It
works on desktop and mobile and takes no model.

A drawer shows over the app with a backdrop and spans the full window along its side, app bar
included. While open it holds keyboard focus and stops the page behind it from scrolling. It asks
to close through `onClose` on Escape, on its close button, on a click outside it, and on a change of
route. A select or popover opened within it counts as inside it.

`Dialog` in `@xh/hoist/cmp/dialog` shares its modal behavior. `DrawerProps` extends its
`DialogProps`, for the close and focus props.

## Usage

```typescript
import {drawer} from '@xh/hoist/cmp/drawer';

// A menu blade, opened from the app title
drawer({
    isOpen: model.menuIsOpen,
    onClose: () => (model.menuIsOpen = false),
    size: 280,
    children: appMenu()
})

// A form panel on the right, with a title bar and a slide
drawer({
    side: 'right',
    size: 550,
    animate: true,
    title: 'Upload Document',
    icon: Icon.upload(),
    isOpen: model.uploadIsOpen,
    onClose: () => (model.uploadIsOpen = false),
    children: panel({children: uploadForm(), bbar: uploadButtons()})
})

// Filters that slide over the body of one panel, inline
panel({
    title: 'Orders',
    tbar: [button({text: 'Filters', onClick: () => (model.filtersOpen = true)})],
    children: [
        grid(),
        drawer({
            inline: true,
            side: 'right',
            isOpen: model.filtersOpen,
            onClose: () => (model.filtersOpen = false),
            children: filterForm()
        })
    ]
})
```

The drawer lays out its children in a column, as a `vbox` does. A common pattern is to render a
single `panel` as its content, with any buttons in the panel's `bbar`. A `panel` flexes to fill the
space below the optional title bar. Other children keep their own size unless you set `flex`.

## Props

| Prop | Type | Default | Notes |
|---|---|---|---|
| `side` | `Side` | `'left'` | Edge of the window it docks to |
| `size` | `number \| string` | `'min(320px, 85%)'` | Width for left and right, height for top and bottom. Pixels or a CSS length. A `width` or `height` layout prop wins over it |
| `animate` | `boolean` | `false` | Slide in from the side and fade in the backdrop, reversed on close. Off when the user prefers reduced motion |
| `inline` | `boolean` | `false` | Cover the parent element instead of the window. See [Inline drawers](#inline-drawers) |
| `title`, `icon` | | | Title bar content. With no title, there is no title bar |
| `isCloseButtonShown` | `boolean` | `true` with an `onClose` | Close button in the title bar |
| `canOutsideClickClose`, `canEscapeKeyClose` | `boolean` | `true` | |
| `autoFocus`, `enforceFocus`, `shouldReturnFocusOnClose` | `boolean` | `true` | Focus handling, as for `Dialog` |
| `lazy`, `portalContainer` | | `true`, `document.body` | Portal handling, as for `Dialog` |

## Inline drawers

With `inline`, the drawer renders within its parent element and covers only that element, as an
inline `mask` does. Place it as a child of the panel or box it should cover. Within a `panel`, it
covers the panel body but not the header or toolbars. To cover those too, wrap the panel in a box
and place the drawer in that box. A percentage `size` is a share of the parent.

An inline drawer is not modal. The rest of the app stays usable and the page can scroll. Focus
moves into the drawer on open and back on close, but it is not trapped. The drawer closes on its
own backdrop, on Escape and on a change of route. A click elsewhere in the app does not close it.
`enforceFocus`, `lazy` and `portalContainer` do not apply.

## Notes

- A drawer always shows over content, with a backdrop. It has no docked mode that sits beside the
  content and shrinks it.
- A closing drawer returns focus and stops taking input at once, even while it slides out.
- An item in a drawer can close the drawer and open a dialog in one step. When the dialog closes,
  focus returns to the element that opened the drawer.
- On mobile, a drawer pads the edges it touches for the device's safe areas. Its title bar takes
  the mobile dialog look, on the drawer's background with no line below it. A mobile menu blade
  often leaves `title` unset and renders its own header.
- While the on-screen keyboard is open on mobile, a drawer fits in the area above it, so a panel's
  `bbar` stays in view. An inline drawer does not.
