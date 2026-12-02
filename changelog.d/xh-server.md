### ⚙️ Technical

* Apps on `@xh/hoist-dev-utils` 17 list their local checkouts of hoist-react and other libraries in
  one file, `xh-checkouts.local.json`, which replaces the `startWithHoist` and `testWithHoist`
  scripts. dev-utils 17 also requires Node 22.18 or later. The docs, the v92 upgrade notes and the
  Toolbox setup script for web sessions now describe this workflow. See [Running Against a Local
  Checkout](docs/compilation-notes.md#running-against-a-local-checkout).
