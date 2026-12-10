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

### ✨ Styles

* Added color families. Every named color and intent now has the same members, derived from its
  base: `-muted`, `-light`, `-dark`, `-text-color`, `-muted-text-color`, `-label-color`, `-tint`
  and `-tint-strong`. Apps define their own with the `color-family` mixin in `styles/helpers.scss`.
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
