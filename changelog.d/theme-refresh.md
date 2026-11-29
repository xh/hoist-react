### 💥 Breaking Changes

* Removed the `--xh-intent-*-h`, `--xh-intent-*-s` and `--xh-intent-*-l1` to `-l5` CSS variables.
  Each intent is now one fill color in `--xh-intent-<name>`, and Hoist derives its other shades
  from that fill. An app that set the removed variables sets the fill for each theme - see Step 5
  of the upgrade notes.
* Removed the `--xh-input-disabled-checkmark-svg` CSS variable. A disabled checked checkbox now
  shows the faded primary fill, like a switch or radio.
* Removed the `mc()`, `mc-muted()` and `mc-trans()` SCSS functions and the `sass-material-colors`
  dependency. An app whose SCSS calls them replaces each call with a color or a Hoist theme var, or
  adds the package itself - see Step 6 of the upgrade notes.

### 🎁 New Features

* Added a neutral color ramp, `--xh-neutral-0` to `--xh-neutral-11`, that the grays of both themes
  now read. Two seed variables drive every step: `--xh-neutral-hue` and `--xh-neutral-tint`. An app
  can set them to re-tint its whole theme, and contrast between steps holds. The dark theme
  sets its own hue, so set the hue for both themes to change it.
* Added CSS variables for chart colors, scrollbar shape and hover color, the panel title border
  and `DashCanvas` widget headers. `--xh-checkbox-border-color` sets the checkbox and desktop
  radio ring, `--xh-slider-handle-disabled-bg` the handle of a disabled slider and
  `--xh-form-field-hover-box-shadow` the hover outline of an input.
* Added a shared caps label style: the `.xh-caps` class and four `--xh-caps-*` variables for text
  transform, letter spacing, weight and size. `--xh-form-field-label-letter-spacing` lets an app
  set form labels in caps with two vars. `--xh-separator-label-font-weight` and
  `--xh-separator-label-text-transform` style a `Separator` label.
* Added a text variant of each named color, such as `--xh-red-text-color`, that meets 4.5:1
  contrast in both themes. Use it for text. Icons and graphics keep the base color.
* Added a utility class for the text variant of each named color, named like its var, such as
  `.xh-red-text-color`. Use it for text. `.xh-red` and the other base classes set the base color,
  for icons and graphics.

### 🤖 AI Docs + Tooling

* Added a Theming concept doc, `docs/theming.md`. It covers the neutral ramp, surfaces, intent
  colors, contrast rules and recipes to re-skin a theme. The intent section of the styles README
  moved there.

### ✨ Styles

* Refreshed the light and dark themes. Surfaces, borders and text now come from the neutral ramp.
  Charts have new series palettes for each theme.
* Adjusted the intent colors so that a white button label and intent-colored text meet 4.5:1
  contrast. The one exception is a warning button in the light theme, at 4.2:1.
* Text in an intent color now reads `--xh-intent-*-text-color`. Before, buttons, menu items and
  grid menu options each used a different shade. Icons with an `intent` keep the fill color.
* Standard buttons and the neutral intent now take the hue and tint of the neutral ramp, at the
  lightness they had before. The light page background is step 0 of the ramp, which is white.
* Desktop buttons, menus, tabs, segmented controls, sliders, popovers and inputs now take their
  text, disabled text and outline colors from the theme. Before, they used fixed grays kept from
  Blueprint. Checked switches, checkboxes and radios take the primary fill.
* The selected option of a dark `SegmentedControl` now reads `--xh-segmented-control-selected-bg`,
  as it does in light.
* Toasts with an intent now take the Hoist intent colors, not fixed colors. A desktop toast with
  no intent now shows body text on the popover surface, not white text on white.
* Rebuilt the named colors, such as `--xh-blue`, `--xh-red` and `--xh-orange`, as one palette with
  the lightness of the intent fills in both themes, so a white label on them meets 4.5:1. Their
  `-muted`, `-light` and `-dark` variants derive from the base color. The named grays, such as
  `--xh-gray`, now read the neutral ramp. `--xh-text-color-accent` now meets 4.5:1 contrast in
  both themes. The search match fill, `--xh-bg-highlight-alt`, now derives from `--xh-yellow`.
* Mobile app bars, toolbars, panel titles, buttons and tab labels now use the same theme colors as
  desktop, in place of fixed blue-grey colors. Mobile inputs and checkboxes take the desktop
  outline colors, and checked controls take the primary fill.
* Slider and progress bar tracks and the track of an unchecked switch now read ramp step 6, so
  they show clearly on any surface. `--xh-switch-track-bg` sets the switch track.
* The lockout panel now takes the danger intent fill, not the named red.
* On mobile, `--xh-viewport-bg` now fills only the safe-area padding. The area inside it takes
  `--xh-bg`, so loading and lockout screens follow the theme.
* Mobile buttons now have a 44px minimum width, so a short label is easy to tap. Compact
  buttons keep their 32px minimum.
* A `FormField` label keeps its color when the field is invalid. The required marker, the outline
  and the message show the error. A `FormFieldSet` shows a problem in its header and keeps a
  neutral border.
* `FormField` labels are now a little smaller and heavier than the value, in a softer color.
* Text inputs, text areas and selects show a stronger outline on hover.
* The focus ring is now a solid 2px ring in one blue that meets 3:1 contrast in both themes.
* Desktop focus outlines, links, text selection, disabled inputs, menus, toggles, sliders, tabs,
  backdrops and loading masks now take their colors from the theme, not fixed Blueprint colors.
  The dark loading mask is stronger, so a masked panel reads as loading.
* The `highlights` and `colors` tree styles now fill expanded parent rows only. The `highlights`
  style takes its fill from `--xh-grid-tree-group-bg`.
* `DashCanvas` widget headers are a light gray bar in the light theme and match panel titles in
  the dark theme.
* `--xh-list-select-color` now applies on desktop too, so the desktop `PinPad` outlines its active
  digit in the primary color.
* Menu headings and vertical tab group headers now share one letter spacing and a medium weight,
  from the `--xh-caps-*` variables. So do the other small caps labels in Hoist.
* Links in a tooltip with an intent now show white alpha and turn white on hover, as in an intent
  toast. Before, they took the primary text color and were hard to see on the fill.

### 📚 Libraries

* sass-material-colors `removed`
