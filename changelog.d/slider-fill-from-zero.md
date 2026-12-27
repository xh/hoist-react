### 🐞 Bug Fixes

* Fixed desktop `Slider` filling its track from `min` on a scale that runs below zero. The fill
  starts at zero again, as it did before v92, so it shows the size and direction of the value. A
  slider with no value now rests at zero on such a scale.
