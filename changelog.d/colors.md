### 💥 Breaking Changes

* Renamed the classes of a colored `Chip`, `Badge` and `IntentInput` swatch. Update any app
  selectors that target them:
    * `Chip` - `xh-chip--colored` replaces `xh-chip--custom` and `xh-chip--intent-*`. A filled
      chip's hover no longer reads `--xh-intent-*-darker`.
    * `Badge` - `xh-badge--colored` replaces the `xh-bg-intent-*` class on a badge.
    * `IntentInput` - the shared `xh-swatch__*` classes replace `xh-intent-input__swatch*`. Style a
      selected swatch with `xh-swatch--selected`.
* A chart `ChartColor` and `StatCard.accent` now resolve a registered color name before a CSS
  color keyword, so `color: 'red'` draws Hoist's red. Pass a hex color to keep the browser's.

### 🎁 New Features

* Added `Colors` to `@xh/hoist/core`, a registry of named colors modeled on `Formats`. It holds
  the intents, the named colors and three semantic aliases. Apps register their own colors, from
  SCSS or at runtime.
* Added the semantic aliases `positive`, `negative` and `accent`. Remap one in the registry, and
  `.xh-pos-val`, the `colorSpec` of number formats and every `color: 'positive'` follow.
* Added `color` to `Badge` and `Icon`, and `muted` to `Icon`. `color` on `Chip`, `Badge` and
  `Icon` takes a registered color name or any CSS color.
* Added `ColorInput`, a desktop input that offers the registered colors as swatches by group, plus
  a custom hex. Its value is a color name, which every `color` prop takes.
* Added `label` and `group` to color registrations, for pickers. `Colors.registerGroup()` sets the
  heading of a group in every picker. The built-in groups read "Values", "Status", "Colors" and
  "Other".
* Added support for registered color names in a chart `ChartColor` and `StatCard.accent`.
* Added `Colors.validate()` and `Colors.getSchema()` to check a color name stored as data, and
  `Colors.resolveColor()` to get the computed color for a canvas.

### 🐞 Bug Fixes

* Fixed a horizontal `Slider` narrower than 190px, which clipped its handle near the top of the
  range.

### ✨ Styles

* Added color families. Every intent and named color has the same members, derived from its base:
  `-muted`, `-light`, `-dark`, `-text-color`, `-muted-text-color`, `-label-color`, `-trans1` and
  `-trans2`. Apps define their own with the `color-family` mixin.
* Added a utility class for each fill and text member of every family, such as
  `.xh-intent-warning-text-color`. The `color-classes` mixin writes them for an app's colors.
* Added the `teal` and `pink` named colors.
* Added the `--xh-positive`, `--xh-negative` and `--xh-accent` alias families.
  `--xh-pos-val-color`, `--xh-neg-val-color` and `--xh-text-color-accent` read them.
* Added `--xh-text-lightness`, `--xh-text-lightness-muted` and `--xh-muted-chroma`, which set the
  text and muted members of every family for each theme.
* Darkened muted text in the light theme, so it meets 4.5:1 contrast on hover fills.
* Changed a filled `Chip` with a light color, such as orange or yellow, to a black label.
