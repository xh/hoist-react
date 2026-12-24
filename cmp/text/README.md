# Text Package

## Overview

`Text` renders text of a named type. The app names what the text is, such as a label or a
caption, and Hoist sets its font, size, weight, line height and color. `Heading` renders a heading
by level. Both take no model and work on desktop and mobile.

Use them in place of a `span` or `div` with an app class that restyles the same kinds of text.
Hoist components that show the same text read the same vars, so one override restyles both.

## Usage

```typescript
import {heading, text} from '@xh/hoist/cmp/text';

heading({children: 'Global Equities'});
heading({level: 2, children: 'Positions'});
text({type: 'caption', children: 'Updated 2 minutes ago'});
text({type: 'description', children: 'Positions as of the close, with P&L by sector.'});
text({type: 'label', children: 'Trader'});
text({type: 'code', children: 'T-40213'});

// Props combine: a muted caption in the warning color, on one line
text({type: 'caption', intent: 'warning', truncate: true, children: 'Price delayed 15 minutes'});

// A small uppercase section label
heading({caps: true, children: 'Positions'});
```

## Types

| Type          | For                                                  | Default look                                    | Renders |
|---------------|------------------------------------------------------|-------------------------------------------------|---------|
| `label`       | The name of a field or a value                       | 12px (mobile: the input label size), 500, label color | `span` |
| `description` | A sentence or two under a heading or a field         | Small, muted, line height 1.45, own line        | `span`  |
| `caption`     | Metadata next to a name: a count, a date, a version  | Small, muted                                    | `span`  |
| `code`        | Ids, field names, inline code                        | Mono, 0.9em                                     | `span`  |

The Default look column gives the defaults of the `--xh-text-{type}-*` vars. See [Styling](#styling).

A caption and a description share a small, muted look but play different roles. A caption is
short metadata that sits inline, next to the name it describes: `12 positions`, `Updated 2 minutes
ago`. A description is a sentence or two that explains something, on its own line below a heading
or a field. If the text is a phrase beside a name, use a caption. If it reads as prose, use a
description.

Every type wraps by default. In a tight row, set `truncate` on a caption to keep it to one line with
an ellipsis, or `flex: 'none'` to keep it whole while its neighbors shrink.

`text` renders a `span` for every type, so it is valid inside any element that holds text. A
description takes `display: block`, so it starts on its own line. `text` with no `type` renders body
text.

## Headings

`heading` renders an h-tag, h3 by default. Its `level` sets both the tag and the look. A plain
`h2()` and `heading({level: 2})` look the same, because Hoist styles every h-tag by level. Use
`heading` for its props, such as `intent`, `muted`, `caps` and `lineClamp`, and where a heading sits
inside a layout. A plain h-tag has an outer margin, from `--xh-heading-margin`. A `heading` has
none, so its layout spaces it.

| Level | Desktop | Mobile | Weight |
|-------|---------|--------|--------|
| 1     | 24px    | 28px   | 600    |
| 2     | 20px    | 24px   | 600    |
| 3     | 16px    | 20px   | 600    |
| 4     | 14px    | 18px   | 500    |
| 5     | 13px    | 16px   | 500    |
| 6     | 12px    | 14px   | 500    |

The shared `--xh-heading-*` vars set the font family, text color, weight, line height and margin of
every level. Each level sets `--xh-heading-{level}-font-size` and `--xh-heading-{level}-font-weight`.
The table shows their defaults. Levels 4 to 6 sit 100 lighter than `--xh-heading-font-weight`, so
one change to that var moves every level.

## Props

- **`intent`** and **`color`** set the text color from a [color family](../../docs/theming.md#color-families):
  its `-text-color` member, or `-muted-text-color` when muted. `color` takes a registered name or
  any CSS color, and wins over `intent`.
- **`muted`** sets muted contrast, in whatever color applies. Descriptions and captions are muted
  by default. Pass `muted: false` to show them at full contrast.
- **`caps`** applies the `.xh-caps` look, which wins over the type's or level's size and weight.
- **`truncate`** keeps the text to one line with an ellipsis.
- **`lineClamp`** clamps the text to that many lines, with an ellipsis. It wins over `truncate`.
- Layout props, such as `flex` and `maxWidth`, set the style, as on a `Box`.

## Styling

Each type reads its own vars, in `vars.scss` beside `--xh-caps-*`: `--xh-text-label-*`, `--xh-text-description-*`, `--xh-text-caption-*` and `--xh-text-code-*`.
Hoist components read them too. For example, `FormField` labels read `--xh-text-label-*`, and field
messages read `--xh-text-description-*`. The menu heading, property table label and separator label read
`--xh-text-label-text-color`.

The `.xh-text--*` classes give the same look where a component cannot go, such as a grid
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

### Customizing

To restyle a type app-wide, set its vars on `body.xh-app`. To restyle it in one place, set the same
vars on a class of that place. The type then reads them there and nowhere else:

```scss
// App-wide: every label, Hoist's form labels included
body.xh-app {
  --xh-text-label-font-weight: 400;
}

// One place: labels on a colored pill
.my-app-pill {
  --xh-text-label-text-color: var(--xh-white);
}
```

## Common Pitfalls

- **An app class does not override a type's look.** The `.xh-text--*` classes sit under
  `body.xh-app`, like Hoist's other utility classes, so they beat a single app class. A rule such as
  `.my-app-pill {color: white}` on a label loses to the label's color. Set the type's var on that
  class instead, as above.
- **A heading is not a text type.** `text({type: 'heading'})` renders an app type with no look. Use
  `heading` with a `level`.

## Related Packages

- [`/styles/`](../../styles/README.md) - the `--xh-*` vars and the utility classes
- [`/docs/theming.md`](../../docs/theming.md) - color families, `Colors` and type sizes
