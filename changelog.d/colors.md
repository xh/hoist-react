### 🎁 New Features

* Added `Colors`, a registry of colors by name in `@xh/hoist/core`, modeled on `Formats`. Apps
  register their own colors, defined in SCSS or set at runtime, and check color names stored as
  data with `Colors.validate()` and `Colors.getSchema()`.
* Added `color` to `Badge` and `Icon`, and `muted` to `Icon`. `color` on `Chip`, `Badge` and `Icon`
  takes a registered color name or any CSS color, and reads the color family in each theme.
* Changed a chart `ChartColor` to take a registered color name, such as `teal` or an app's color,
  and draw the base of its family. A registered name hides the CSS keyword of the same name, so a
  chart series with `color: 'red'` now draws Hoist's red.
* Changed `StatCard.accent` to take a registered color name as well as a CSS color. As with charts,
  `accent: 'red'` now draws Hoist's red.
* Added `ColorInput`, a desktop input that offers the registered colors as swatches, by group, and
  takes a custom hex. Its value is a color name, which every `color` prop takes.
* Added the semantic aliases `positive`, `negative` and `accent` to `Colors`. Remap one with
  `Colors.register({name: 'positive', alias: 'red'}, {replace: true})`, and `.xh-pos-val`, the
  `colorSpec` of number formats and every `color: 'positive'` follow.
* Added `label` and `group` to color registrations, and `Colors.list()` to read them in picker
  order. Added `Colors.registerGroup()` to set the heading of a group in every picker. The built-in
  groups read "Values", "Status", "Colors" and "Other".
* Added `Colors.resolveColor()`, which returns the `rgb()` color of a family member in the current
  theme, for a canvas or a Highcharts config built by hand.

### 🐞 Bug Fixes

* Fixed a horizontal `Slider` narrower than 190px, whose track ran past its right edge and clipped
  the handle near the top of the range.

### ✨ Styles

* Added color families. Every named color and intent now has the same members, derived from its
  base: `-muted`, `-light`, `-dark`, `-text-color`, `-muted-text-color`, `-label-color`, `-trans1`
  and `-trans2`. Apps define their own with the `color-family` mixin in `styles/helpers.scss`.
* Added the `teal` and `pink` named colors, `--xh-teal` and `--xh-pink`.
* Added a utility class for each fill and text member of every color family, such as
  `.xh-intent-warning-text-color` for warning text. Apps write classes for their own colors with the
  `color-classes` mixin.
* Added `--xh-text-lightness`, `--xh-text-lightness-muted` and `--xh-muted-chroma`, which every
  color family reads. The dark theme sets the two lightness vars in place of a dark text color for
  each color.
* Darkened light theme muted text to lightness 0.51, so it meets 4.5:1 on hover fills.
* Changed a filled `Chip` with a light custom `color`, such as orange or yellow, to a black label.
* Changed `--xh-version-bar-test-bg` to read `--xh-teal`.
* Added the `--xh-positive`, `--xh-negative` and `--xh-accent` alias families, with the
  `color-alias` mixin. `--xh-pos-val-color`, `--xh-neg-val-color` and `--xh-text-color-accent`
  read them.
* Changed `IntentInput` to the shared swatch. Its `xh-intent-input__swatch__fill`, `__check` and
  `__name` classes are now `xh-swatch__fill`, `xh-swatch__check` and `xh-swatch__name`, and the
  `xh-intent-input__swatch`, `__swatch--{intent}` and `__swatch--selected` classes are gone. Style a
  selected swatch with `xh-swatch--selected`.
* Changed a `Chip` with an `intent` or `color` to take `xh-chip--colored`, in place of
  `xh-chip--custom` and `xh-chip--intent-*`. A filled chip's hover is its color at lightness minus
  0.05, so it no longer reads `--xh-intent-*-darker`.
* Changed a `Badge` with an `intent` or `color` to take `xh-badge--colored` in place of
  `xh-bg-intent-*`.
