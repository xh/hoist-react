### 💥 Breaking Changes

* Removed the `--xh-intent-*-h`, `--xh-intent-*-s` and `--xh-intent-*-l1` to `-l5` CSS variables.
  Each intent is now one fill color, `--xh-intent-<name>`, and Hoist derives its other shades from
  it. See Step 6 of the upgrade notes.
* Removed the `--xh-input-disabled-checkmark-svg` CSS variable. A disabled checked checkbox shows
  the faded primary fill, like a switch or radio.
* Removed the `mc()`, `mc-muted()` and `mc-trans()` SCSS functions and the `sass-material-colors`
  dependency. See Step 7 of the upgrade notes.

### 🎁 New Features

* Added a neutral color ramp, `--xh-neutral-0` to `--xh-neutral-11`, that drives the grays of both
  themes. Set `--xh-neutral-hue` and `--xh-neutral-tint` to re-tint a whole theme.
* Added a text variant of each named color, such as `--xh-red-text-color`, with a matching utility
  class. Each meets 4.5:1 contrast in both themes. Use it for text, and the base color for icons.
* Added CSS variables for chart colors, scrollbars and other theme details, and a shared caps label
  style, the `.xh-caps` class with `--xh-caps-*` variables.

### 🤖 AI Docs + Tooling

* Added a Theming concept doc, `docs/theming.md`. It covers the neutral ramp, surfaces, intent
  colors, contrast rules and recipes to re-skin a theme.

### ✨ Styles

* Refreshed the light and dark themes. Surfaces, borders and text come from the neutral ramp.
  Desktop and mobile components take their colors from the theme, in place of fixed colors kept
  from Blueprint or set per platform. Charts have new series palettes.
* Adjusted the intent and named colors so that a white label and colored text meet 4.5:1 contrast.
  Text in an intent color now reads `--xh-intent-*-text-color` throughout Hoist.
* The focus ring is a solid 2px ring in one blue that meets 3:1 contrast in both themes.
* A `FormField` label keeps its color when the field is invalid. The required marker, the outline
  and the message show the error.
* The `highlights` and `colors` tree styles fill expanded parent rows only.
* Mobile buttons have a 44px minimum width, or 32px when compact.
* On mobile, `--xh-viewport-bg` fills only the safe-area padding. The area inside takes `--xh-bg`.

### 📚 Libraries

* sass-material-colors `removed`
