### ⚙️ Technical

* In development builds, `Column` warns when a `format` can replace its `renderer` with a text
  renderer, as with `numberRenderer` options that need no markup. The warning gives the `format` to
  use. Text renderers render and autosize much faster.
