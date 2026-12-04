### 🎁 New Features

* `@xh/hoist/mobx` now re-exports MobX `createAtom` and its `IAtom` type. Use an atom to make
  non-observable data, such as a service cache kept in a plain `Map`, take part in MobX tracking.

### 🐞 Bug Fixes

* Fixed `TrackService` leaving an unhandled promise rejection when a background push of activity
  entries failed. The failure is now logged to the console.
* Fixed vertical `TabSwitcher` not scrolling when its tabs do not fit.
* Restored the left padding on `DataView` group rows, so the expand/collapse chevron no longer sits
  flush against the edge.

### 📚 Libraries

* @xh/hoist-dev-utils `16.6 → 17.0`
