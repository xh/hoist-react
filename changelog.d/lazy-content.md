### 🎁 New Features

* Added `asyncContent()` in `@xh/hoist/cmp/content`, which creates `content` from an async function.
  Use it in a tab, dash view, dock view, navigator page or popover to load code from a separate
  chunk, to run setup such as installing a service, or to fetch a few details to show. The function
  runs each time the content mounts.
