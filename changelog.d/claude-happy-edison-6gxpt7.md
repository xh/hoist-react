### 🐞 Bug Fixes

* Fixed desktop `Button` and `SegmentedControl` labels spilling past their edges when too long for
  the space. A button label still runs into the padding, then clips at the button's edge. Segmented
  control labels fade out at the option's edge, but only when they cannot all fit.
