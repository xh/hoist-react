### 🎁 New Features

* `useOnVisibleChange` and `observeVisibleChange` now take a `debounce` option, as `useOnResize`
  does. Pass a `debounce` of 0 to run the handler just after the browser draws the element, so
  heavy work on a tab switch does not delay drawing the tab.

### 🐞 Bug Fixes

* Fixed `useOnResize` and `observeResize` with a `debounce` still running their handler once
  disconnected, e.g. up to 100ms after a `TreeMap`, `PdfViewer` or `DashContainer` unmounts.
