### ⚙️ Technical

* Improved read speed of pivoted Cube `View` group rows. Every group row now carries a slot for
  every pivot cell field, keeping row data out of V8's slower dictionary mode. A cell with no data
  is now present and `null` on the row, where it was previously absent.
