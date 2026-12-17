### 🐞 Bug Fixes

* Fixed `Chip` shrinking in a crowded flex row, which left every tag from `tagsRenderer` unreadable
  when a grid cell held more than fit. A chip now keeps its full width, and the cell clips the
  extras. Set `flexShrink: 1` on a chip that should truncate to make room for its siblings.
