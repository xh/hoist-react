### ⚙️ Technical

* Moved `type-fest` from `devDependencies` to `dependencies`. Hoist's published TypeScript source
  imports its types, so apps no longer rely on `@xh/hoist-dev-utils` to install it.
