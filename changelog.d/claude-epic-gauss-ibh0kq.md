### 🐞 Bug Fixes

* Fixed a leak of objects assigned to a `@managed` property after its owner was destroyed, such as
  by a late async load. They are now destroyed immediately.
