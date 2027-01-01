# Theming

Hoist's light and dark themes come from a small set of color roles, declared as CSS variables in
`styles/vars.scss`. This doc is for two readers: an app developer who wants to use or re-skin the
theme, and a maintainer or agent who changes Hoist's own styles.

It covers color, type sizes and shadows. The dark theme is the `xh-dark` class on `body`. For how that class,
`--xh-*` variables, override selectors and names work, see [`/styles/`](../styles/README.md).

## The Color Model

Theme colors come in four groups:

- **Neutral ramp** - twelve gray steps, `--xh-neutral-0` to `--xh-neutral-11`, for surfaces,
  borders and text. Two seeds, `--xh-neutral-hue` and `--xh-neutral-tint`, drive every step.
- **Selection blue** - a fixed blue near OKLCH hue 245 for selected, highlighted and hovered rows
  and items, in `--xh-bg-highlight` and `--xh-grid-row-hover-bg`. The seeds do not change it.
- **Intents** - one fill color each for `primary`, `success`, `warning` and `danger`, in
  `--xh-intent-<name>`. Hoist derives the other shades of an intent from its fill.
- **Named colors** - eight colors for decoration and identity: `blue`, `green`, `teal`, `purple`,
  `pink`, `red`, `orange` and `yellow`, in `--xh-<color>`.

Intents and named colors are both [color families](#color-families): a base color and the members
Hoist derives from it.

Hoist writes these colors in OKLCH. Its lightness number tracks perceived lightness, so a re-tint
that keeps each lightness also keeps the contrast between colors.

Which color to reach for:

- A surface, border or text: a theme role such as `--xh-bg` or `--xh-text-color-muted`.
- Meaning, such as an error or a primary action: an intent.
- Decoration with no meaning, such as a tag color: a named color such as `--xh-blue`.
- A chart series: `--xh-chart-color-1` to `-10`.

Do not use a named color or a chart color to show status. The named and chart colors do not follow
the neutral seeds or the intent fills - see [Colors Outside the System](#colors-outside-the-system).

## The Neutral Ramp

Each theme declares its own twelve steps. A step does one job, and in the dark theme a job can sit
one step higher. L is the OKLCH lightness of the step.

| Step | Light job                           | Light L | Dark job                            | Dark L |
|------|-------------------------------------|---------|-------------------------------------|--------|
| 0    | Page                                | 1       | Sunken: wells                       | 0.135  |
| 1    | Stripe, subtle fill                 | 0.985   | Page                                | 0.17   |
| 2    | Chrome: toolbars, app bar, sidebars | 0.968   | Stripe                              | 0.195  |
| 3    | Hover fill                          | 0.94    | Chrome: toolbars, app bar, sidebars | 0.225  |
| 4    | Hairlines                           | 0.915   | Raised, hover fill                  | 0.265  |
| 5    | Quiet border                        | 0.87    | Hairlines                           | 0.31   |
| 6    | Defined border, tracks              | 0.8     | Border, tracks                      | 0.37   |
| 7    | Control outline                     | 0.63    | Control outline                     | 0.53   |
| 8    | Muted text                          | 0.51    | Muted text                          | 0.72   |
| 9    | Label text                          | 0.45    | Label text                          | 0.8    |
| 10   | Body text                           | 0.31    | Body text                           | 0.94   |
| 11   | Strong text                         | 0.24    | Strong text                         | 0.98   |

Three seeds drive the ramp:

| Seed                  | Default                 | Effect                                                         |
|-----------------------|-------------------------|----------------------------------------------------------------|
| `--xh-neutral-hue`    | 232 light, 245 dark     | OKLCH hue of every step                                        |
| `--xh-neutral-tint`   | 1                       | Multiplier on the chroma of every step. 0 gives a pure gray.   |
| `--xh-neutral-depth`  | 0, dark theme only      | Lightness added to dark steps 0 to 7. Text steps do not move.  |

The dark theme sets its own hue, to match the selection blue. `--xh-neutral-depth` also lifts the
dark fills that sit on a surface, such as `--xh-bg-highlight`.

The main theme vars read fixed steps: `--xh-text-color` step 10, `--xh-text-color-muted` step 8 and
`--xh-text-color-highlight` step 11. `--xh-border-color` reads step 5 in the light theme and step 6
in the dark theme, where step 5 is hard to see. Step 8 takes its lightness from
`--xh-text-lightness-muted`, which muted text in a color also reads.

**Rule for Hoist styles:** a gray is a ramp step, chosen by its job. Where no step fits, as with
the standard button grays, write an `oklch()` that reads `--xh-neutral-hue` and
`--xh-neutral-tint`, so the color still follows the seeds. Never write a fixed gray, except in
the cases that [Literal Colors in Hoist Styles](#literal-colors-in-hoist-styles) lists. Only
`vars.scss` and `desktop/styles/Base.scss` read steps directly. Component SCSS reads a component
var, such as `--xh-grid-border-color`, that `vars.scss` maps to a step.

## Which Surface to Use

Two surface vars cover almost every background:

| Var           | Light  | Dark   | Use for                                                      |
|---------------|--------|--------|--------------------------------------------------------------|
| `--xh-bg`     | step 0 | step 1 | Content: panels, grids, cards, inputs, menus, dialogs        |
| `--xh-bg-alt` | step 2 | step 3 | Chrome and canvas: toolbars, the app bar, the area around content |

Put what a user reads or edits on `--xh-bg`. Put what frames it on `--xh-bg-alt`. On desktop and
mobile, `--xh-bg-alt` is the toolbar and app bar color in both themes, so an area filled with it
matches a toolbar beside it.

One exception: on mobile in dark theme, `--xh-popup-bg` reads `--xh-neutral-4`, a step above the
page. Mobile dialogs and drawers have no border, so the raised surface sets them apart. Popovers
read the same var.

Component background vars read one of the two: `--xh-grid-bg` reads `--xh-bg`, and
`--xh-toolbar-bg` reads `--xh-bg-alt`. A new background should do the same, so that it follows an
app's change to either surface. Selected items read `--xh-bg-highlight`, from the selection blue.

## Color Families

A color family is a set of CSS vars derived from one base color. The `color-family` mixin in
`styles/helpers.scss` writes the family, and `vars.scss` uses it for each named color and intent.

| Member                  | Derived as                                                   | Use                                |
|-------------------------|--------------------------------------------------------------|------------------------------------|
| `--<color>`             | The base                                                     | Fills, icons on their own          |
| `-muted`                | Lightness 0.54, chroma times `--xh-muted-chroma`             | Quieter fills, muted icons         |
| `-light`, `-dark`       | Base lightness plus 0.12 and minus 0.1                       | Hover and pressed fills            |
| `-text-color`           | Lightness `--xh-text-lightness`                              | Text in the color, icons beside it |
| `-muted-text-color`     | Lightness `--xh-text-lightness-muted`, muted chroma          | Muted text in the color            |
| `-label-color`          | White below base lightness 0.62, else black                  | Text on the base fill              |
| `-tint`, `-tint-strong` | Base at alpha `--xh-tint-alpha` and `--xh-tint-strong-alpha` | Tints behind content               |

The `-tint` members are not related to `--xh-neutral-tint`, the chroma seed of the neutral ramp.

Three vars hold the rules every family shares. The dark theme changes the two lightness vars, so no
color writes a dark text color of its own.

| Var                         | Light | Dark | Effect                                         |
|-----------------------------|-------|------|------------------------------------------------|
| `--xh-text-lightness`       | 0.48  | 0.76 | Lightness of every `-text-color`               |
| `--xh-text-lightness-muted` | 0.51  | 0.72 | Lightness of muted text, neutral or in a color |
| `--xh-muted-chroma`         | 0.5   | 0.5  | Chroma multiplier for `-muted` members         |

The named colors have one base for both themes. Each base has lightness 0.54 and chroma 0.16, except
teal at chroma 0.09, the most that sRGB holds for teal at that lightness. Orange (0.68, chroma 0.17)
and yellow (0.8) are lighter, so they read as orange and yellow and take a black label. As icons on
the light page, yellow falls under 3:1 and orange only just clears it, so use them as fills.

The utility classes match the var names. `.xh-<color>`, `-muted`, `-light` and `-dark` set `color`
to a fill shade, for an icon or graphic. `.xh-<color>-text-color` and `-muted-text-color` set text.
The same classes exist for each intent, such as `.xh-intent-warning-text-color`.

Three semantic aliases name a use, not a color. The `color-alias` mixin points every member of an
alias at the members of another color.

| Alias           | Default               | Read by                                                                   |
|-----------------|-----------------------|---------------------------------------------------------------------------|
| `--xh-positive` | `--xh-intent-success` | `--xh-pos-val-color`: `.xh-pos-val` and the `colorSpec` of number formats |
| `--xh-negative` | `--xh-intent-danger`  | `--xh-neg-val-color`: `.xh-neg-val`                                       |
| `--xh-accent`   | `--xh-orange`         | `--xh-text-color-accent`                                                  |

To remap an alias, use `Colors` as [Colors by Name](#colors-by-name) describes. A CSS override of
`--xh-positive` changes only its base, because its other members read the target's.

### An App's Own Color

Include the mixins on `body` in the app's theme file. Use the app's own prefix, not `--xh-`.

```scss
@use '@xh/hoist/styles/helpers' as xh;

body.xh-app {
  @include xh.color-family(app-rates, oklch(0.54 0.09 185));
  @include xh.color-classes(app-rates);

  &.xh-dark {
    --app-rates: oklch(0.62 0.1 185);
  }
}
```

To change one member in one theme, set that member and leave the others to derive. Set the family
on `body`: a member computed there does not follow a base that a descendant element overrides.

### Colors by Name

`Colors`, in `@xh/hoist/core`, maps a name to a family, so code and data can name a color. The
built-in names are the three semantic aliases, the four intents and the eight named colors. Register
an app's color at startup:

```typescript
Colors.register({name: 'rates', cssVar: '--app-rates'}); // a family written in app SCSS
Colors.register({name: 'client', color: brandColor, darkColor: brandDarkColor}); // set at runtime
Colors.register({name: 'positive', alias: 'red'}, {replace: true}); // remap a semantic alias
```

A color set at runtime has no SCSS. Hoist writes its family as vars on `body`, as
`--xh-app-color-<name>` and its members. An alias also gets its family there, as var references to
its target, so a remapped `positive` writes `--xh-positive` and its members.

Each color has a `label` and a `group` for pickers such as `ColorInput`. `Colors.list()` returns
them in picker order: `semantic`, `intent`, `palette`, then `app`, the default group for an app's
color. A picker heads each group with its label: "Values", "Status", "Colors" and "Other" for the
built-in groups. Relabel a group for every picker with `Colors.registerGroup()`, such as
`Colors.registerGroup({name: 'app', label: 'Brand'})`. Call it at startup, from the app or from a
package that several apps share.

The `color` prop of `Chip`, `Badge`, `Icon`, `Text` and `Heading` takes a name, or any CSS color. A name gives the
family's vars. Any other color gets a family derived from it, so its text is still lit for each
theme. An unknown name that is not a CSS color logs a warning, and the component draws no color.

A chart `ChartColor` also takes a registered name, and draws the base of its family. Chart series
without a color still take the chart palette, as
[Colors Outside the System](#colors-outside-the-system) describes.

`Colors.resolve(name, member)` returns CSS for one member, such as
`Colors.resolve('rates', 'tint')`. `Colors.resolveColor(name, member)` returns the color it
computes to now, as `rgb()` or `rgba()`, for a consumer that cannot read CSS vars, such as a
canvas or a Highcharts config built by hand. Call it again after a theme change.
`Colors.validate()` and `Colors.getSchema()` check a color stored as data, which takes a
registered name or a hex color.

## Intent Colors

Each intent has one fill per theme in `--xh-intent-<name>`, for `primary`, `success`, `warning` and
`danger`. An intent is a [color family](#color-families), so it has every member of a family, with a
white `-label-color`. Hoist also derives these shades from the fill:

| Shade                   | Derived as                                         | Use                                  |
|-------------------------|----------------------------------------------------|--------------------------------------|
| `-darker`, `-darkest`   | Fill lightness minus 0.05 and 0.1                  | Hover and pressed fills              |
| `-lighter`, `-lightest` | Lightness 0.86 and 0.95 light, 0.76 and 0.84 dark  | Pale fills in light, bright shades in dark |

Two rules decide which shade to read:

- **Text reads `-text-color`. Icons and graphics read the fill.**
- **A label on a fill is white.** Each fill is dark enough for a white label, with the one
  exception listed in [Contrast Rules](#contrast-rules).

The `.xh-intent-<name>` utility classes and the `intent` prop of an `Icon` set `color` to the fill.
Use them for icons. For intent-colored text, see [Color Families](#color-families).

The `neutral` intent is different. Its five shades, `--xh-intent-neutral` and its `-darker`,
`-darkest`, `-lighter` and `-lightest`, are each set on their own with the ramp seeds. It has no
`-text-color`. Banners and the hover tint of minimal header buttons read it. Standard buttons read
their own `--xh-button-bg*` vars.

## Contrast Rules

Hoist's default themes meet these WCAG contrast ratios in both themes. Check them after a change to
a fill, a ramp step or a text var.

- Body text (`--xh-text-color`) and muted text (`--xh-text-color-muted`): 4.5:1 on `--xh-bg`,
  `--xh-bg-alt` and the hover fill.
- Text in a color (`-text-color` and `-muted-text-color`): 4.5:1 on `--xh-bg`.
- A white label on an intent fill: 4.5:1. The one exception is the light `warning` fill, at 4.2:1.
- A named color's `-label-color` on its base, and a white label on its `-muted`, such as a version
  bar: 4.5:1.
- The focus ring (`--xh-focus-outline-color`): 3:1 on `--xh-bg` and `--xh-bg-alt`.

Text in a color family and the focus ring take a fixed lightness: `-text-color` reads
`--xh-text-lightness`, and the focus ring takes `--xh-intent-primary` at lightness 0.6. A new fill
changes their hue but not their lightness.

## Recipes for Apps

Set overrides on `body.xh-app`, and nest `&.xh-dark` for dark values. A value set on
`body.xh-app` alone applies to both themes and replaces Hoist's own dark default. See
[Overriding `--xh-*` Variables](../styles/README.md#overriding---xh--variables) for why this
selector wins.

### Re-tint a Theme

Set the seeds. Every gray, border, surface and text color follows. Each step keeps its lightness,
so contrast between steps holds.

```scss
body.xh-app {
  --xh-neutral-hue: 160;
  --xh-neutral-tint: 2;
}
```

This hue applies to both themes. To keep a separate dark hue, set it again under `&.xh-dark`. To
lift every dark surface and border together, set `--xh-neutral-depth` there too, for example to
`0.03`.

The seeds do not change the selection blue. Set `--xh-bg-highlight` and
`--xh-grid-row-hover-bg` for each theme if they should match the new hue.

### Change an Intent Color

Set one fill for each theme. Hoist derives the hover, pressed, tint and text shades.

```scss
body.xh-app {
  --xh-intent-primary: oklch(0.45 0.13 160);

  &.xh-dark {
    --xh-intent-primary: oklch(0.55 0.15 160);
  }
}
```

Keep each fill dark enough for a white label. Hoist's own fills sit between 0.45 and 0.6
lightness. To set one derived shade yourself, override it directly, for example
`--xh-intent-primary-darker`.

### Scope a Color Change to Part of an App

Hoist computes the ramp steps and intent shades on `body`, so a seed or a fill set on a smaller
element does not reach them. To restyle one area, set the component vars that its components read:

```scss
.my-report-panel {
  --xh-panel-bg: var(--xh-bg-alt);
  --xh-grid-bg: var(--xh-bg-alt);
  --xh-grid-header-bg: var(--xh-bg-alt);
}
```

See [Scoped Overrides](../styles/README.md#scoped-overrides) for how derived vars behave.

## Add or Change a Themed Variable

For maintainers changing Hoist's own styles:

1. Name the var by the [naming grammar](../styles/README.md#naming-conventions).
2. Declare it in `styles/vars.scss` on `body`. Give it a default that reads a role: a ramp step, a
   surface, a theme text color or an intent shade. Do not write a literal color.
3. Read the new var from the component SCSS, not the role behind it, so apps can override the one
   component.
4. Add a `&:where(.xh-dark)` override only when the role differs in dark. Check the ramp table:
   a job can sit on another step in dark. Keep the `:where()`, so an app override on
   `body.xh-app` still wins.
5. For text in an intent color, read `-text-color`. For an icon or a fill, read the fill.
6. Check the [Contrast Rules](#contrast-rules) in both themes.
7. Add a `✨ Styles` changelog entry, as [Changelog Format](./changelog-format.md) describes.

## Type Sizes

Hoist sets text in a few fixed sizes and sets its bars and grid rows on shared heights. Each
default is a CSS variable, or for grid heights a static property. The defaults are tuned to work
together, so change one only for a specific need of the app.

### Text Sizes

Each size is a whole number of pixels. A size is a variable of its own: it does not scale from
`--xh-font-size`.

| Var                      | Desktop | Mobile | Use for                                         |
|--------------------------|---------|--------|-------------------------------------------------|
| `--xh-font-size`         | 13px    | 16px   | Body text, standard buttons and inputs          |
| `--xh-font-size-large`   | 16px    | 19px   | Desktop titles, mobile large buttons and inputs |
| `--xh-font-size-compact` | 11px    | 14px   | Compact buttons, inputs and toolbars            |
| `--xh-font-size-small`   | 11px    | 13px   | Captions and caps labels                        |

Component vars read these sizes, such as `--xh-title-font-size` and `--xh-button-compact-font-size`.
A few sizes sit between two steps. The label text type, which `FormField` labels read, is 12px on
desktop. Large desktop buttons and inputs are 14px. See the [text types](../cmp/text/README.md) for
the sizes of headings, labels, descriptions, captions and code. Headings, plain h-tags included,
read a size and a weight for each level from the `--xh-heading-*` vars.

`--xh-line-height` sets the line height of desktop body text. It is a ratio, `calc(18 / 13)`, which
gives 18px lines for 13px text. A ratio follows the text size of each element.

For emphasis, Hoist uses medium weight (500) on regular text: grid headers, `FormField` labels and
caps labels. On desktop, panel and dialog titles are regular weight at the large size. On mobile,
titles take the body size, and dialog titles are weight 600.

**Rule for Hoist styles:** read a size var. Do not multiply `--xh-font-size` to make a new size,
because the result is a fraction of a pixel. If no var fits, write a whole pixel value in a
component var in `vars.scss`, with a mobile value where the component renders on mobile.

### Heights

Desktop bars, controls and grid headers share a ladder of heights. Elements on the same step line
up when two panels sit side by side. A standard grid header lines up with a compact toolbar or
compact panel header, and a standard toolbar lines up with a standard panel header.

| Height | Elements                                                                  |
|--------|---------------------------------------------------------------------------|
| 20px   | Tiny grid header                                                          |
| 24px   | Compact grid header, compact buttons and inputs                           |
| 28px   | Standard grid header, compact toolbar, compact panel header, tab strip    |
| 32px   | Large grid header                                                         |
| 38px   | Standard toolbar, standard panel header                                   |

Standard buttons and inputs are 30px, and large ones are 38px. The grid draws a 1px line under its
header, so the `AgGrid.HEADER_HEIGHTS` values are 1px less than the heights in the table.

### Grid Sizing Modes

The four sizing modes are two pairs. Tiny and compact share a text size, as standard and large do.
Within a pair, the modes differ by row height and cell padding. A change of mode within a pair
keeps the text and changes only its spacing.

| Desktop          | Tiny | Compact | Standard | Large |
|------------------|------|---------|----------|-------|
| Text             | 11px | 11px    | 13px     | 13px  |
| Row height       | 16px | 20px    | 26px     | 30px  |
| Group row height | 16px | 20px    | 24px     | 26px  |
| Header height    | 20px | 24px    | 28px     | 32px  |
| Cell padding     | 2px  | 6px     | 8px      | 12px  |

Text and padding are CSS vars: `--xh-grid-font-size`, `--xh-grid-cell-padding-inline` and their
`-large`, `-compact` and `-tiny` variants. Heights are the static maps `AgGrid.ROW_HEIGHTS`,
`AgGrid.GROUP_ROW_HEIGHTS` and `AgGrid.HEADER_HEIGHTS`, each with a `_MOBILE` twin. Mobile grids
have their own text sizes and taller rows.

On desktop, tiny and compact grids track their text tighter, with `--xh-grid-tiny-letter-spacing`
and `--xh-grid-compact-letter-spacing` at `-0.02em`. This recovers some width at the small size.
Mobile grids use normal spacing.

### Glyph Forms

`--xh-font-feature-settings` sets the OpenType features of all text. The default is `'tnum'`,
tabular digits, so that numbers line up in a column.

Grids and their inline cell editors read `--xh-grid-font-feature-settings`, which defaults to
the app var. Set it to give grids features that other text does not use. For example, Hoist's
default Inter font has open digits (`ss01`) and an `I`, `l` and `1` that differ (`ss04`):

```scss
body.xh-app {
  --xh-grid-font-feature-settings: 'tnum', 'ss01', 'ss04';
}
```

Feature codes belong to a font. `ss01` selects other glyphs in another font, or nothing. An app
that changes its font must review any feature codes it sets.

### Recipes for Type

These recipes are for an app with a specific need. A theme shared by a client's apps belongs in that
client's plugin. Set each override on `body.xh-app`. A value set there also applies to a mobile
client that loads the same stylesheet. To change desktop only, use `body.xh-app:not(.xh-mobile)`.

To change the text size of the whole app, set all four sizes. Set `--xh-line-height` only if the
default ratio does not suit the new size.

```scss
body.xh-app {
  --xh-font-size: 14px;
  --xh-font-size-large: 17px;
  --xh-font-size-compact: 12px;
  --xh-font-size-small: 12px;
}
```

To give grids roomier rows, set the height maps in `Bootstrap.ts`. The maps are not typed, so the
code casts `AgGrid`. If you also set `HEADER_HEIGHTS`, keep each value 1px under a bar height, so
that headers still line up with the bars beside them.

```typescript
import {AgGrid} from '@xh/hoist/cmp/ag-grid';

Object.assign(AgGrid as any, {
    ROW_HEIGHTS: {large: 34, standard: 30, compact: 24, tiny: 18}
});
```

To give compact grids their own text size, set `--xh-grid-compact-font-size`. Set
`--xh-grid-large-font-size` the same way for large grids.

To make dialog titles heavier than panel titles, set `--xh-popup-title-font-weight`. To change
both, set `--xh-title-font-weight`. On mobile, dialog titles are weight 600 and do not read
`--xh-title-font-weight`. Set `--xh-popup-title-font-weight` to change them.

## Shadows

Shadows are a system of one tone, one dark-theme multiplier and three elevation levels. An element
takes the level for how high it sits. It does not pick its own offset, blur or alpha.

**Tone.** `--xh-shadow-color` is an `oklch()` with a fixed low lightness that reads
`--xh-neutral-hue` and `--xh-neutral-tint`. A re-tint reaches shadows too. It stays dark in both
themes, so a shadow reads on any surface.

**Elevation.** Each level fixes offset, blur and alpha together. A higher element casts a larger,
softer shadow.

| Var                     | Level   | Use for                                                       |
|-------------------------|---------|---------------------------------------------------------------|
| `--xh-box-shadow-small` | Small   | A control or badge on its surface: the app bar, a splitter badge |
| `--xh-box-shadow`       | Default | Content raised off its surface: a card, a PDF page, a dragged chip, a tooltip |
| `--xh-box-shadow-large` | Large   | Anything that floats over the app: a popover, menu, toast, dialog, drawer or docked panel |

Small is one tight layer. Default and large have a close key layer and a wider ambient layer.

**Dark theme.** A dark surface absorbs shadow. The dark theme sets `--xh-shadow-alpha-mult` to
2.5, which multiplies the alpha of every level. The shape of each level does not change, and no
level has a dark value of its own. Platform changes nothing: mobile reads the same levels.

**Component vars.** A component keeps its own var, so an app can change one component. The var
maps to a level, as a component color maps to a ramp step:

- `--xh-popup-box-shadow` reads `large`. Dialogs and drawers read it.
- `--xh-popover-box-shadow` reads `--xh-popup-box-shadow`, as the popover bg and border radius
  default to their popup twins.
- `--xh-pdf-viewer-page-shadow` reads the default level.
- `--xh-tooltip-shadow` is a filter, so it chains the default level's two layers as
  `drop-shadow()` functions.

**The popover halo.** In dark theme, `--xh-popover-box-shadow` adds a 3px dark ring around the
popup shadow. It keeps the lighter popover border legible over light content. It belongs to the
popover frame, so only an element with that frame reads it, such as a popover, a select menu or a
toast with no intent. Any other floating element reads `--xh-box-shadow-large`, so it never gets
the ring.

**Edges and control shading.** Rings, hairlines and inset shading are not elevation. They read the
tone at a fixed alpha that does not take the multiplier. Controls such as buttons and sliders cast
a tight `0 1px 2px` shadow that darkens on hover and press.

## Colors Outside the System

These colors do not follow the seeds or the intent fills. An app that re-tints or re-colors must
set them itself if they should match.

- **Selection blue** - `--xh-bg-highlight`, `--xh-grid-row-hover-bg` and
  `--xh-grid-tree-group-bg` use fixed OKLCH hues near 245.
- **Chart series** - `--xh-chart-color-1` to `-10` are fixed hex colors, one palette per theme.
  Colors 9 and 10 repeat 1 and 2.
- **Tree grid levels** - `--xh-grid-tree-group-level-0-bg` to `-5` use a fixed hue for each level.
- **Named colors** - `--xh-blue`, `--xh-red` and the other named colors have fixed bases. Their
  families derive from the base, and so do `--xh-text-color-accent`, `--xh-bg-highlight-alt`,
  `--xh-grid-cell-changed-bg`, the PDF viewer highlights and the version bars. See [Color
  Families](#color-families). The named grays, such as `--xh-gray`, are not in this list: they read
  ramp steps.
- **TreeMap heat scale** - the red to green color axis of a `TreeMap` is fixed, one scale per
  theme. Highcharts blends between its stops, so they are literal colors.
- **File-type icons** - the `.xh-file-icon-*` classes take the brand color of each file type, so
  a user can recognize the type.
- **Mobile safe areas** - `--xh-viewport-bg` is black in both themes, so the areas of a phone
  screen that an app cannot reach read as off.

### Literal Colors in Hoist Styles

A Hoist stylesheet writes a literal color only in the cases below. Each one has a comment that
gives its reason. These are the only exceptions to the rule against a fixed gray.

- **Scrims** - the dark theme backdrops are black alpha, which dims content without a tint.
- **Forced colors** - none. Rules for high-contrast mode use CSS system colors only.
- **Mask shapes** - the fill of an SVG mask path is a placeholder. A mask uses only its alpha.

These read a var, but at a fixed alpha rather than a ramp step:

- **Shadows and dark edges** - `--xh-shadow-color` at an alpha. See [Shadows](#shadows).
- **Edges on a fill** - rings, hairlines and inset shading darken a fill with `--xh-shadow-color`
  at an alpha. Where a dark-theme fill is too dark for that, they lighten it with `--xh-white` at an
  alpha instead. Either way they read on any fill below them.
- **White on a fill** - a label, check or knob on an intent fill reads `var(--xh-white)`, and one on
  a named color fill reads its `-label-color`. White-alpha washes, links and focus rings on an
  intent fill read `--xh-white` at an alpha, because they read on any intent color.

The `--xh-base-*` vars, which style the shared desktop controls, do follow the seeds. They live
in `desktop/styles/Base.scss`, not `vars.scss`, and exist on desktop only.
