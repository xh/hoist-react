### 🐞 Bug Fixes

* Fixed desktop `SegmentedControl` and `IntentInput` ignoring layout props such as `width` and
  `flex`. They rendered them as HTML attributes, which CSS ignores. Both now apply them as styles.
  Inside a `FormField`, they now fill the field in every state. Before, they could shrink to their
  content while the field showed a validation error.
* Added `LayoutProps` to the props types of `SegmentedControl` and `IntentInput` on desktop, and of
  `SegmentedControl` and `SearchInput` on mobile. All four already accepted layout props at
  runtime.
