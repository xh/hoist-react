### 💥 Breaking Changes

* Set Hoist's desktop text sizes in whole pixels, and put grids, toolbars and headers on shared
  heights. Step 9 of the upgrade notes lists each new default and how to restore the old one.
    * Removed `--xh-font-size-large-mult`, `--xh-font-size-small-mult` and
      `--xh-font-size-compact-mult`. Set `--xh-font-size-large`, `--xh-font-size-small` or
      `--xh-font-size-compact`. These sizes no longer follow `--xh-font-size`.
    * Desktop grids are denser. Tiny and compact grids share an 11px text size, and standard and
      large grids share 13px. Rows are 16px, 20px, 26px and 30px tall. To change them, set
      `AgGrid.ROW_HEIGHTS`, `GROUP_ROW_HEIGHTS` and `HEADER_HEIGHTS`.
    * Desktop grid headers are 20px, 24px, 28px and 32px tall, to line up with the toolbars and
      panel headers beside them. Header text is medium weight.
    * A standard desktop toolbar is 36px tall, the height of a panel header, down from 41px.
    * Desktop dialog titles take the regular weight of panel titles.

### ✨ Styles

* Added `--xh-line-height`, the line height of desktop body text. The default gives 18px lines
  for 13px text.
* Added `--xh-grid-font-feature-settings`. Grids now draw open digits and an `I`, `l` and `1`
  that differ, with Hoist's default Inter font. An app with another grid font must set this var.
* Added `--xh-grid-compact-letter-spacing` and `--xh-grid-tiny-letter-spacing`, which track small
  grid text tighter, and `--xh-toolbar-padding-block`.
* Changed `--xh-font-size-large` to 16px and `--xh-font-size-small` and `--xh-font-size-compact` to
  11px on desktop. Other desktop text sizes moved to the nearest whole pixel.
