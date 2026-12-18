# Build-related files

At build time, Hoist Dev Utils copies the contents of this directory along with the contents of
an application's `/client-app/public/` directory into the build output, making all files available
at runtime via `https://your-app-url/public/`.

Some notes on usage:

* `blank.html` - the MSAL redirect target for silent and popup auth requests. It relays auth
  responses to the main app window via `msal-redirect-bridge.min.js`.
* `msal-redirect-bridge.min.js` - loaded by `blank.html` to broadcast auth responses to the main
  window.
* `preflight.js` - injected as a script tag by HDU build to run before any other Hoist or
  application code runs on the page. Used to start page load timing and run a low-level filter for
  browser compatibility.

Note that any app-level files with the same names will override the files provided here.

See [Hoist Dev Utils](https://github.com/xh/hoist-dev-utils) for additional details.
