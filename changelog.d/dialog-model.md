### 💥 Breaking Changes

* The `model` prop of `Dialog` now takes only a `DialogModel`. If your app passes another model to a
  `Dialog`, remove the prop. `Dialog` ignored it before, but now logs an error and does not render
  its content.

### 🎁 New Features

* Added `DialogModel`, an optional model for `Dialog` that lets the user resize it, move it by its
  title bar, and maximize it to fill the window. All three are off by default. Its `persistWith`
  saves the size, position and maximized state.
* Added `Icon.windowMaximize()` and `Icon.windowRestore()`.
* Users can now resize the desktop column chooser dialog, and move it by its title bar. The chooser
  keeps its size and position until its grid is destroyed.
