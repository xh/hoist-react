### 🎁 New Features

* Added `Text` and `Heading` in `@xh/hoist/cmp/text`, for text of a named type: `label`,
  `description`, `caption`, `code`, and headings. Their `intent`, `color`, `muted`, `caps` and
  `truncate` props combine. See [`cmp/text/README.md`](cmp/text/README.md).
* Added the `h5` element factory.

### ✨ Styles

* Added `--xh-text-{type}-*` vars for each text type, and matching `.xh-text--{type}` classes for
  places a component cannot go, such as a grid `cellClass`.
* Changed `FormField` field messages to the description type: 11px on desktop and 13px on mobile,
  from 12px and 14px, at line height 1.45, from 1.5em. `FormField` labels read the label type.
* Changed the menu heading and the property table and separator labels to read
  `--xh-text-label-text-color`, so dark theme property table and separator labels are not muted.
* Changed tooltips, grid tooltips included, to body text size: 13px on desktop and 16px on mobile,
  from 12px and 14px.
