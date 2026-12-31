### 💥 Breaking Changes

* Removed `initViewManagerModelsAsync()` from the Admin Console `AppModel`. Apps that override it
  should create their view managers in a tab's `content: {loadFn}` or in `initAsync()`.
