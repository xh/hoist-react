### 🎁 New Features

* `@xh/hoist/mobx` now re-exports MobX `createAtom` and its `IAtom` type. Use an atom to make
  non-observable data, such as a service cache kept in a plain `Map`, take part in MobX tracking.
