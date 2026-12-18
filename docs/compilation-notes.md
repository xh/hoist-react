# Compilation & Packaging Notes

## Source Distribution Model

Hoist React is published to NPM as raw TypeScript source—no precompiled bundles. The NPM package
contains the TypeScript source, generated type declarations and the Hoist Docs index, along with
package metadata. No JavaScript is emitted.

## Application Compilation Process

Each Hoist application handles compilation using the `configureRsbuild()` function from
[hoist-dev-utils](https://github.com/xh/hoist-dev-utils). This standardized
[Rsbuild](https://rsbuild.rs) configuration instructs SWC to transpile both application code and
Hoist React source from `node_modules`, including Hoist's TC39 (`2023-11`) decorators. The app
build is the point at which TypeScript is converted to JavaScript.

For application developers, this is all built-in. There is no need to configure Rsbuild or SWC
directly unless implementing custom build requirements.

## Running Against a Local Checkout

An app can build against local checkouts in place of the installed packages. A library change then
shows up in the app as you make it. This works for hoist-react, hoist-core and companion packages
that ship as source, such as `@xh/hoist-chat-kit`.

Each app repo lists its checkouts in `xh-checkouts.local.json`, a gitignored file at the repo
root. The file maps a package id to a checkout path, relative to the file:

```json
{
    "@xh/hoist": "../hoist-react-worktrees/my-feature",
    "io.xh:hoist-core": "../hoist-core"
}
```

Edit the file with the `xh-checkouts` command:

```bash
xh-checkouts set hoist-react       # a paired worktree, else the sibling ../hoist-react
xh-checkouts set hoist-react ../hoist-react-worktrees/my-feature
xh-checkouts show                  # each checkout, its path and its branch
xh-checkouts remove hoist-react    # back to the installed release
```

Then run the app as usual. Every tool that builds the app reads the same file:

| Tool | What it does with the file |
|---|---|
| `pnpm start` | Builds each npm package from its checkout |
| `pnpm test` | Runs the unit tests against each npm checkout |
| `xh-checkouts typecheck` | Type-checks against each npm checkout |
| `./gradlew bootRun` | Includes each Gradle checkout, such as hoist-core, through `settings.gradle` |

A running dev server keeps the checkouts it started with, so restart it after a change. Production
builds ignore the file. Set `XH_CHECKOUTS=off` to ignore it for one run. The build banner shows the
path and branch of each checkout it uses.

`xh-checkouts` ships in `@xh/hoist-cli`, with `xh-server`, a command that starts, stops and checks
an app's two dev servers in the background. Apps get both commands through hoist-dev-utils 17 or
later. Run `npm install -g @xh/hoist-cli` to put them on your `PATH`.

See the hoist-dev-utils README sections
[Local checkouts](https://github.com/xh/hoist-dev-utils#local-checkouts) and
[Dev servers with xh-server](https://github.com/xh/hoist-dev-utils#dev-servers-with-xh-server) for
app setup, shared dependencies, and type checks against a checkout. To move an app from the
`startWithHoist` and `testWithHoist` scripts of hoist-dev-utils 16, see its
[v17 upgrade notes](https://github.com/xh/hoist-dev-utils/blob/develop/docs/upgrade-notes/v17-upgrade-notes.md).

## Why This Approach?

We chose this approach because we maintain a standardized build pipeline across all Hoist projects.
By centralizing the Rsbuild configuration in hoist-dev-utils, we ensure consistent compilation
behavior, avoid bundling complexity within the library itself, and keep the source transparent and
debuggable for application developers.

## See Also

- [hoist-dev-utils](https://github.com/xh/hoist-dev-utils) - Rsbuild configuration and build tooling
- [Toolbox rsbuild.config.mjs](https://github.com/xh/toolbox/blob/develop/client-app/rsbuild.config.mjs) - Example configuration in a Hoist application


------------------------------------------

☎️ info@xh.io | <https://xh.io>
Copyright © 2026 Extremely Heavy Industries Inc.
