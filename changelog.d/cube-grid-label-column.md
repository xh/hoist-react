### 🎁 New Features

* Added `CubeGridConfig.labelColumnSpec`, also settable on `CubeGridModel`, to merge overrides such
  as a `renderer` into the default label column - for example to format a typed dimension value.

### 🐞 Bug Fixes

* Fixed `CubeGridModel`'s default label column showing "Cube Label" in the column chooser and as
  its header tooltip. The chooser now lists it as "Label", and the tooltip shows the row
  dimensions.
