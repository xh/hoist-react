### 🎁 New Features

* Added `Colors`, a registry of named colors in `@xh/hoist/core`, modeled on `Formats`. Apps
  register their own colors, defined in SCSS or set at runtime, and check color names stored as
  data with `Colors.validate()` and `Colors.getSchema()`.
* Added `color` to `Badge` and `Icon`, and `muted` to `Icon`. `color` on `Chip`, `Badge` and `Icon`
  takes a registered color name or any CSS color, and reads the color family in each theme.
* Added `ColorInput`, a desktop input that offers the registered colors as swatches, by group, and
  takes a custom hex. Its value is a color name, which every `color` prop takes. `IntentInput` now
  draws the same swatch.
* Added the semantic aliases `positive`, `negative` and `accent` to `Colors`. Remap one with
  `Colors.register({name: 'positive', alias: 'red'}, {replace: true})`, and `.xh-pos-val`, the
  `colorSpec` of number formats and every `color: 'positive'` follow.
* Added `label` and `group` to color registrations, and `Colors.list()` to read them in picker
  order.
* Added `Colors.resolveColor()`, which returns the `rgb()` color of a family member in the current
  theme, for charts and canvas.
* Added `Text` and `Heading` in `@xh/hoist/cmp/text`, for text of a named type: `label`,
  `description`, `caption`, `code`, and headings. Their `intent`, `color`, `muted`, `caps` and
  `truncate` props combine. See [`cmp/text/README.md`](cmp/text/README.md).
* Added the `h5` element factory.

### ✨ Styles

* Added color families. Every named color and intent now has the same members, derived from its
  base: `-muted`, `-light`, `-dark`, `-text-color`, `-muted-text-color`, `-label-color`, `-trans1`
  and `-trans2`. Apps define their own with the `color-family` mixin in `styles/helpers.scss`.
* Added the `teal` and `pink` named colors, `--xh-teal` and `--xh-pink`.
* Added a utility class for each fill and text member of every color family, such as
  `.xh-intent-warning-text-color` for warning text. Apps write classes for their own colors with the
  `color-classes` mixin.
* Added `--xh-text-lightness`, `--xh-text-muted-lightness` and `--xh-muted-chroma`, which every
  color family reads. The dark theme sets them in place of a dark value for each color.
* Darkened light theme muted text to lightness 0.51, so it meets 4.5:1 on hover fills.
* Changed a filled `Chip` with a light custom `color`, such as orange or yellow, to a black label.
* Changed `--xh-version-bar-test-bg` to read `--xh-teal`.
* Added the `--xh-positive`, `--xh-negative` and `--xh-accent` alias families, with the
  `color-alias` mixin. `--xh-pos-val-color`, `--xh-neg-val-color` and `--xh-text-color-accent`
  read them.
* Changed `IntentInput` to the shared swatch. Its `xh-intent-input__swatch__fill`, `__check` and
  `__name` classes are now `xh-swatch__fill`, `xh-swatch__check` and `xh-swatch__name`.
* Changed `Chip` and `Badge` to draw an intent or a `color` from the private `--_color-*` vars of
  its color family. The `xh-chip--custom` class is now `xh-chip--colored`, and a badge with an
  intent no longer takes the `xh-bg-intent-*` class.
* Added the text type vars `--xh-text-heading-*`, `--xh-text-label-*`,
  `--xh-text-description-*`, `--xh-text-caption-*` and `--xh-text-code-*`, and the matching
  `.xh-text--{type}` classes, for use where a component cannot go, such as a grid `cellClass`. A
  color class, such as `.xh-intent-warning-text-color`, wins over a type's color.
  `--xh-text-lines` sets the lines of `.xh-text--clamp`.
* Changed `FormField` labels to read the label type, and field messages to read the description
  type: 11px on desktop and 13px on mobile, from 12px and 14px. The menu heading, property table
  label and separator label read `--xh-text-label-text-color`, so the property table and separator
  labels in the dark theme are no longer muted.
* Changed tooltips to body text size: 13px on desktop and 16px on mobile, from 12px and 14px.
