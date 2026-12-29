### 🎁 New Features

* Added derived fields: set `FieldSpec.derivedFn` and `dependsOn` to compute a field from the other
  values on its record. In a Cube, a derived field with an `aggregator` rolls up its leaf values.
  One without is computed on each group row and pivot cell, for ratios such as P&L in bps. See
  [Derived Fields](data/cube/README.md#derived-fields).
