### 🎁 New Features

* `StoreFilterField` and `GridFindField` ignore commas between digits, so `1234` finds `1,234`.

### ⚙️ Technical

* `StoreFilterField` and `GridFindField` keep the text renderer output they read until they lose
  focus, so repeat searches and reruns on unchanged records skip formatting.
