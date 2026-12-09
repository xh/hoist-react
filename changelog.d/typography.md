### 🎁 New Features

* Added `Colors`, a registry of named colors in `@xh/hoist/core`, modeled on `Formats`. Apps
  register their own colors, defined in SCSS or set at runtime, and check color names stored as
  data with `Colors.validate()` and `Colors.getSchema()`.
* Added `color` to `Badge` and `Icon`, and `muted` to `Icon`. `color` on `Chip`, `Badge` and `Icon`
  takes a registered color name or any CSS color, and reads the color family in each theme.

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
* Changed `Chip` and `Badge` to draw an intent or a `color` from the private `--_color-*` vars of
  its color family. The `xh-chip--custom` class is now `xh-chip--colored`, and a badge with an
  intent no longer takes the `xh-bg-intent-*` class.
