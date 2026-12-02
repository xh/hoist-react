### 🎁 New Features

* `StoreFilterField` and `GridFindField` now match what each cell shows: the text of a column's
  `textRenderer`, else the raw value. A number matches as formatted, such as `1,234.50`, and no
  longer on hidden digits. Commas between digits are optional, so `1234` finds `1,234`. Without a
  grid, a date matches as `YYYY-MM-DD`.

### ⚙️ Technical

* `StoreFilterField` and `GridFindField` keep the text renderer output they read until they lose
  focus, so repeat searches and reruns on unchanged records skip formatting.
