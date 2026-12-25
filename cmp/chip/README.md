# Chip Package

## Overview

`Chip` is a compact label for a status, a category or a value. It can stand alone, sit in a row of
chips, or fill a grid cell. A chip can be clicked, toggled and removed. It takes no model and works
on desktop and mobile. Its props are documented in `Chip.ts`.

Use a `Badge` for a count or marker attached to other content, such as a tab title or a button.
A badge is small, bold and never interactive. A chip can hold one, e.g.
`chip({children: ['Errors ', badge(3)]})`.

Use a `Button` for a command. A clickable chip is still a label: a click selects, filters by or
toggles the thing it names. Use a `ButtonGroupInput` when the choice is a bound value, such as a
form field.

## Usage

```typescript
import {chip} from '@xh/hoist/cmp/chip';
import {Icon} from '@xh/hoist/icon';

// A plain label
chip('Draft')

// A status in a grid cell. With no `size`, it follows the grid's sizing mode
chip({intent: 'success', minimal: true, children: 'Settled'})

// A category with its own color, which selects something on click
chip({
    color: 'var(--xh-purple)',
    minimal: true,
    onClick: () => model.selectPreset(preset),
    children: preset.name
})

// A toggle in a row of filter chips
chip({
    outlined: true,
    round: true,
    active: model.showOpen,
    onClick: () => (model.showOpen = !model.showOpen),
    children: 'Open only'
})

// A removable file, truncated to a width
chip({
    outlined: true,
    icon: Icon.file(),
    maxWidth: 200,
    title: file.name,
    onRemove: () => model.removeFile(file),
    children: file.name
})
```

There are three styles. A **filled** chip, the default, is a solid fill with a label that contrasts
with it. A **`minimal`** chip is a light tint of its color, with text in that color. An
**`outlined`** chip has a border and text in that color, and no fill.

A chip with no `intent` is neutral. Filled, it is slate with a white label, as a `Badge` is.
Minimal or outlined, it is a gray tint or border with the body text color.

`color` takes a color name, such as `'purple'` or a name the app registers with `Colors`, or any CSS
color. Use it for categories that the intents do not cover. It takes precedence over `intent`. The
chip draws from the [color family](../../docs/theming.md#color-families) of the color, which is lit
for each theme.

Chips share the size system of buttons and inputs, one step smaller since a chip is a label. A chip
with no `size` is `standard`, `compact` in a compact toolbar or panel header, and follows the grid
sizing mode in a grid cell. Set `size` to `'compact'`, `'standard'` or `'large'` to fix it
wherever it sits. Set `round` for fully
rounded ends. For monospace text, add the `xh-font-family-mono` class.

### Interaction

- **`onClick`** makes the chip a button. It joins the tab order, and Enter and Space call the
  handler.
- **`active`** marks a toggle chip as selected. A minimal or outlined chip renders filled, and a
  clickable chip gets `aria-pressed`. Toggle chips should start minimal or outlined, since `active`
  changes nothing visible on a filled chip.
- **`onRemove`** adds a remove button, named "Remove {text}" for screen readers. The name comes from
  the chip's text, or from its `title` when the content is not a string. A click on it never
  fires `onClick`. Backspace or Delete on the focused chip or its button also call `onRemove`. On a
  clickable chip the button is for pointers only, so the chip stays a single tab stop.
- **`disabled`** dims the chip and ignores all interaction.
- **`tooltip`** shows a Hoist tooltip on hover, as `Button.tooltip` does - text, or a config. It
  also shows on keyboard focus of a clickable chip, and on a disabled chip, where it can say why.
  `Badge` takes the same prop. Desktop only.

Any key the chip handles stops propagating, so a chip inside a widget doesn't also trigger an
ancestor's shortcut, such as Delete to remove the selected item. Other keys bubble as usual.

## Styling

Set the `--xh-chip-*` variables on `body.xh-app` to change the size, padding, radius and the
neutral colors. The full set is in the `Chips` block of
[`styles/vars.scss`](../../styles/vars.scss). For example:

```scss
body.xh-app {
  --xh-chip-border-radius: 2px;
  --xh-chip-font-weight: 600;
  --xh-chip-minimal-bg: var(--xh-bg-highlight);
}
```

Intent colors come from the `--xh-intent-*` variables, so an app that re-colors an intent also
re-colors its chips. See [Theming](../../docs/theming.md).

## Common Pitfalls

- **The text truncates, but only when the chip is constrained.** A chip is never wider than its
  container, but it does not shrink to make room for its siblings in an `hbox`. Set `maxWidth` to
  limit it, or `flexShrink: 1` to let it give way to them. Pass `title` so the full text shows on
  hover.
- **A chip with a `size` does not follow its container.** In a grid cell it stays the same size in
  every sizing mode, and in a compact toolbar it keeps its own size. Leave `size` unset for a chip
  that fits where it sits.
- **`stopPropagation` reaches React handlers and `document` listeners only.** A native listener
  added directly to an element between the chip and the React root still sees the event.

## Related Packages

- [`/cmp/badge/`](../badge/Badge.ts) - `Badge`, for counts attached to other content
- [`/cmp/button/`](../button/Button.ts) - `Button`, for commands
- [`/cmp/`](../README.md) - the component catalog
