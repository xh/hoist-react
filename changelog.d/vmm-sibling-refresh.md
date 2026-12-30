### 🎁 New Features

* `ViewManagerModel` now refreshes the other live instances of its type after a change made through
  one of them. The changes are a save, a new or deleted view, a pin, or the auto-save setting. An
  auto-save refreshes only the instances that show the saved view. Each instance then shows the
  latest views without its own refresh. When another instance deletes the view an instance shows,
  that instance moves to its `initialViewSpec`.
