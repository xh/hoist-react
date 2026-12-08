### 🎁 New Features

* Added `Chip`, a compact label for a status, category or value. It supports intents and custom
  colors, filled, `minimal` and `outlined` styles, three sizes, and clickable, toggle (`active`)
  and removable (`onRemove`) variants. It takes `compact` in a compact toolbar or panel header and
  follows the grid sizing mode in a grid cell. See [`cmp/chip/README.md`](cmp/chip/README.md).

### ✨ Styles

* Added `--xh-chip-*` variables for the new `Chip`.
* Changed the grid `tags` column and `tagsRenderer` to show each tag as a minimal `Chip`, without
  the pointed tag shape. The `xh-tags-renderer__tag` class remains on each tag.
* Changed `FilterChooser` favorites, the version tags in the changelog dialog and several Admin
  Console labels to render as `Chip`s. Their old classes are gone: `xh-filter-chooser-favorite__tag`,
  `xh-changelog__version__tag--current` and `--unreleased`. `xh-value-type-badge` is now
  `xh-value-type-chip`.
