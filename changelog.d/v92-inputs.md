### 💥 Breaking Changes

* Rebuilt Hoist's inputs on one input box, one width model and one size system, shared by desktop
  and mobile. Steps 3, 5 and 8 of the upgrade notes cover each change, and Step 9 lists what to
  check.
    * `TextInput`, `NumberInput`, `TextArea`, `SearchInput`, `Select`, `Checkbox`, `SwitchInput`
      and `RadioInput` are now one component each for desktop and mobile. Import them from
      `@xh/hoist/cmp/input`. The mobile versions render the desktop markup, so their old element
      classes are gone.
    * Inputs take their width from CSS, in place of fixed desktop widths. An input fills a parent
      that stacks it, such as a `FormField`, and takes a natural width in a row, such as a toolbar.
      A desktop `DateInput` or `IconPicker` takes its natural width in any parent.
    * An input's layout props and `style` apply to its root, not the box that draws its edge.
      `FormField` no longer rewrites its input's `width`, `flex` and `height`.
    * Desktop inputs take a `size` of `compact`, `standard` or `large`. A compact `Toolbar`, panel
      header or Dock header makes the buttons and inputs in it compact. Remove `compact` or `size`
      props set only to match a compact row.
    * Compact sizes derive from `--xh-button-compact-height` and `--xh-font-size-compact-mult`, not
      the `--xh-toolbar-compact-*` or `--xh-title-compact-height` vars.
    * Validation draws an inset edge in the state color, not a border.
    * Renamed the `--xh-form-field-*` CSS vars that draw the input box to `--xh-input-*`. A codemod
      renames them.
    * Removed `IconPicker.compact`. Use `size: 'compact'`.
    * Renamed mobile `Select.title` to `fullscreenTitle`, and `fullScreenZIndex` to
      `fullscreenZIndex`.

### 🎁 New Features

* Added `RadioInput` to mobile and `SearchInput` to desktop. Mobile inputs gain the desktop props
  they lacked, such as `leftElement`, `labelSide` and `Select.enableMulti`.
* Added `size` to `Picker`, `IconPicker`, `DateRangePicker`, `SegmentedControl` and `IntentInput`.
* Added `TextInput.inputMode`, to pick the on-screen keyboard on touch devices.

### 🐞 Bug Fixes

* Fixed layout props that `Picker`, `DateInput`, `NumberInput`, `SegmentedControl` and
  `IntentInput` ignored, and inputs such as `TextArea` and `Select` that changed size with their
  parent.
* Fixed mobile text inputs. `NumberInput` left float artifacts with shorthand units, `id`,
  `autoFocus` and `inputRef` did nothing, and `SearchInput` had no clear button. An empty
  `SearchInput` now commits `null`, not `''`.
* Fixed focus and keyboard bugs in checkboxes, switches and radios, including
  `RadioInput.focus()`, `blur()` and arrow keys.
* Fixed validation display. Text no longer shifts when a field turns invalid, and `Picker` and
  `IconPicker` now show validation states.
* Fixed Escape with the grid date editor's calendar open, which also cancelled the edit.
* Fixed `DashCanvas` `autoHeight` widgets clipping their content.
* `FormField` shows a read-only list of plain values as a comma-separated list, not as JSON.

### ⚙️ Technical

* Deprecated the `compact` prop of `Picker`, `SegmentedControl` and `IntentInput`. Use
  `size: 'compact'`.

### ⚙️ Typescript API Adjustments

* Added `LayoutProps` to the props types of `SegmentedControl`, `IntentInput` and `SearchInput`.
* `Select.rsOptions` is typed as react-select's props, so a misspelled or mistyped option is a
  compile error.

### ✨ Styles

* Inputs on both platforms share one input box, with a shadow edge and a 2px focus ring, and one
  set of checkbox, switch and radio styles. `Picker` and the other trigger inputs draw as inputs.
* Inputs support OS contrast themes (forced colors).
