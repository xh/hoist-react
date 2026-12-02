### 🎁 New Features

* Added `CubeGridConfig.labelColumnSpec`, also settable on `CubeGridModel`, to merge overrides such
  as a `renderer` into the default label column - for example to format a typed dimension value.

### 🐞 Bug Fixes

* Fixed the column chooser listing `CubeGridModel`'s default label column as "Cube Label". It now
  takes the names of the row dimensions, as the header does, or "Group" when there are none.
