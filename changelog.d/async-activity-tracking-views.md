### 💥 Breaking Changes

* Removed `initViewManagerModelsAsync()` from the Admin Console `AppModel`. Apps that override it
  should create their view managers in an `asyncContent()` or in `initAsync()`.
