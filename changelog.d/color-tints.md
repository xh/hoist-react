### 💥 Breaking Changes

* Renamed the intent tints `--xh-intent-{intent}-trans1` and `-trans2` to `-tint` and
  `-tint-strong`, `neutral` included.
* Renamed `--xh-intent-a1` and `--xh-intent-a2`, the alphas of those tints, to `--xh-tint-alpha`
  and `--xh-tint-strong-alpha`.
* Run `docs/codemod/v93/codemod-color-tints.mjs` to rename the tints and alphas in app stylesheets
  and code.
