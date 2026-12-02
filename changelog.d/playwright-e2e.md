### 🐞 Bug Fixes

* Fixed `PrefService` leaving an unhandled promise rejection when a background save of changed prefs
  failed. The failure is now logged and reported to the server, with no alert.
* Fixed app startup saving the default `xhSizingMode` pref for any user without a saved mode.
  Startup now applies the mode without a server write.
