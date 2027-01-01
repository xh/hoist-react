# Version Compatibility

Hoist applications are built on a pairing of **hoist-react** (client) and **hoist-core** (server),
plus **hoist-dev-utils** (the Rsbuild build tooling consumed by apps as a devDependency). These
libraries evolve together but are versioned independently. Running a mismatched combination can
cause failures that are difficult to diagnose. A hoist-core below the required minimum stops the
app at startup with a clear message. hoist-core mismatches surface at runtime; hoist-dev-utils
mismatches surface at build / dev-server time.

This document provides a single reference for which hoist-core and hoist-dev-utils versions are
required, recommended, or tested with each hoist-react release.

> [!IMPORTANT]
> **Use this document to choose versions, not to upgrade.** Its notes leave out most required
> changes. Before you upgrade any of these libraries, read its upgrade notes for every major version
> you cross. Each section below gives their location.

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

Each row states what was true of a release when it shipped, so it never goes stale. Do not add advice
that a later release can change, such as a dependency pin or a workaround for an open bug. That
belongs in the CHANGELOG or upgrade notes of the library that needs it. Link to it from here.

Keep each Notes cell to one or two short sentences or a few key terms: only what a reader must know
to choose a version, and whether the pairing needs app changes. The CHANGELOG and upgrade notes
hold the details. Do not list features or removed options here.

**Template row:**

```markdown
| XX.0 | -- | | YY.x | Key terms, or `No new hoist-core requirement` |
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

**Required reading before an upgrade:** `docs/upgrade-notes/v{NN}-upgrade-notes.md`, for every
hoist-react major you cross (v73 on).

| hoist-react | Min Core Required | Recommended Core | Max Core Tested | Notes |
|---|---|---|---|---|
| 94.0 | -- | 47.0 | | Admin Console compare tools: marking records as environment-specific (`xhDifferConfig`), and an audit entry in each environment they write to, need core 47 there |
| 93.0 | -- | 45.2 | | Multi-sheet workbook export (`GridExportService.exportWorkbookAsync`) needs core 45.2 |
| 92.0 | 45.0.0 | 45.0 | 45.0 | No new hoist-core requirement |
| 91.0 | 45.0.0 | 45.0 | 45.0 | Released together with hoist-core 45 - upgrade both |
| 90.0 | -- | 44.0 | 44.1 | Admin connection pool purge buttons fail below core 44 |
| 89.0 | -- | 42.0 | 43.0 | No new server-side pairing requirements |
| 88.1 | -- | 42.0 | 42.0 | Use 88.1.2 or later. Server-side `manageGlobal` for views (42, degrades gracefully) |
| 87.0 | 40.5.0 | 41.0 | 41.0 | `ViewManager` bulk edit (40.5), directory group names and tabbed config editor (41, degrade gracefully) |
| 86.0 | -- | 40.0.1 | 40.0.1 | Client `MetricsService`, `Runner` API, remote-`traceparent` spans |
| 85.0 | -- | 39.0 | 39.0 | Nested app-load spans, `InitContext`, name-based `sampleRules` |
| 84.0 | 38.0 | | 38.0 | Span sampling, OTEL tag alignment, log level overrides |
| 83.0 | 37.0 | | 37.0 | OTEL tracing, static defaults, metrics publishing |
| 82.0 | -- | 36.3 | 36.3 | Admin Metrics tab |
| 81.0 | 36.1 | | 36.2 | Efficient identity init |
| 80.0 | -- | | 36.0 | |
| 79.0 | -- | 35.0 | 35.0 | `clientAppCode` tracking, log file deletion |
| 78.0 | -- | | 34.x | |
| 77.x | -- | | 33.x | Highcharts v12 (client-only) |
| 76.0 | -- | 32.0 | 32.0 | View visibility editing, basic view state |
| 75.0 | -- | | 31.x | WebSockets enabled by default |
| 74.x | -- | | 31.x | ViewManager improvements |
| 73.0 | 31.0 | | 31.0 | Consolidated Admin Clients tab, TrackLog properties |
| 72.1 | -- | 28.1 | 28.1 | JSON Search in Admin Console |
| 72.0 | -- | | 28.0 | Mobile Navigator rebuild |
| 71.0 | 27.0 | | 27.0 | ViewManager, cluster state monitoring |
| 70.0 | -- | | 26.x | ViewManager, persistence improvements |
| 69.0 | 24.0 | | 24.0 | Activity tracking batch upload, memory monitoring |
| 68.0 | 22.0 | | 22.0 | Consolidated Alert Banner polling |
| 67.0 | 21.0 | | 21.0 | CachedValue (replaces ReplicatedValue) |
| 66.x | -- | | 20.x | HoistAuthModel introduction |
| 65.0 | -- | | 20.x | hoist-dev-utils >= 9 |
| 64.0 | 20.0 | | 20.0 | Multi-instance clustering, AG Grid 31 |
| 63.0 | 19.0 | | 19.0 | Activity/client error tracking APIs, Blueprint 5 |
| 62.0 | -- | | 18.x | hoist-dev-utils >= 8 |
| 61.0 | -- | 18.4 | 18.4 | Config override display in Admin Console |
| 60.0 | 18.0 | | 18.0 | Role Management system |
| 59.0 | -- | 17.2 | 17.2 | JDBC connection pool monitoring |
| 58.0 | -- | 16.4 | 16.4 | `forceReload` version check, `TrackOptions.logData` |
| 57.0 | -- | 16.3 | 16.3 | Alert banner presets, HOIST_IMPERSONATOR role |
| 56.0 | 16.0 | | 16.0 | AG Grid 29, local prefs migration |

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
to find the minimum hoist-react version for a given core release. A "recommended" version is the
natural pairing, not a hard requirement.

**Required reading before an upgrade:**
`https://github.com/xh/hoist-core/blob/develop/docs/upgrade-notes/v{NN}-upgrade-notes.md`, for every
hoist-core major you cross (v34 on).

| hoist-core | Min hoist-react | Notes |
|---|---|---|
| 45.0 | 91.0 | Agent docs move to Hoist Docs, which needs hoist-react 91. No runtime dependency. |
| 44.0 | 90.0 recommended | Connection pool purge endpoint for the Admin Console |
| 43.0 | -- | Grails 8 / Spring Boot 4 / Java 21 server upgrade. No client-facing changes and no hoist-react bump. |
| 42.0 | 88.0 recommended | Server controls global view access with `globalWriteRoles`, and enforces it for older hoist-react too. |
| 41.0 | 87.0 recommended | Tabbed config editor, directory group names and search |
| 40.5 | 87.0 recommended | `ViewManager` group rename and bulk edit. hoist-react 87 requires it. |
| 40.0 | 86.0 recommended | Client metrics. Take 40.0.1+, which adds the endpoint. |
| 39.0 | 85.0 recommended | Telemetry package restructuring, typed config, preference and role specs, JDK 25 toolchain |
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
| 92.0 | -- | 17.0 | Blueprint removed. dev-utils 17 requires hoist-react 92, so upgrade both together. |
| 89.0 | -- | 16.1 | App unit tests need `configureVitest()` from 16.1. Builds work with 16.0. |
| 88.0 | 16.0 | 16.0 | TC39 decorators. Upgrade both together. |
| 87.1 | -- | 15.0.1 | Take 15.0.1+, not 15.0.0. dev-utils 15 requires hoist-react 87.1. |
| 87.0 | 14.0 | 14.0 | React 19 types and pnpm support. |
| 86.0 | -- | 13.0.1 | Verify `flex: 1 1 0` styles - see the [v86 notes](./upgrade-notes/v86-upgrade-notes.md). |
| 83.0 | -- | 12.0 | dev-utils 12's same-port dev proxy pairs with the hoist-react 83.0.2 `WebSocketService` fix. |
| 73.0 | -- | 11.0 | Strongly recommended. Requires an ESLint config migration. |
| 71.0 | -- | 10.0 | dev-utils 10 sets its minimum at hoist-react 71. |
| 66.1 | 9.0.1 | | `type-fest` required for TS compile. |
| 65.0 | 9.0 | | Static assets moved to `/public`. |
| 62.0 | 8.0 | | |

### Reverse Lookup: hoist-dev-utils → hoist-react

Minimum hoist-react version (and Node floor, where declared) for each dev-utils major, plus any
minor that changes a pairing. These are hard gates stated in the [hoist-dev-utils CHANGELOG](https://github.com/xh/hoist-dev-utils/blob/develop/CHANGELOG.md).

**Required reading before an upgrade:**
`https://github.com/xh/hoist-dev-utils/blob/develop/docs/upgrade-notes/v{NN}-upgrade-notes.md`, for
every dev-utils major you cross (v16 on). For earlier majors, read the CHANGELOG.

| hoist-dev-utils | Min hoist-react | Min Node | Notes |
|---|---|---|---|
| 17.0 | 92.0 | 22.18 | Drops Blueprint support and changes how apps run local checkouts. Requires app changes. |
| 16.6 | -- | -- | Changelog fragments, and markdown release notes that hoist-react 91.1+ renders. |
| 16.4.2 | -- | -- | Blocks `@rspack/core` versions that break production builds. Needs a pnpm override - see its CHANGELOG entry. |
| 16.4.1 | -- | -- | Do not use - production builds show blank Highcharts charts. Take 16.4.2. |
| 16.3 | -- | -- | Superseded by 16.4.2. |
| 16.1 | -- | -- | Adds `configureVitest()`, which needs hoist-react 89. Builds keep the 88 floor. |
| 16.0 | 88.0 | 22.15 | Rsbuild replaces webpack, and TC39 decorators replace `legacy`. Both require app changes. |
| 15.0 | 87.1 | 22.15 | Take 15.0.1+ - 15.0.0 can crash app boot. Apps must be TypeScript-only, with no `.jsx` files. Ships ESLint v10. |
| 14.0 | 87.0 | 22.15 | React 19 types. Adds pnpm support - pnpm apps must declare every package they import. |
| 13.0 | -- | 22.11 | Take 13.0.1+. Markdown files now import as strings; verify `flex: 1 1 0` styles. |
| 12.0 | 83.0.2 | | Same-port dev proxy, with a new `/api/` default for `baseUrl`. |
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

A hoist-core below Min Core Required stops the app at startup. The error message names the
hoist-core version that hoist-react requires.

Other mismatches do not fail this way. A core below Recommended Core can lack the endpoints a
feature needs. A core above Max Core Tested can bring changes this release was not tested with.
Their symptoms range from missing API endpoints (404 errors) to subtle data format
incompatibilities. Always check this matrix before investigating other causes.

### Confusing "required" vs "recommended"

A **required** core version is a hard gate — the app will not function without it. A
**recommended** core version unlocks specific features but the app will run without it. Check the
CHANGELOG or upgrade notes for details on what each recommended version enables.

### Forgetting hoist-dev-utils compatibility

Some hoist-react upgrades also require a corresponding hoist-dev-utils upgrade, and each dev-utils
major sets its own minimum hoist-react. These are build-time dependencies, so failures appear when
starting the dev server or building rather than at runtime. See
[hoist-react ↔ hoist-dev-utils](#hoist-react--hoist-dev-utils) above.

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
