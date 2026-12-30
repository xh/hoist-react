### 🐞 Bug Fixes

* Fixed `Picker`, `IconPicker` and `ColorInput` growing with their value in a desktop toolbar or
  panel header, which could push other items out of view. They now keep a fixed default width, as
  `Select` does. Set `width`, or `flex` with `minWidth` and `maxWidth`, to change it.
* Changed `Picker` and `IconPicker` with `styleButtonAsInput: false` to size to their content in any
  row, including the `AppBar`, as a button does.
