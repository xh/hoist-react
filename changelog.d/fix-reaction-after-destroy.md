### 🐞 Bug Fixes

* Fixed `addReaction()` and `addAutorun()` starting a reaction on an already destroyed object, which
  was never disposed. Such a call now starts nothing and returns a no-op disposer.
  Persisting a property of a destroyed object likewise no longer starts writing its state.
