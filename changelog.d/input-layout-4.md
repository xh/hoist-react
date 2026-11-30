### 💥 Breaking Changes

* Import `Checkbox`, `SwitchInput` and `RadioInput` from `@xh/hoist/cmp/input`. The desktop and
  mobile input packages no longer export them.
* Mobile `Checkbox` and `SwitchInput` render the desktop markup: a `label.xh-control` that holds
  the native `.xh-control__input` and the drawn `.xh-control__indicator`. Their `__input`,
  `__checkmark`, `__toggle` and `__handle` element classes are gone. Size them with the
  `--xh-control-*` and `--xh-switch-*` vars.

### 🎁 New Features

* `Checkbox`, `SwitchInput` and `RadioInput` are now shared by desktop and mobile, and exported
  from `@xh/hoist/cmp/input`.
* Added `RadioInput` to mobile.
* Mobile `Checkbox` and `SwitchInput` gained the desktop props they lacked: `label`, `labelSide`,
  `inline` and `id`. Mobile `Checkbox` also takes `autoFocus` and `displayUnsetState`.

### 🐞 Bug Fixes

* Fixed an invalid, warning or info `SwitchInput`, whose track drew a border that the knob
  overlapped. All three controls now ring the indicator with an inset shadow that takes no space.
* Desktop checkboxes, switches and radios hide their focus ring after a mouse click, and show it
  after the user presses Tab, as other inputs do.
* `RadioInput.focus()` and `blur()` now reach the radio buttons. Moving between the options with
  the arrow keys no longer blurs and refocuses the input.

### ✨ Styles

* Added vars for the size and shape of the controls: `--xh-control-indicator-size`,
  `--xh-control-indicator-margin-top`, `--xh-control-label-gap`, `--xh-checkbox-border-radius`,
  `--xh-switch-track-width`, `--xh-switch-track-height`, `--xh-switch-knob-size`,
  `--xh-switch-track-box-shadow` and `--xh-switch-knob-box-shadow`. Mobile sets larger values and
  keeps its round checkbox.
* Hoist's checkbox, switch and radio rules use low-specificity selectors with no `!important`,
  except in intent panel headers. App CSS that styles `.xh-control` or `.xh-control__indicator`
  applies as written.
* Added `--xh-control-checked-bg`, the fill of a checked checkbox, radio or switch. Mobile reads
  `--xh-accent-color` for it, as before.
* A checkbox, radio or switch with no label drops the gap after its indicator, so it centers in a
  grid cell or a narrow column.
* Mobile controls take the desktop look for the check mark, the disabled and pressed states and
  validation. They show a focus ring for keyboard focus only.
* A switch inside a grid cell keeps its size, and no longer scales with the grid font.
* Inputs support OS contrast themes (forced colors) in light and dark, with system colors only.
  Input boxes, "as input" triggers, checkboxes, radios, switches, Slider and SegmentedControl keep
  their edges, focus and selected states. These rules applied to dark contrast themes only before.
* Mobile input font and disabled styles moved out of the mobile AppContainer stylesheet. A
  disabled mobile input reads `--xh-input-disabled-bg` and `--xh-input-disabled-text-color`, which
  mobile sets to keep its fill and fade its value.
