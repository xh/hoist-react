# Version Compatibility

Hoist applications are built on a pairing of **hoist-react** (client) and **hoist-core** (server),
plus **hoist-dev-utils** (the Rsbuild build tooling consumed by apps as a devDependency). These
libraries evolve together but are versioned independently. Running a mismatched combination can
cause failures that are difficult to diagnose — error messages typically don't indicate a version
mismatch. hoist-core mismatches surface at runtime; hoist-dev-utils mismatches surface at build /
dev-server time.

This document provides a single reference for which hoist-core and hoist-dev-utils versions are
required, recommended, or tested with each hoist-react release.

## Maintaining This Document

Update this document whenever a new hoist-react major version is released or a new hoist-core
dependency is introduced. Use the following checklist:

1. Add a new row to the [Compatibility Matrix](#compatibility-matrix) with the new hoist-react
   version
2. Set **Min Core Required** if the release introduces a hard dependency on a new core version
   (check the CHANGELOG for "Requires hoist-core" entries). **If this value changes, update
   `MIN_HOIST_CORE_VERSION` in `core/XH.ts` to match** - that constant is what actually enforces
   the minimum at runtime, and it is easy to miss. See [Min Core Required](#reading-the-matrix).
3. Set **Recommended Core** if the release has features that benefit from a newer core version but
   don't strictly require it
4. Set **Max Core Tested** to the highest hoist-core version verified at the time of release
5. Update the [Reverse Lookup](#reverse-lookup-hoist-core--hoist-react) table if the new core
   version introduces breaking changes for older hoist-react versions
6. Update the [hoist-react ↔ hoist-dev-utils](#hoist-react--hoist-dev-utils) tables if the release
   requires or recommends a new dev-utils version, or if a new dev-utils major has been released
   (check both CHANGELOGs for "Requires hoist-react" / "Requires ... hoist-dev-utils" entries)
7. Link to upgrade notes if available

**Template row:**

```markdown
| XX.0 | -- | | YY.x | [Upgrade notes](./upgrade-notes/vXX-upgrade-notes.md) |
```

## Reading the Matrix

The compatibility matrix uses three requirement levels:

| Level | Meaning |
|---|---|
| **Min Core Required** | Hard minimum — the app won't function below this hoist-core version. hoist-core does not guarantee backward-compatible APIs, so this is a real constraint. Enforced at startup by `EnvironmentService`, which throws when the server reports a version below `MIN_HOIST_CORE_VERSION` (`core/XH.ts`). This column and that constant must agree. |
| **Recommended Core** | Features available only with this core version or higher, but not a hard gate for basic operation. |
| **Max Core Tested** | The highest hoist-core version verified with this hoist-react release. Running a newer core is untested and could introduce incompatibilities. |

**Conventions:**
- `--` in Min Core Required means "unchanged from the previous version — scan down the table to
  find the last explicitly stated minimum."
- Max Core Tested represents the known-good ceiling. Developers running a core version above this
  should upgrade hoist-react to the version tested with that core.

## Compatibility Matrix

### v56+ (Active Support)

Verified against both hoist-react and hoist-core changelogs.

| hoist-react | Min Core Required | Recommended Core | Max Core Tested | Notes | Upgrade |
|---|---|---|---|---|---|
| 92.0 | 45.0.0 | 45.0 | 45.0 | No new hoist-core requirement | [Notes](./upgrade-notes/v92-upgrade-notes.md) |
| 91.0 | 45.0.0 | 45.0 | 45.0 | Released together with hoist-core 45, which requires hoist-react 91. Agent docs for both come from Hoist Docs, which reads hoist-core's docs index from 45 on | [Notes](./upgrade-notes/v91-upgrade-notes.md) |
| 90.0 | -- | 44.0 | 44.1 | Admin Console Connection Pool Monitor purge buttons call a core 44 endpoint and fail on older cores | [Notes](./upgrade-notes/v90-upgrade-notes.md) |
| 89.0 | -- | 42.0 | 43.0 | No new server-side pairing requirements | [Notes](./upgrade-notes/v89-upgrade-notes.md) |
| 88.1 | -- | 42.0 | 42.0 | Use 88.1.2 or later - earlier 88 releases drop `MsalClient` defaults. `ViewManagerModel.manageGlobal` derived from server `globalWriteRoles` (42, degrades gracefully). TC39 decorators are client-only - requires hoist-dev-utils 16 | [Notes](./upgrade-notes/v88-upgrade-notes.md) |
| 87.0 | 40.5.0 | 41.0 | 41.0 | `ViewManager` group rename + bulk edit (40.5); directory group names/search, tabbed config editor (41, degrade gracefully) | [Notes](./upgrade-notes/v87-upgrade-notes.md) |
| 86.0 | -- | 40.0.1 | 40.0.1 | Client `MetricsService`, `Runner` API, remote-`traceparent` spans | [Notes](./upgrade-notes/v86-upgrade-notes.md) |
| 85.0 | -- | 39.0 | 39.0 | Nested app-load spans, `InitContext`, name-based `sampleRules` | [Notes](./upgrade-notes/v85-upgrade-notes.md) |
| 84.0 | 38.0 | | 38.0 | Span sampling, OTEL tag alignment, log level overrides | [Notes](./upgrade-notes/v84-upgrade-notes.md) |
| 83.0 | 37.0 | | 37.0 | OTEL tracing, static defaults, metrics publishing | [Notes](./upgrade-notes/v83-upgrade-notes.md) |
| 82.0 | -- | 36.3 | 36.3 | Admin Metrics tab | [Notes](./upgrade-notes/v82-upgrade-notes.md) |
| 81.0 | 36.1 | | 36.2 | Efficient identity init | [Notes](./upgrade-notes/v81-upgrade-notes.md) |
| 80.0 | -- | | 36.0 | | [Notes](./upgrade-notes/v80-upgrade-notes.md) |
| 79.0 | -- | 35.0 | 35.0 | `clientAppCode` tracking, log file deletion | [Notes](./upgrade-notes/v79-upgrade-notes.md) |
| 78.0 | -- | | 34.x | | [Notes](./upgrade-notes/v78-upgrade-notes.md) |
| 77.x | -- | | 33.x | Highcharts v12 (client-only) | [Notes](./upgrade-notes/v77-upgrade-notes.md) |
| 76.0 | -- | 32.0 | 32.0 | View visibility editing, basic view state | [Notes](./upgrade-notes/v76-upgrade-notes.md) |
| 75.0 | -- | | 31.x | WebSockets enabled by default | [Notes](./upgrade-notes/v75-upgrade-notes.md) |
| 74.x | -- | | 31.x | ViewManager improvements | [Notes](./upgrade-notes/v74-upgrade-notes.md) |
| 73.0 | 31.0 | | 31.0 | Consolidated Admin Clients tab, TrackLog properties | [Notes](./upgrade-notes/v73-upgrade-notes.md) |
| 72.1 | -- | 28.1 | 28.1 | JSON Search in Admin Console | |
| 72.0 | -- | | 28.0 | Mobile Navigator rebuild | |
| 71.0 | 27.0 | | 27.0 | ViewManager, cluster state monitoring | |
| 70.0 | -- | | 26.x | ViewManager, persistence improvements | |
| 69.0 | 24.0 | | 24.0 | Activity tracking batch upload, memory monitoring | |
| 68.0 | 22.0 | | 22.0 | Consolidated Alert Banner polling | |
| 67.0 | 21.0 | | 21.0 | CachedValue (replaces ReplicatedValue) | |
| 66.x | -- | | 20.x | HoistAuthModel introduction | |
| 65.0 | -- | | 20.x | hoist-dev-utils >= 9 | |
| 64.0 | 20.0 | | 20.0 | Multi-instance clustering, AG Grid 31 | |
| 63.0 | 19.0 | | 19.0 | Activity/client error tracking APIs, Blueprint 5 | |
| 62.0 | -- | | 18.x | hoist-dev-utils >= 8 | |
| 61.0 | -- | 18.4 | 18.4 | Config override display in Admin Console | |
| 60.0 | 18.0 | | 18.0 | Role Management system | |
| 59.0 | -- | 17.2 | 17.2 | JDBC connection pool monitoring | |
| 58.0 | -- | 16.4 | 16.4 | `forceReload` version check, `TrackOptions.logData` | |
| 57.0 | -- | 16.3 | 16.3 | Alert banner presets, HOIST_IMPERSONATOR role | |
| 56.0 | 16.0 | | 16.0 | AG Grid 29, local prefs migration | |

### Pre-v56 (Historical / Best Effort)

Derived from changelog entries. Core version requirements may be approximate.

| hoist-react | Min Core Required | Recommended Core | Max Core Tested | Notes |
|---|---|---|---|---|
| 53.0 | 14.4 | | 14.4 | HOIST_ADMIN_READER role |
| 50.0 | 14.0 | | 14.0 | Excel export with FieldType |
| 48.0 | -- | 13.2 | 13.2 | Admin log file metadata |
| 44.0 | 10.0 | | 10.0 | JsonBlobService APIs, Alert Banner endpoints |
| 36.1 | 8.3 | | 8.3 | JsonBlobService, Admin Activity/Error tracking |
| 35.0 | 8.0 | | 8.0 | Admin Activity Tracking tab |
| 26.0 | ~6.1 | | 6.1 | WebSocket support |
| 15.0 | 5.0 | | 5.0 | Role loading, authentication changes |
| 5.0 | 3.0 | | 3.0 | Multi-environment config unwinding |

## Reverse Lookup: hoist-core → hoist-react

Since hoist-core does not guarantee backward compatibility with older hoist-react versions,
upgrading core without upgrading react can break things — not just miss features. Use this table
to find the minimum hoist-react version for a given core release.

| hoist-core | Min hoist-react | Notes |
|---|---|---|
| 45.0 | 91.0 | Agent docs: hoist-core 45 drops its bundled MCP and CLI tools, and its docs are served by Hoist Docs, which an app gets with hoist-react 91. No runtime dependency, but on older hoist-react the agent has no hoist-core reference. |
| 44.0 | 90.0 recommended | Connection pool purge endpoint, called by the Purge Connections buttons in v90's Admin Console. Older hoist-react does not call it. No hard hoist-react bump. |
| 43.0 | -- | Grails 8 / Spring Boot 4 / Java 21 server upgrade. No client-facing changes and no hoist-react bump. |
| 42.0 | 88.0 recommended | `JsonBlobService` limits global blob writes to `xhJsonBlobConfig.globalWriteRoles` and reports `manageGlobal` on `xhView/allData`, consumed by v88's `ViewManagerModel`. Older hoist-react keeps its client-side `manageGlobal`, which the server now also enforces. No hard hoist-react bump. |
| 41.0 | 87.0 recommended | Tabbed/typed config editor, directory group names + search endpoints - consumed by v87's Admin Console, which degrades gracefully without them. No hard hoist-react bump. |
| 40.5 | 87.0 recommended | `ViewManager` group rename + bulk-editing endpoints consumed by v87 (which requires 40.5 as its floor). No hard hoist-react bump from 40.0. |
| 40.0 | 86.0 recommended | Client metrics `/xh/recordMetrics` endpoint (added in 40.0.1). No hard hoist-react bump; needed only by apps recording client metrics. |
| 39.0 | 85.0 recommended | Telemetry package restructuring, typed `ConfigSpec`/`PreferenceSpec`/`RoleSpec`, JDK 25 toolchain. No hard hoist-react bump from 38.0; v85 is the natural pairing. |
| 38.0 | 84.0 | Span sampling, OTEL tag alignment, log level overrides |
| 37.0 | 83.0 | OTEL tracing, metrics publishing |
| 36.3 | 82.0 recommended | Admin Metrics tab |
| 36.1 | 81.0 | Efficient identity init |
| 35.0 | 79.0 recommended | clientAppCode, log file deletion |
| 32.0 | 76.0 recommended | View state, visibility editing |
| 31.0 | 73.0 | Consolidated Admin Clients tab, TrackLog properties |
| 28.1 | 72.1 recommended | JSON Search in Admin Console |
| 27.0 | 71.0 | ViewManager, cluster state monitoring |
| 24.0 | 69.0 | Activity tracking batch upload |
| 22.0 | 68.0 | Consolidated Alert Banner polling |
| 21.0 | 67.0 | CachedValue |
| 20.0 | 64.0 | Multi-instance clustering |
| 19.0 | 63.0 | Activity/client error tracking APIs |
| 18.0 | 60.0 | Role Management system |
| 16.0 | 56.0 | AG Grid 29, local prefs migration |
| 14.4 | 53.0 | HOIST_ADMIN_READER role |
| 14.0 | 50.0 | Excel export with FieldType |
| 10.0 | 44.0 | JsonBlobService APIs |
| 8.0 | 35.0 | Admin Activity Tracking tab |

## hoist-react ↔ hoist-dev-utils

hoist-dev-utils is a build-time dependency: it supplies the bundler config that compiles both app
code and hoist-react's raw TypeScript source. A version mismatch therefore fails at build or
dev-server startup (`pnpm start` / `pnpm build`, or the yarn equivalents) rather than at runtime.
Requirements flow in both directions - dev-utils majors set a minimum hoist-react, and some
hoist-react releases require or strongly recommend a newer dev-utils.

Same conventions as the core matrix above: `--` means "unchanged from the previous version - scan
down to the last explicitly stated value."

Unlike hoist-core minimums (hard runtime gates), dev-utils minimums here reflect the oldest
pairing XH supports and tests with that hoist-react release - older dev-utils may happen to build,
but such pairings are untested and unsupported. dev-utils is a build-time-only devDependency, so
taking its current major alongside a hoist-react upgrade is low-cost and always the right move.

| hoist-react | Min Dev-Utils Required | Recommended Dev-Utils | Notes |
|---|---|---|---|
| 93.0 | 17.0 | 17.0 | `ChangelogService` needs the markdown release notes that dev-utils 17 writes. |
| 92.0 | -- | 17.0 | Blueprint removed. dev-utils 17 drops the Blueprint icon stubs and requires hoist-react 92, so upgrade both together. dev-utils 16 still builds 92, but logs `Could not resolve @blueprintjs/icons`. dev-utils 17 also raises its Node floor and changes how apps run against local checkouts - see its row in the [reverse lookup](#reverse-lookup-hoist-dev-utils--hoist-react). |
| 89.0 | -- | 16.1 | App unit tests with `@xh/hoist/test-support` compile through `configureVitest()`, added in dev-utils 16.1. Builds still work with 16.0. |
| 88.0 | 16.0 | 16.0 | TC39 decorators, build-wide - neither side pairs with the other's syntax, so upgrade both together. |
| 87.1 | -- | 15.0.1 | Take 15.0.1+, not 15.0.0. dev-utils 15 requires 87.1, enforced with a fail-fast build error. Apps taking v15 must also be TS-only (no `.jsx` files) and will see ESLint v10 rules. |
| 87.0 | 14.0 | 14.0 | React 19: dev-utils 14 ships `@types/react` 19.x and is required for apps adopting pnpm. (13.x can build v87 with `@types/react` 19.x pinned via `resolutions` - a transitional pairing only, not supported.) |
| 86.0 | -- | 13.0.1 | dev-utils 13 sets a Node floor of >= 22.11 and swaps the markdown loader - verify `flex: 1 1 0` styles (see [v86 notes](./upgrade-notes/v86-upgrade-notes.md)). |
| 83.0 | -- | 12.0 | dev-utils 12's same-port dev proxy pairs with the hoist-react 83.0.2 `WebSocketService` fix. |
| 73.0 | -- | 11.0 | Strongly recommended pairing; brings eslint 9 / `@xh/eslint-config` 7 (app eslint config migration). |
| 71.0 | -- | 10.0 | dev-utils 10 sets its minimum at hoist-react 71. |
| 66.1 | 9.0.1 | | `type-fest` required for TS compile. |
| 65.0 | 9.0 | | Static assets moved to `/public`. |
| 62.0 | 8.0 | | |

### Reverse Lookup: hoist-dev-utils → hoist-react

Minimum hoist-react version (and Node floor, where declared) for each dev-utils major, plus any
minor that changes a pairing. These are hard gates stated in the [hoist-dev-utils CHANGELOG](https://github.com/xh/hoist-dev-utils/blob/develop/CHANGELOG.md).

| hoist-dev-utils | Min hoist-react | Min Node | Notes |
|---|---|---|---|
| 17.0 | 92.0 | 22.18 | Removes the Blueprint icon stubs and the `loadAllBlueprintJsIcons` option. Builds fail fast on an earlier hoist-react, which would otherwise bundle the full Blueprint icon set. Local checkouts now come from one gitignored file, `xh-checkouts.local.json`. It replaces the `startWithHoist` and `testWithHoist` scripts, the `inlineHoist` and `inlinePackages` options, the `XH_INLINE_HOIST`, `XH_HOIST_REACT_PATH` and `XH_INLINE_PACKAGES` variables, and Gradle's `runHoistInline` flag, all of which need app changes. Adds the `xh-checkouts` and `xh-server` commands, also in the new `@xh/hoist-cli` package. See the [dev-utils v17 upgrade notes](https://github.com/xh/hoist-dev-utils/blob/develop/docs/upgrade-notes/v17-upgrade-notes.md) and [Running Against a Local Checkout](./compilation-notes.md#running-against-a-local-checkout). |
| 16.6 | -- | -- | Adds changelog fragments and the `xh-changelog` command - see [Changelog Entry Format](./changelog-format.md#where-entries-go). The app changelog build keeps wrapped bullets and sub-bullets, and adds markdown entries that hoist-react releases after 91.0 render in the release notes dialog. Earlier hoist-react releases show the same notes as plain text. |
| 16.4.2 | -- | -- | Builds and the dev server fail on `@rspack/core` 2.3.2 and 2.3.3. Apps must pin `'@rspack/core': 2.3.1` with a pnpm override in `client-app/pnpm-workspace.yaml` - see [Rspack minifier bugs](#rspack-minifier-bugs). |
| 16.4.1 | -- | -- | Superseded by 16.4.2 - do not use. It brings in `@rspack/core` 2.3.3, which leaves Highcharts charts blank in production builds. |
| 16.3 | -- | -- | Builds and the dev server fail on `@rspack/core` 2.3.2. Take 16.4.2+ and pin Rspack 2.3.1 - see [Rspack minifier bugs](#rspack-minifier-bugs). |
| 16.1 | -- | -- | Adds `configureVitest()`, the Vitest preset for app unit tests. The preset alone needs hoist-react 89, which ships the `@xh/hoist/test-support` kit. Builds keep the 88 floor. |
| 16.0 | 88.0 | 22.15 | Rsbuild replaces webpack, and TC39 `2023-11` decorators replace `legacy`. Both require app changes. |
| 15.0 | 87.1 | 22.15 | Take 15.0.1+ - 15.0.0 can crash app boot ([#4640](https://github.com/xh/hoist-react/issues/4640)). Apps must be TypeScript-only - `.jsx` files are no longer resolved or transpiled. Re-enables Terser name-mangling, ships ESLint v10 via `@xh/eslint-config` 8, and emits pre-compressed `.br` / `.gz` assets on prod builds. |
| 14.0 | 87.0 | 22.15 | React 19 / `@types/react` 19.x baseline. Adds pnpm support - apps adopting pnpm must take 14+, and must declare every package they import directly (see dev-utils CHANGELOG). webpack-dev-server 6. |
| 13.0 | -- | 22.11 | Take 13.0.1+. Markdown files now import as strings; verify `flex: 1 1 0` styles. |
| 12.0 | 83.0.2 | | Same-port dev proxy (`baseUrl` default now `/api/`); requires hoist-react's `WebSocketService` fix in 83.0.2. |
| 11.0 | 73.0 | | `@xh/eslint-config` 7 requires app eslint config migration (flat config). |
| 10.0 | 71.0 | | |
| 9.0 | 64.1 | | Static assets in `/public`; 9.0.1 adds `type-fest` (needed by hoist-react 66.1+). |

## Version Eras

A brief orientation to the major epochs of hoist-react / hoist-core development:

- **Modern Era (v64+, core v20+):** Multi-instance clustering, ViewManager, Java 17+, AG Grid v31+,
  HoistAuthModel, Blueprint 5→6. Active support with upgrade notes for each major version.
- **Middle Era (v44–v63, core v10–v19):** JsonBlobService, Role Management system, AG Grid
  maturation (v28→v29), DashCanvas, Persistence API, TypeScript migration.
- **Early Era (v5–v43, core v3–v9):** Foundational authentication, WebSocket support, Activity
  Tracking, initial AG Grid and Blueprint integration.

## Common Pitfalls

### Running hoist-core below the required minimum

Error messages from a version mismatch typically don't indicate the root cause. Symptoms range from
missing API endpoints (404 errors) to subtle data format incompatibilities. Always check this
matrix before investigating other causes.

### Confusing "required" vs "recommended"

A **required** core version is a hard gate — the app will not function without it. A
**recommended** core version unlocks specific features but the app will run without it. Check the
CHANGELOG or upgrade notes for details on what each recommended version enables.

### Forgetting hoist-dev-utils compatibility

Some hoist-react upgrades also require a corresponding hoist-dev-utils upgrade, and each dev-utils
major sets its own minimum hoist-react. These are build-time dependencies, so failures appear when
starting the dev server or building rather than at runtime. See
[hoist-react ↔ hoist-dev-utils](#hoist-react--hoist-dev-utils) above.

### Rspack minifier bugs

Two `@rspack/core` releases have minifier bugs that break production builds. Dev builds do not
minify, so neither bug shows up before deploy.

- **2.3.2** breaks classes that reference themselves in a static initializer, so the built app
  crashes on load. See [xh/hoist-dev-utils#85](https://github.com/xh/hoist-dev-utils/issues/85).
- **2.3.3** can give a local variable the same name as a kept class name, which leaves every
  Highcharts chart blank with `Cannot access '...' before initialization`. See
  [web-infra-dev/rspack#16695](https://github.com/web-infra-dev/rspack/issues/16695).

Take hoist-dev-utils 16.4.2 or later. It refuses to build or start the dev server with either
version, and pins Rsbuild to 2.3.1. Rsbuild's `~2.3.x` range for Rspack still resolves 2.3.3, so
apps must also pin Rspack with a pnpm override in `client-app/pnpm-workspace.yaml`:

```yaml
overrides:
  '@rspack/core': 2.3.1
```

Keep the override if the app already has one, but change it to 2.3.1. 16.3 advised 2.3.0. Restore
it if 16.4.1 led you to remove it. Remove it once a fixed Rspack release ships and hoist-dev-utils
raises its floor.

### Upgrading hoist-core without upgrading hoist-react

hoist-core does not guarantee backward-compatible APIs with older hoist-react versions. Upgrading
core can break things, not just miss features. Always consult the [Reverse Lookup](#reverse-lookup-hoist-core--hoist-react) table and plan to upgrade both
libraries together.

## References

- [hoist-react CHANGELOG](../CHANGELOG.md) — version history and release notes
- [hoist-core CHANGELOG](https://github.com/xh/hoist-core/blob/develop/CHANGELOG.md) — server-side
  version history
- [hoist-dev-utils CHANGELOG](https://github.com/xh/hoist-dev-utils/blob/develop/CHANGELOG.md) —
  build tooling version history
- [Upgrade Notes](./upgrade-notes/) — step-by-step guides for major version upgrades
