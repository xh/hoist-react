# Layout Package

## Overview

The `/cmp/layout/` package provides foundational flexbox-based containers for building application
layouts. These components handle positioning, sizing, and arrangement of content using CSS flexbox,
forming the structural backbone of Hoist applications.

Each layout component exports both a React component (PascalCase) and an element factory
(camelCase). The Tags factories and `hspacer` / `vspacer` are factories only.

## Core Components

### VBox / HBox / Box

Flexbox containers with layout prop support.

```typescript
import {vbox, hbox} from '@xh/hoist/cmp/layout';

// Vertical layout (column direction)
vbox({
    padding: 10,
    children: [header(), content(), footer()]
})

// Horizontal layout (row direction)
hbox({
    children: [sidebar(), mainContent()]
})
```

**All Box variants provide:**
- `display: flex` with `overflow: hidden` and `position: relative`
- All flexbox layout props via the `BoxProps` interface (see [Layout Props](#layout-props-boxprops))
- Pass-through of standard HTML div attributes

**Prefer `vbox` and `hbox`** over bare `box` — they make layout direction explicit. `box` applies
`display: flex` with the CSS default direction (row) but does not communicate that intent clearly.

### VFrame / HFrame / Frame

Flexing containers that stretch to fill their parent via `flex: auto`.

```typescript
import {vframe, hframe} from '@xh/hoist/cmp/layout';

// Vertical frame (stretches and arranges children vertically)
vframe({
    children: [toolbar(), grid()]
})

// Horizontal frame (stretches and arranges children horizontally)
hframe({
    children: [leftPanel(), rightPanel()]
})
```

**Key difference from Box variants:** Frame adds `flex: auto`, making it stretch to consume
available space in its parent container. Use Frame variants for content areas that should grow;
use Box variants when you need explicit size control.

**Prefer `vframe` and `hframe`** over bare `frame` for the same reason as above — they make
layout direction explicit.

### Viewport

Full-screen container for the application root.

```typescript
import {viewport} from '@xh/hoist/cmp/layout';

viewport({
    children: vframe({
        children: [appHeader(), appContent(), appFooter()]
    })
})
```

**Viewport provides:**
- `position: fixed` to fill the entire browser window
- Standard starting point for application layout

### Spacer / Filler

Spacing utilities for flexbox layouts.

```typescript
import {spacer, filler, hspacer, vspacer} from '@xh/hoist/cmp/layout';

// Fixed spacer (flex: none)
hbox({
    children: [
        leftButton(),
        hspacer(20),    // 20px horizontal space
        rightButton()
    ]
})

// Flexible filler (flex: auto) - pushes items apart
toolbar({
    children: [
        button({text: 'Save'}),
        filler(),       // Stretches to push the Cancel button to the right
        button({text: 'Cancel'})
    ]
})

// Vertical spacer
vbox({
    children: [
        header(),
        vspacer(10),    // 10px vertical space
        content()
    ]
})
```

| Component | Purpose |
|-----------|---------|
| `spacer` | Generic fixed-size spacer (`flex: none`) |
| `hspacer(px)` | Horizontal spacer with specified width |
| `vspacer(px)` | Vertical spacer with specified height |
| `filler` | Stretches to fill available space (`flex: auto`) |

### Placeholder

Styled empty-state container for areas without content.

```typescript
import {placeholder} from '@xh/hoist/cmp/layout';

// Show placeholder when no selection
model.selectedRecord
    ? detailPanel({record: model.selectedRecord})
    : placeholder('Select a record to view details')
```

**Use cases:**
- Detail panels without a current selection
- Conditional content areas before data loads
- Empty states with muted, standard styling

### Separator

A rule that divides content, with an optional label. The props are documented in
`Separator.ts`.

```typescript
import {separator, hbox, vbox} from '@xh/hoist/cmp/layout';

// A rule between the sections of a column
vbox({
    gap: 10,
    children: [summary(), separator(), details()]
})

// A labeled rule that introduces the section after it
separator({label: 'Settlement', labelPosition: 'start'})

// A vertical rule between the items of a row
hbox({
    gap: 10,
    children: [positionCount(), separator({vertical: true}), orderCount()]
})

// A vertical rule with a short label between two choices
hbox({
    gap: 10,
    children: [loginForm(), separator({vertical: true, label: 'or'}), ssoButton()]
})
```

A horizontal separator takes the width of its container, or in a flex row the width the other
items leave free. A vertical one takes the height of its row, so use it in an `hbox` or another
flex row. It has `role="separator"`, named by its label when it has one. The separator has no outer
margin. Space it with a `gap` on its container, a `margin` layout prop, or the
`--xh-separator-margin` CSS variable. The other `--xh-separator-*` variables set its color,
thickness and label style.

For a divider between toolbar items, use `toolbarSep` from `@xh/hoist/desktop/cmp/toolbar`.

### TileFrame

Auto-arranging tile container that positions children as equally-sized tiles.

```typescript
import {tileFrame} from '@xh/hoist/cmp/layout';

tileFrame({
    desiredRatio: 1.5,        // Width/height ratio for tiles (1.5 = wider than tall)
    spacing: 10,              // Gap between tiles in px
    minTileWidth: 200,        // Minimum tile width
    maxTileWidth: 400,        // Maximum tile width
    minTileHeight: 150,       // Minimum tile height
    maxTileHeight: 300,       // Maximum tile height
    onLayoutChange: (layout) => console.log(layout),
    children: [
        chartTile(),
        gridTile(),
        summaryTile(),
        alertsTile()
    ]
})
```

**TileFrame features:**
- Automatically arranges children in a grid
- Maintains consistent tile sizes
- Responds to container resizing
- Optimizes layout to minimize empty space while respecting constraints
- Reports layout changes via callback

### Tags

HTML element factories for common tags.

```typescript
import {div, span, img, a, p, h1, h2, h3, h4} from '@xh/hoist/cmp/layout';

div({
    className: 'my-container',
    children: [
        h1('Title'),
        p('Description text...'),
        a({href: '/details', children: 'View details'})
    ]
})
```

These factories provide Hoist-style element creation for standard HTML elements, accepting
config objects with `children`.

## Layout Props (BoxProps)

All layout components accept common sizing and flexbox CSS properties as **top-level props** rather
than requiring nested `style` objects. This keeps component configuration clean and consistent with
Hoist's declarative element factory pattern. The frames, `spacer` and `filler` fix their own `flex`,
and the V/H variants fix `flexDirection`. Those props passed to them are ignored.

**Numbers for sizes, margins, padding and `gap` become pixels.** Flex numbers such as `flex: 1` or
`flexGrow: 2` stay unitless. Give `flexBasis` a string with a unit, such as `'200px'`.

```typescript
// Hoist style - clean and concise
vbox({
    width: 300,
    padding: 10,
    gap: 8,
    children: [...]
})

// Equivalent React style object - more verbose
<div style={{width: '300px', padding: '10px', gap: '8px', display: 'flex', flexDirection: 'column'}}>
    ...
</div>
```

**Multi-value strings are also supported** for margin and padding, with numeric values in the
string converted to pixels:

```typescript
padding: '10 20'        // becomes '10px 20px'
margin: '0 auto'        // becomes '0px auto' - 'auto' is kept
padding: '10 20 10 20'  // becomes '10px 20px 10px 20px'
```

**Supported properties:**

| Prop | CSS Property | Description |
|------|--------------|-------------|
| `flex` | flex | Shorthand flex (e.g., `'auto'`, `'none'`, `1`) |
| `flexGrow` | flex-grow | Grow factor |
| `flexShrink` | flex-shrink | Shrink factor |
| `flexBasis` | flex-basis | Initial size |
| `flexDirection` | flex-direction | `'row'`, `'column'`, etc. |
| `flexFlow` | flex-flow | Shorthand direction and wrap |
| `flexWrap` | flex-wrap | `'wrap'`, `'nowrap'` |
| `alignItems` | align-items | Cross-axis alignment |
| `alignContent` | align-content | Multi-line alignment |
| `alignSelf` | align-self | Self alignment |
| `justifyContent` | justify-content | Main-axis alignment |
| `gap` | gap | Gap between items |
| `width` | width | Element width |
| `height` | height | Element height |
| `minWidth` | min-width | Minimum width |
| `maxWidth` | max-width | Maximum width |
| `minHeight` | min-height | Minimum height |
| `maxHeight` | max-height | Maximum height |
| `padding` | padding | Padding (all sides) |
| `paddingTop` | padding-top | Top padding |
| `paddingRight` | padding-right | Right padding |
| `paddingBottom` | padding-bottom | Bottom padding |
| `paddingLeft` | padding-left | Left padding |
| `margin` | margin | Margin (all sides) |
| `marginTop` | margin-top | Top margin |
| `marginRight` | margin-right | Right margin |
| `marginBottom` | margin-bottom | Bottom margin |
| `marginLeft` | margin-left | Left margin |
| `overflow` | overflow | Overflow behavior |
| `overflowX` | overflow-x | Horizontal overflow behavior |
| `overflowY` | overflow-y | Vertical overflow behavior |
| `textOverflow` | text-overflow | Clipped text treatment, e.g. `'ellipsis'` |
| `position` | position | Position type |
| `top` | top | Top offset |
| `left` | left | Left offset |
| `display` | display | Display type |

`margin`, `padding`, their per-side variants, and `gap` also accept `true` for the standard app
padding (`var(--xh-spacing)`). A `false` value is treated as unset.

### Supporting Layout Props in a Custom Component

A component that accepts layout props must do three things, and all three must agree. If it skips
one, a caller can pass `width: 150` and see it silently ignored.

1. **Declare them.** Extend `LayoutProps` in the props interface, so that callers can pass them
   without a type error.
2. **Apply them to the rendered element.** Spread them onto a component that handles layout props
   itself, such as `box`, `hbox`, `vbox`, or `frame`. Or set them as the `style` of a DOM element.
   Never spread them onto a DOM element factory like `div` or `span`. React then renders each one
   as an HTML attribute, such as `width="150px"`, which CSS ignores.
3. **Flag an input as sizeable.** Inputs set `(MyInput as any).hasLayoutSupport = true` after the
   component definition. `FormField` reads this flag on desktop and mobile. It gives a flagged
   input a slot that flexes to fill the field, and the input fills that slot unless it sets its own
   `width` or `flex`. Set the flag only on an input that applies its layout props as in step 2.

```typescript
const [layoutProps, restProps] = splitLayoutProps(props);

// ✅ A component that handles layout props itself
hbox({...layoutProps, className, children});

// ✅ The style of a DOM element
div({style: layoutProps, className, children});

// ❌ Each prop becomes an HTML attribute - the element renders at its natural size
div({...layoutProps, className, children});
```

The `style` form is safe because `getLayoutProps()` returns a style object. Each key is a CSS
property name, and the function converts each value to valid CSS (see the conversions above).
`Box`, `Card`, and `Badge` apply layout props as `style` in the same way.

Relay only the non-layout props (`getNonLayoutProps()`, or the second value from
`splitLayoutProps()`) to any inner component. Layout props then size the outer element only.

To check the result, inspect the rendered element in a browser. Each layout prop must appear in the
element's `style` attribute, not as an attribute of its own.

## Common Patterns

### Basic Application Layout (Desktop)

This desktop example shows how cross-platform layout components structure an application viewport:

```typescript
import {viewport, vframe, hframe, frame} from '@xh/hoist/cmp/layout';
import {appBar} from '@xh/hoist/desktop/cmp/appbar';

viewport({
    children: vframe({
        children: [
            appBar(),                         // Desktop navigation bar
            hframe({
                children: [
                    navPanel({width: 250}),   // Fixed-width sidebar
                    frame({children: mainContent()})  // Flexible main area
                ]
            })
        ]
    })
})
```

### Empty State with Placeholder

```typescript
import {placeholder} from '@xh/hoist/cmp/layout';
import {Icon} from '@xh/hoist/icon';

// Detail panel shows placeholder when no selection
model.selectedRecord
    ? detailView({record: model.selectedRecord})
    : placeholder(Icon.user(), 'Select a user to view details')
```

When the first child of a placeholder is an icon, it receives special styling - enlarged, muted,
and spaced above the text - creating a polished empty-state UI with minimal code.

## Related Packages

- [`/core/`](../../core/README.md) - `hoistCmp.withFactory()`, `BoxProps` interface, `HoistProps`
- `/desktop/cmp/panel/` - Desktop Panel component with title bars and toolbars
- `/mobile/cmp/panel/` - Mobile Panel component
