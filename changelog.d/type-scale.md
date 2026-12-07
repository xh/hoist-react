### 💥 Breaking Changes

* Set desktop text sizes in whole pixels and put grids, toolbars, tabs and headers on shared
  heights. Desktop grids are denser. Step 9 of the upgrade notes lists each new default and how to
  restore it.
    * Removed the `--xh-font-size-*-mult` vars. Set `--xh-font-size-large`, `--xh-font-size-small`
      or `--xh-font-size-compact` directly. These sizes no longer follow `--xh-font-size`.

### ✨ Styles

* Added vars for body line height, tab height, the active tab indicator, toolbar padding, and grid
  font features and letter spacing.
