### ⚙️ Technical

* In development builds, `Column` warns when a text renderer can replace its `renderer` with a
  rename, as with `numberRenderer` options that need no markup. Text renderers render and autosize
  much faster. An optional v92 codemod makes the swap.
