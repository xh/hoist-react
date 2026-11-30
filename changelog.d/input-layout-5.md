### 💥 Breaking Changes

* Text inputs, `NumberInput`, `TextArea`, `Select`, `Picker`, `IconPicker`, `DateInput`, `Slider`
  and `CodeInput` take their width from CSS on both platforms, in place of fixed desktop widths.
  An input fills a parent that stacks it, such as a `FormField`. In a row, such as a toolbar, it
  takes a natural width, 160px on desktop and 200px on mobile. See the v92 upgrade notes.
* An input's layout props and `style` apply to its root, and every inner layer fills it.
  `FormField` no longer rewrites its input's `width`, `flex` and `height`.

### 🐞 Bug Fixes

* `flex` and `minWidth` work on `Picker` and `DateInput`.
* `DateInput` fills a `FormField`, and `TextArea` keeps its height in one.
* Inputs in a minimal `FormField` fill the field, as in a standard one.
* `Select` and `Picker` keep their width in a parent that sizes to its content, in place of
  shrinking to their value.

### ⚙️ Typescript API Adjustments

* `Select.rsOptions` is typed as react-select's props, so a misspelled or mistyped option is a
  compile error.

### ✨ Styles

* `--xh-input-width` sets the input width, `auto` by default. `--xh-input-natural-width` sets the
  width an input takes in a row or in a parent that sizes to its content.
