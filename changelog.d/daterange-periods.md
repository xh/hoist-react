### 🎁 New Features

* Added `dateRangeContext()` to `@xh/hoist/cmp/daterange`, to resolve date range selections without
  a `DateRangePickerModel`, and `businessDayOnOrAfter()` beside `businessDayOnOrBefore()`.
* Added `parsePeriod()` and `shiftByPeriod()` to `@xh/hoist/cmp/daterange`, to step a date by a
  period such as `3M` or `+5D`. By default they count business days and land on one.
