### 🎁 New Features

* Added `Text` and `Heading` in `@xh/hoist/cmp/text`, for text of a named type: `label`,
  `description`, `caption`, `code`, and headings. Their `intent`, `color`, `muted`, `caps` and
  `truncate` props combine. See [`cmp/text/README.md`](cmp/text/README.md).
* Added the `h5` element factory.

### ✨ Styles

* Added the text type vars `--xh-text-heading-*`, `--xh-text-label-*`,
  `--xh-text-description-*`, `--xh-text-caption-*` and `--xh-text-code-*`, and the matching
  `.xh-text--{type}` classes, for use where a component cannot go, such as a grid `cellClass`. A
  color class, such as `.xh-intent-warning-text-color`, wins over a type's color.
  `--xh-text-lines` sets the lines of `.xh-text--clamp`.
* Changed `FormField` labels to read the label type, and field messages to read the description
  type: 11px on desktop and 13px on mobile, from 12px and 14px. The menu heading, property table
  label and separator label read `--xh-text-label-text-color`, so the property table and separator
  labels in the dark theme are no longer muted.
* Changed tooltips to body text size: 13px on desktop and 16px on mobile, from 12px and 14px.
