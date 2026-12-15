### 🎁 New Features

* Added `Text` and `Heading` in `@xh/hoist/cmp/text`. `Text` renders text of a named type:
  `label`, `description`, `caption` or `code`. `Heading` renders a heading by `level`. Their
  `intent`, `color`, `muted`, `caps`, `truncate` and `lineClamp` props combine. See
  [`cmp/text/README.md`](cmp/text/README.md).
* Added the `h5` element factory.
* Enhanced the Admin Console with the new components. The About tab shows its details in cards of
  property tables, and the Activity detail shows its fields in property tables in place of a
  read-only form.
* Added a `labelWidth` prop to `PropertyTable`, to fix the width of its labels. Give tables stacked
  in one view the same width to line up their values.

### 🐞 Bug Fixes

* Fixed the mobile login panel so that Enter in the username or password field submits the login.

### ✨ Styles

* Changed h1 to h6 to a size and weight per level, from new `--xh-heading-*` vars. Desktop runs
  from 24 to 12px, from browser defaults. Mobile runs from 28 to 14px, from 36 to 18px. Weights are
  600 for h1 to h3 and 500 for h4 to h6, from bold. The rule sits at tag specificity, so any app
  rule on a heading wins.
* Added `--xh-text-{type}-*` vars for each text type, and matching `.xh-text--{type}` classes for
  places a component cannot go, such as a grid `cellClass`.
* Changed `FormField` field messages to the description type: 11px on desktop and 13px on mobile,
  from 12px and 14px, at line height 1.45, from 1.5em. `FormField` labels read the label type.
* Changed the menu heading and the property table and separator labels to read
  `--xh-text-label-text-color`, so dark theme property table and separator labels are not muted.
* Changed tooltips, grid tooltips included, to body text size: 13px on desktop and 16px on mobile,
  from 12px and 14px.
* Changed compact chips on mobile to 12px text and a 20px height, from 13px and 22px, to set them
  apart from standard chips.
