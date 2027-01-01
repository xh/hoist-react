### 🎁 New Features

* Rebuilt the Admin Console tools that compare configs, preferences and JSON blobs across
  environments. They compare every environment in `xhAppInstances` at once, plus snapshots, and show
  the status of each. An admin stages changes, reviews them, then applies them as a batch.
* Added "environment-specific" marking to those tools, for records whose values are meant to differ
  in each environment, such as a host name. Requires a hoist-core version that provides the
  `xhDifferConfig` config.
* `xhAppInstances` now accepts each environment as an object with a `name` and a `url`, as well as a
  plain URL. Keep plain URLs in any environment that runs an earlier hoist-react version, which
  cannot read the object form.
* Changes applied with those tools are recorded in Activity Tracking in each environment that they
  change. Requires hoist-core 47 in that environment.

### ⚙️ Technical

* The Admin Console tools that compare environments no longer report a difference in
  `overrideValue`, which belongs to the instance config of each environment.
* Those tools no longer compare or copy the `token` of a JSON blob. Each environment generates its
  own token.
