# SortableList Package

## Overview

`SortableList` is a container that users reorder by dragging an item or with the keyboard. You render
each item; the list lays the items out and supplies the drag behavior: handles, the lifted item, the
placeholder that marks the drop position, auto-scrolling, keyboard moves and screen reader
announcements. It works on desktop and mobile. The props are documented in `SortableList.ts`.

The list only lays out and reorders. Controls that add, remove, edit or expand items belong to your
item renderer or the surrounding layout, as in `GroupingChooser`.

It is built on [dnd-kit](https://dndkit.com) (`@dnd-kit/react`), which Hoist wraps in
[`/kit/dnd-kit/`](../../kit/README.md). Use the kit directly only for layouts a list can't express,
such as dragging between two lists. Its `dragDropProvider` applies Hoist's default sensors and
plugins. The list uses the same ones, except that `handle: 'item'` uses `DND_CLICKABLE_SENSORS` and
its instructions add the Alt-arrow move. The kit also exports the helpers the list uses:
`DND_TRANSITION` for `useSortable`, `moveItem` for the live order and `stopDragKeys` for a handle's
`onKeyDown`. Give each sortable a `data.label` and `data.count`, which the screen reader
announcements read.

## Usage

```typescript
import {sortableList} from '@xh/hoist/cmp/sortablelist';

// Bound to a model property - the list writes the new order through its setter.
sortableList({
    bind: 'dimensions',
    itemKey: dim => dim,
    getItemLabel: dim => model.getDimDisplayName(dim),
    itemRenderer: dim => dimensionRow({dim})
})

// Controlled by hand, for a caller that persists each move.
sortableList({
    value: model.steps,
    getItemLabel: step => step.name,
    onChange: steps => model.saveStepOrderAsync(steps),
    itemRenderer: (step, {isDragging}) => stepRow({step, isDragging})
})
```

The list is controlled. It never keeps its own order. When a reorder completes, it writes the new
order to `bind`, if set. It then calls `onChange(value, oldValue, move)` once with the items in
their new and old orders, as a Hoist input does. `move` is `{item, fromIndex, toIndex}`, for a
caller that records the move itself, such as an undoable step. A caller that applies neither sees
the item settle back. `onChange` never fires mid-drag, on Escape, or for a drop in place.

Items are matched by `itemKey`, `'id'` by default, so keys must be stable and unique. The list
throws if a key is missing or repeated.

### Handles

- **`'start'`** (default) or **`'end'`** - the list draws a grip handle at that end of each item.
- **`'item'`** - the whole item is the handle. A press on a button, input or link inside it never
  starts a drag, so rows can hold their own controls.
- **`'custom'`** - the list draws nothing. Pass `ctx.handleRef` from `itemRenderer` to the element
  users should grab.

A drag starts when a pointer holds a handle for 200ms, or when a mouse moves 4px, whichever comes
first. Either way the item lifts at once, which is the cue that it is held. With `handle: 'item'`,
a mouse starts a drag only when it moves 4px, so a slow click on a row still clicks. A quick click
on a handle or row still clicks. On touch only the hold starts a drag, so a finger can still
scroll the list.

### Keyboard

Tab to a handle, then press Space or Enter to lift the item. Arrow keys move it, and Space or Enter
drops it. Escape puts it back. Alt with an arrow key moves the focused item one place at once, and
fires one `onChange` per press. Each step is announced to screen readers by name, from
`getItemLabel`. The list stops the keys it handles from propagating, so a list inside a widget
doesn't also trigger an ancestor's shortcuts.

### Layout

Set `vertical: false` for a row of items, and `wrap: true` to let it wrap.

Give the list a `maxHeight` and it fits its items up to that height, then scrolls them. A fixed
`height`, or a `flex` in a sized container, scrolls the same way, but keeps its full height when the
items are fewer - they sit at the top. During a drag the list auto-scrolls itself, any scrolling
ancestors and the window when the dragged item nears an edge.

### Locking

Set `disabled` to lock the list. Its grips stay in place, dimmed by
`--xh-sortable-list-handle-disabled-opacity`, but leave the tab order, and no drag or keyboard move
starts. Render items that must keep a fixed position, such as pinned columns, outside the list.

## Styling

By default the list draws no outline. Your rows draw their own, as in `GroupingChooser`. To set
items apart, pass `gap`, a layout prop like `maxHeight`, in pixels.

Set `outlined: true` to have the list draw the outline, as an outlined `ButtonGroup` does. It draws
one rounded outline around flush items, with a divider between each. When a `gap` sets items apart,
or they wrap onto rows, it outlines each item. Give a wrapped list a `gap`, or its items touch.

The list also draws the drag chrome: the lifted item's background, border and shadow, and the
dashed placeholder, which marks the slot the item will drop into. Each item has horizontal padding
around its handle and content, `--xh-sortable-list-item-padding`, Hoist's half spacing by default.
Set it to `0` for rows that draw their own padding or a full-width background.

Set the `--xh-sortable-list-*` variables on `body.xh-app` to change any of these. The full set is in
the `Sortable Lists` block of [`styles/vars.scss`](../../styles/vars.scss):

```scss
body.xh-app {
  --xh-sortable-list-border-radius: 2px;
  --xh-sortable-list-handle-opacity: 1;
}
```

## Common Pitfalls

- **Pass the list as `value`, not `items`.** Hoist's element factories treat `items` as an alias
  for `children`.
- **Apply the reorder, or bind.** A list with neither `bind` nor an `onChange` that updates `value`
  always snaps back.
- **Keys must not change during a drag.** Derive `itemKey` from a stable id, never from an index
  or a value the row edits.

## Related Packages

- [`/kit/`](../../kit/README.md) - the dnd-kit wrapper, for custom drag-and-drop
- [`/cmp/`](../README.md) - the component catalog
