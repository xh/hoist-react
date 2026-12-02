### 🎁 New Features

* Added the observable `GridModel.isRestoringDefaults`, true while `restoreDefaultsAsync()` runs,
  through any `restoreDefaultsFn`. Code that reacts to user changes to grid state can skip those
  the restore makes.
