### 🎁 New Features

* Added `CubeGridConfig.labelColumnSpec`, also settable on `CubeGridModel`, to merge overrides such
  as a `renderer` into the default label column - for example to format a typed dimension value.

### 🐞 Bug Fixes

* Fixed the column chooser listing `CubeGridModel`'s default label column as "Cube Label". It is
  now "Label", or the name an app gives it through `labelColumnSpec`.
