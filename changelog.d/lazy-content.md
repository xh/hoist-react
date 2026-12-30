### 🎁 New Features

* Added `asyncContent()` in `@xh/hoist/cmp/content`, which wraps the `content` of a tab, dash view,
  dock view or navigator page so that its code loads from a separate chunk when first shown. It can
  also run other one-time async setup, such as installing a service.
