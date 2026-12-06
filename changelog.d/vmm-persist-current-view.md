### 🎁 New Features

* Added `persistCurrentView` to `ViewManagerModel`. Set it false to keep an instance's current view
  off the server, for an instance that lives only for the session, such as an unpinned tab. It is
  bindable, so the instance can start to persist its view later.
