### 🐞 Bug Fixes

* Fixed desktop `SegmentedControl` and `IntentInput` ignoring layout props such as `width` and
  `flex`. They rendered them as HTML attributes, which CSS ignores. Both now apply them as styles.
  Inside a `FormField`, they now take the field's default `flex: 1` like other inputs. Set
  `flex: 'none'` to keep one at its natural width.
* Added `LayoutProps` to the props types of `SegmentedControl` and `IntentInput` on desktop, and of
  `SegmentedControl` and `SearchInput` on mobile. All four already accepted layout props at
  runtime.
