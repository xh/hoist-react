### 💥 Breaking Changes

* Desktop inputs take a `size` of `compact`, `standard` or `large`. A compact `Toolbar` or panel
  header makes the inputs in it compact, and an explicit `size` wins. The compact toolbar no longer
  styles its inputs, and the input natural width drops from 200px to 160px on desktop. See the v92
  upgrade notes.

### 🐞 Bug Fixes

* Inputs in a compact panel header fit the bar, and trigger inputs follow their parent's font.
* Escape with the grid date editor's calendar open closes only the calendar.
