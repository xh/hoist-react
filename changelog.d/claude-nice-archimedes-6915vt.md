### ⚙️ Technical

* Removed five entries from the internal `dynamics/desktop` registry. `StatCard` and `Sparkline` now
  render their tooltips from shared code, and `Grid` finds `ModalSupportModel` and
  `DashContainerViewModel` without importing them. No app changes.
