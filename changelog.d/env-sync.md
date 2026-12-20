### 🎁 New Features

* Rebuilt the Admin Console tools that compare configs, preferences and JSON blobs across
  environments. They compare every environment in `xhAppInstances` at once, plus snapshots, and show
  the status of each. An admin stages changes, reviews them, then applies them as a batch.
* Added "environment-specific" marking to those tools, for records whose values are meant to differ
  in each environment, such as a host name. The tools do not report those values as drift, and an
  update keeps the value of its target. Requires a hoist-core version that provides the
  `xhDifferConfig` config.
* Added `JsonDiff` and `JsonDiffModel`, which compare two or more JSON values structurally and show
  the differences as a tree grid or as side by side text. `diffJson` runs the same comparison with
  no component.
* Added a "Show Changes..." item to the desktop `ViewManager` menu, which shows the unsaved changes
  to the current view in a `JsonDiff`.
* `xhAppInstances` now accepts each environment as an object with a `name` and a `url`, as well as a
  plain URL.

### ⚙️ Technical

* The Admin Console tools that compare environments no longer report a difference in
  `overrideValue`, which belongs to the instance config of each environment.

### 📚 Libraries

* `@codemirror/merge` added at `6.13`
