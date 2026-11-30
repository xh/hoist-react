### 💥 Breaking Changes

* Desktop `TextInput` and `NumberInput` draw their box on the `.xh-input-group` element, not on
  the native input inside it. Move app CSS that sets the border, background, box-shadow, radius
  or height of `.xh-input-group__input` to `.xh-input-group`. Set a box height with
  `--xh-input-height`.
* The `style` prop of desktop `TextInput` and `NumberInput` styles the native input, which is
  now transparent inside the box. Their layout props, such as `height` and `margin`, size the box.

### 🎁 New Features

* A press anywhere in the box of a desktop `TextInput` or `NumberInput` focuses its input.

### 🐞 Bug Fixes

* Desktop `Select` keeps its height and alignment when its parent sets a larger `line-height` or
  a `text-align`.

### ✨ Styles

* Added `--xh-input-height` for desktop inputs, 30px by default. Compact toolbars set it to their
  item height.
* Desktop inputs lay out their edge icons and buttons beside the text, with no measuring in JS.
  A left icon is as wide as its glyph, as a right icon is.
