### 🎁 New Features

* Added `AsyncContent` in `@xh/hoist/cmp/asynccontent`, which renders the result of an async
  `contentFn`. Use it as the `content` of a tab, dash view, dock view, navigator page or popover to
  load code from a separate chunk, to run setup such as installing a service, or to fetch a few
  details to show. The function runs each time the component mounts.
