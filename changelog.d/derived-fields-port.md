### 🎁 New Features

* Added derived fields: set `FieldSpec.derivedFn` and `dependsOn` to compute a field from the other
  values on its record. In a Cube, a derived field with an `aggregator` such as `'SUM'` rolls up
  its leaf values. The new `'DERIVED'` aggregator computes it again on each group row and pivot
  cell, for ratios such as P&L in bps. See
  [Derived Fields](data/cube/README.md#derived-fields).
* Added `snapToZero()`, which returns 0 for a number within a tolerance of zero. Use it on a total
  before dividing by it, so that a tiny rounding remainder does not give a huge ratio.

### 🐞 Bug Fixes

* Fixed `WeightedAverageAggregator` showing a huge average where weights net to zero but leave a
  rounding remainder. The average is now null if the total weight is below `1e-6`. Set the new
  `weightTolerance` option to change that limit.
* Fixed `TreeMap`, `Sparkline` and rebased time series charts, which took a tiny rounding remainder
  for a real value. The result was a wrong node color, a spike in a flat line, or a huge percentage.
