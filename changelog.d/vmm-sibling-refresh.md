### 🎁 New Features

* `ViewManagerModel` now refreshes the other live instances of its type after a change made through
  one of them: a save, a new or deleted view, a pin, or the auto-save setting. An auto-save
  refreshes only the instances that show the saved view. Each instance then shows the latest views
  without its own refresh.
