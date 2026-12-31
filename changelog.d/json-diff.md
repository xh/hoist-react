### 🎁 New Features

* Added `JsonDiff` and `JsonDiffModel`, which compare two or more JSON values structurally and show
  the differences as a tree grid or as side by side text. `diffJson` runs the same comparison with
  no component.
* Added an optional "Show Changes..." item to the desktop `ViewManager` menu, which shows the unsaved
  changes to the current view in a `JsonDiff`. Users can resize, move and maximize its dialog. Set
  `enableShowChanges: true` on the `ViewManagerModel` to offer it, for example to admins only.
  The Admin Console offers it for Activity Tracking views.

### 📚 Libraries

* `@codemirror/merge` added at `6.13`
