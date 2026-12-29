# Tooltip Package

## Overview

`Tooltip` shows a short label beside a target while the pointer rests on it or it has keyboard
focus. It presents itself to assistive tech with the `tooltip` role, and works on desktop and
mobile.

A tooltip is a hover [`Popover`](../popover/README.md) with tooltip defaults and styling. The
`Popover` props it accepts behave as documented there. It opens below its target, so that it
reads after the thing it explains. It opens above when there is no room below.

## Choosing an interaction kind

By default a tooltip stays open while the pointer moves onto it, so users can select its text or
click a link or button in it. It closes as soon as the pointer heads anywhere else. Use this for a
tooltip with content worth reaching.

Set `interactionKind: 'hover-target'` for a tooltip that should never get in the way. It closes as
the pointer leaves the target, and the pointer passes through it. Use it over content the user
sweeps across, such as a column of values. Tooltips with an `anchor` default to it, because they
can open right under the pointer.

## Usage

```typescript
import {tooltip} from '@xh/hoist/cmp/tooltip';

tooltip({
    content: 'Net of returns and discounts.',
    intent: 'primary',
    children: Icon.info()
})

// Off until there is something to say
tooltip({
    content: validationMsg,
    disabled: !validationMsg,
    position: 'right',
    children: myInput()
})
```

Pass exactly one target as the child. Nothing opens while `content` is null or empty.

To show a tooltip at a point with no target, such as over a chart point, pass `anchor` and control
it with `isOpen`, as for a [`Popover`](../popover/README.md#usage). It closes only when the app sets
`isOpen` to false, such as on the chart's mouse-out.

The target renders inside a wrapper `span`, which carries the tooltip's ref and handlers. That
extra element can affect layout. Set `targetTagName: 'div'` for a block-level target. Where no
extra element can be allowed, such as an item that must stay a direct child of a flex container,
use the advanced `renderTarget` prop. Read `PopoverProps.renderTarget` in
[`Types.ts`](../popover/Types.ts) before you use it: your element must take every prop it passes,
including `ref`.

Desktop buttons, `SegmentedControl` options, menu items, `Chip` and `Badge` take a tooltip directly,
as text or a config:

```typescript
button({icon: Icon.refresh(), tooltip: 'Refresh'})

button({
    icon: Icon.warning(),
    tooltip: {content: staleDataSummary(), intent: 'warning', position: 'bottom'}
})
```

## Open delay

How long a tooltip waits depends on what it is for:

| Tooltip | Opens after | Why |
|---|---|---|
| `Tooltip`, sparkline, `Badge` or plain `Chip` | 200ms | The user hovers to read it |
| Icon-only button or segment | 200ms | It is the only label |
| Grid cell or header | About 200ms | Many cells have one, so it must not flash |
| Button or segment with text, menu item, or clickable `Chip` | 500ms | It only adds detail, and the user is about to click |
| Tab | 1,000ms | It only adds detail to the tab title |

Set `hoverOpenDelay` to change it, on a `Tooltip` or in a component's `tooltip` config. For a grid,
see [Grid tooltips](../grid/README.md#tooltips).

## Common Pitfalls

- **Prefer a desktop button's `tooltip` prop to wrapping it.** It adds no wrapper element, and it
  shows on disabled buttons too.
- **Expect clicks in a tooltip to stop there.** A click inside a tooltip does not reach the
  components that hold it, such as the tab whose title shows the tooltip.
- **Style tooltips with the `--xh-tooltip-*` CSS variables**, or target the `xh-tooltip` class. For
  long content, set `--xh-tooltip-max-height`. Past that height the tooltip scrolls. The tooltip
  look, `intent`, `compact` and the `--xh-tooltip-*` variables apply on desktop only. On mobile a
  tooltip takes the plain popover look.
