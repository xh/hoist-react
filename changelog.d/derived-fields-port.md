### 🎁 New Features

* Added derived fields: set `FieldSpec.derivedFn` and `dependsOn` to compute a field from the other
  values on its record. In a Cube, a derived field with an `aggregator` such as `'SUM'` rolls up
  its leaf values. The new `'DERIVED'` aggregator computes it again on each group row and pivot
  cell, for ratios such as P&L in bps. See
  [Derived Fields](data/cube/README.md#derived-fields).
