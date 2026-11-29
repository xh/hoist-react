### 🐞 Bug Fixes

* Fixed desktop `SegmentedControl` and `IntentInput` ignoring layout props such as `width` and
  `flex`. They rendered them as HTML attributes, which CSS ignores. Both now apply them as styles.
  Inside a `minimal` `FormField`, they now fill the field as they do in a regular one. Before, they
  stayed at their content width.
* Added `LayoutProps` to the props types of `SegmentedControl` and `IntentInput` on desktop, and of
  `SegmentedControl` and `SearchInput` on mobile. All four already accepted layout props at
  runtime.
