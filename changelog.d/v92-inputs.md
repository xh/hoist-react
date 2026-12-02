### 💥 Breaking Changes

* Rebuilt Hoist's inputs on one input box, one width model and one size system, shared by desktop
  and mobile. Steps 3 and 8 of the v92 upgrade notes cover each change, and Step 10 lists what to
  check.
    * `TextInput`, `NumberInput`, `TextArea`, `SearchInput`, `Select`, `Checkbox`, `SwitchInput`
      and `RadioInput` are now one component each for desktop and mobile. Import them from
      `@xh/hoist/cmp/input`. The mobile versions render the desktop markup, so their old element
      classes are gone.
    * Inputs take their width from CSS, in place of fixed desktop widths. An input fills a parent
      that stacks it, such as a `FormField`, and takes a natural width in a row, such as a toolbar:
      160px on desktop and 200px on mobile.
    * A desktop `DateInput` takes a natural width that fits its format and size in any parent,
      including a `FormField`, as does `IconPicker`. Set `width: '100%'` or `flex` to fill.
    * An input's layout props and `style` apply to its root. `FormField` no longer rewrites its
      input's `width`, `flex` and `height`.
    * Desktop `TextInput` and `NumberInput` draw their box on `.xh-input-group`, not on the native
      input inside it.
    * Desktop inputs take a `size` of `compact`, `standard` or `large`. A compact `Toolbar`, panel
      header or Dock header makes the buttons and inputs in it compact, and an explicit `size`
      wins. Compact items are 24px with an 11.7px font, and compact toolbars and headers are 28px.
      Remove `compact` or `size` props set only to match a compact row.
    * Compact sizes derive from `--xh-button-compact-height` and `--xh-font-size-compact-mult`.
      App overrides of the `--xh-toolbar-compact-*` or `--xh-title-compact-height` vars no longer
      size compact buttons and inputs. Move them to the two tuning vars.
    * Validation draws an inset edge in the state color, not a border. Disabled inputs take the
      disabled fill and muted text on both platforms, with no fade.
    * Renamed the `--xh-form-field-*` CSS vars that draw the input box to `--xh-input-*`. A codemod
      renames them - see Step 5 of the upgrade notes.
    * Removed `IconPicker.compact`. Use `size: 'compact'`.
    * Renamed mobile `Select.title` to `fullscreenTitle`, as it titles only the full-screen view,
      and `fullScreenZIndex` to `fullscreenZIndex`, to match `enableFullscreen`.

### 🎁 New Features

* Added `RadioInput` to mobile and `SearchInput` to desktop. Mobile text inputs, `Checkbox` and
  `SwitchInput` gain the desktop props they lacked, such as `leftElement`, `rightElement`, `label`
  and `labelSide`.
* Mobile `Select` gains the desktop features it lacked, such as `enableMulti`, `enableWindowed`,
  `enableClear`, `leftIcon` and `valueRenderer`.
* Added `size` to `Picker`, `IconPicker`, `DateRangePicker`, `SegmentedControl` and `IntentInput`.
  `ButtonGroupInput` and `CheckboxButton` follow a compact row too.
* Added `TextInput.inputMode`, to pick the on-screen keyboard on touch devices.

### 🐞 Bug Fixes

* Fixed layout props that inputs ignored: `flex` and `minWidth` on `Picker`, `DateInput` and
  `NumberInput`, and layout props on desktop `SegmentedControl` and `IntentInput`. Inputs in a
  `minimal` `FormField` now fill it, as in a standard one.
* Fixed inputs that changed size with their parent. `TextArea` lost its height in a `FormField`,
  `Select` and `Picker` shrank to their value in a parent that sizes to its content, and a desktop
  `Select` grew with its parent's font or `line-height`.
* Fixed mobile text inputs. `NumberInput` left float artifacts with shorthand units, `id`,
  `autoFocus` and `inputRef` did nothing, and `SearchInput` had no clear button. An empty
  `SearchInput` now commits `null`, not `''`.
* Fixed checkboxes, switches and radios. An invalid `SwitchInput` pushed its knob, the focus ring
  showed after a mouse click, and `RadioInput.focus()`, `blur()` and arrow keys did not work.
* Fixed a field's text moving 1px when it turned invalid. `Picker` and `IconPicker` now show
  validation states, and a desktop `Select` shows its state outside a `FormField`.
* Fixed inputs in a compact panel header, which were taller than the bar, and `Picker` text in a
  panel header, which took the header's text color. Trigger inputs follow their parent's font.
* Fixed Escape with the grid date editor's calendar open, which also cancelled the edit. The
  Number editor's text now lines up with the cell text.
* Fixed `DashCanvas` `autoHeight` widgets, which clipped their content by 1 to 2px.
* Fixed autofilled inputs, whose tint covered the input edge and focus ring. Safari autofill text
  is now readable in the dark theme.
* `FormField` shows a read-only list of plain values as a comma-separated list, not as JSON.
* `SegmentedControl` options and `IconPicker` cells use the app font, not the browser's button
  font. A mobile `SegmentedControl` with `fill: false` hugs its options, as on desktop.

### ⚙️ Technical

* Deprecated the `compact` prop of `Picker`, `SegmentedControl` and `IntentInput`. Use
  `size: 'compact'`.

### ⚙️ Typescript API Adjustments

* Added `LayoutProps` to the props types of `SegmentedControl`, `IntentInput` and `SearchInput`.
* `Select.rsOptions` is typed as react-select's props, so a misspelled or mistyped option is a
  compile error.

### ✨ Styles

* Inputs on both platforms draw one shared input box, with a shadow edge and a 2px focus ring.
  Mobile inputs keep their 36px height. A focused input in a validation state shows its ring in the
  state color.
* `Picker`, `IconPicker`, `DateRangePicker` and `GroupingChooser` draw their trigger as an input,
  with the input hover edge, insets and intent colors, from one modifier, `xh-button--as-input`.
  Compact `Picker` and `IconPicker` popovers keep the standard font, with tighter rows.
* Checkbox, switch and radio styles are one shared set, sized by the `--xh-control-*`,
  `--xh-checkbox-*` and `--xh-switch-*` vars. Mobile keeps its round checkbox and larger switch.
* Large inputs are 38px with the large font, as the large button is. The login panel uses them.
* Grid editors take their padding and font from the grid's sizing mode.
* A checkbox or switch label in a toolbar pads its end, as a minimal button pads its text.
* Inputs support OS contrast themes (forced colors) in light and dark, with system colors only.
* New CSS vars size and place inputs: `--xh-input-height`, `--xh-input-width`,
  `--xh-input-natural-width`, `--xh-input-padding-x`, `--xh-input-icon-inset` and
  `--xh-icon-gap`. `--xh-input-hover-bg` and `--xh-input-active-bg` set the trigger fills.
* Set `--xh-button-compact-height` and `--xh-font-size-compact-mult` on `body.xh-app` to tune
  compact density. Compact toolbars and headers follow.
