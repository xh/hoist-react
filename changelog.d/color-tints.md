### 💥 Breaking Changes

* Renamed the transparent members of every color family from `-trans1` and `-trans2` to `-tint`
  and `-tint-strong`, for example `--xh-intent-primary-tint`. Their alphas `--xh-intent-a1` and
  `--xh-intent-a2` are now `--xh-tint-alpha` and `--xh-tint-strong-alpha`, and the `ColorMember`
  values `trans1` and `trans2` are now `tint` and `tintStrong`. Rename each use in app SCSS and
  code, since the old names are gone.
