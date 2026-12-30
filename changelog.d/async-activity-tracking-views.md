### 💥 Breaking Changes

* Removed `initViewManagerModelsAsync()` from the Admin Console `AppModel`. The Activity tab now
  creates its view manager when it first shows, so a slow or failed load cannot hold up the whole
  console. If your app overrides this method to create its own view managers, create them in
  `initAsync()` instead.
