# Text Package

## Overview

`Text` and `Heading` render text of a named type. The app names what the text is, such as a label
or a caption, and Hoist sets its font, size, weight, line height and color. They take no model and
work on desktop and mobile. Their props are documented in `Text.ts`.

Use them in place of a `span` or `div` with an app class that restyles the same kinds of text.
Hoist components that show the same text read the same vars, so one override restyles both.

## Usage

```typescript
import {heading, text} from '@xh/hoist/cmp/text';

heading({children: 'P3. A morning report'}),
text({type: 'caption', children: 'Version 12, updated 2 hours ago'}),
text({type: 'description', children: 'Positions, P&L and exposure by sector.'}),
text({type: 'label', children: 'Owner'}),
text({type: 'code', children: 'p3-morning'}),

// Props combine: a muted caption in the warning color, on one line
text({type: 'caption', intent: 'warning', truncate: true, children: 'Cache stale for 2 days'}),

// A small uppercase section label
heading({caps: true, children: 'Examples'})
```

## Types

| Type          | For                                                  | Default look                                    | Renders |
|---------------|------------------------------------------------------|-------------------------------------------------|---------|
| `heading`     | A title inside content: a card, a section, a group   | Headings font, large size, 600, headings color  | `h3`    |
| `label`       | The name of a field or a value                       | 12px (mobile: the input label size), 500, label color | `span` |
| `description` | A sentence or two under a heading or a field         | Small, muted, line height 1.45, own line        | `span`  |
| `caption`     | Metadata next to a name: a count, a date, a version  | Small, muted, one line                          | `span`  |
| `code`        | Ids, field names, inline code                        | Mono, 0.9em                                     | `span`  |

`text` renders a `span` for every type, so it is valid inside any element that holds text. A
description takes `display: block`, so it starts on its own line. `text` with no `type` renders body
text. `heading` is the heading type, and its `level` sets the h-level only, not the look. Its
default is 3.

## Props

- **`intent`** and **`color`** set the text color from a [color family](../../docs/theming.md#color-families):
  its `-text-color` member, or `-muted-text-color` when muted. `color` takes a registered name or
  any CSS color, and wins over `intent`.
- **`muted`** sets muted contrast, in whatever color applies. Descriptions and captions are muted
  by default. Pass `muted: false` to show them at full contrast.
- **`caps`** applies the `.xh-caps` look, which wins over the type's size and weight.
- **`truncate`** keeps the text to one line with an ellipsis. A number clamps it to that many lines.
- Layout props, such as `flex` and `maxWidth`, set the style, as on a `Box`.

## Styling

Each type reads its own vars, in `vars.scss` beside `--xh-caps-*`: `--xh-text-heading-*`,
`--xh-text-label-*`, `--xh-text-description-*`, `--xh-text-caption-*` and `--xh-text-code-*`.
Hoist components read them too. For example, `FormField` labels read `--xh-text-label-*`, and field messages read
`--xh-text-description-*`. The menu heading, property table label and separator label read
`--xh-text-label-text-color`.

The same classes work without the component, where a component cannot go, such as a grid
`cellClass`:

| Class                     | Effect                                                            |
|---------------------------|-------------------------------------------------------------------|
| `.xh-text--{type}`        | The type's look, for each built-in type                           |
| `.xh-text--truncate`      | One line with an ellipsis                                         |
| `.xh-text--clamp`         | Clamps to `--xh-text-lines` lines, 2 by default                   |
| `.xh-<color>-text-color`  | Text in a color family, such as `.xh-intent-warning-text-color`   |
| `.xh-text-color-muted`    | Muted text                                                        |
| `.xh-caps`                | Small uppercase                                                   |

A color class wins over the color of a type class, so `xh-text--caption
xh-intent-warning-muted-text-color` is a muted warning caption. Set `--xh-text-lines` on the element
to clamp to another count.

An app type, such as `text({type: 'ticker'})`, renders a `span` with class `xh-text--ticker`, for
the app to style.

## Related Packages

- [`/styles/`](../../styles/README.md) - the `--xh-*` vars and the utility classes
- [`/docs/theming.md`](../../docs/theming.md) - color families and type sizes
- [`/core/`](../../core/README.md) - `Colors`, the registry of color names
