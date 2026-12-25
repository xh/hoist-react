# Hoist React Documentation Index

This is the primary catalog for all hoist-react documentation. It indexes package-level READMEs,
cross-cutting concept docs, and DevOps guides — with descriptions and key topics to support fast,
targeted retrieval.

## How to Use This Index

**AI coding agents:** Scan the tables below and match the **Key Topics** column against the APIs,
classes, or patterns you're working with. Use the [Quick Reference by Task](#quick-reference-by-task)
table to map natural-language goals to the right document.

**Application developers:** Navigate by package to find architecture, configuration, and usage
patterns for specific hoist-react features. Start with the [Core Framework](#core-framework) table
for foundational concepts, then drill into [Components](#components) or [Utilities](#utilities).

**Library developers:** In addition to the docs below, see
[`/CLAUDE.md`](../CLAUDE.md) for architecture patterns and AI assistant guidance, and
[Coding Conventions](./coding-conventions.md) for detailed code style and naming conventions.

## Quick Reference by Task

| If you need to... | Start here                                                                                                          |
|---|---------------------------------------------------------------------------------------------------------------------|
| Understand the component/model/service pattern | [`/core/`](../core/README.md)                                                                                       |
| Work with `XH` singleton API | [`/core/`](../core/README.md)                                                                                       |
| Build or configure a data grid | [`/cmp/grid/`](../cmp/grid/README.md)                                                                               |
| Render a Cube view as a grid, with or without pivoting | [`/cmp/cubegrid/`](../cmp/cubegrid/README.md) |
| Build a form with validation | [`/cmp/form/`](../cmp/form/README.md)                                                                               |
| Understand input change/commit lifecycle | [`/cmp/input/`](../cmp/input/README.md)                                                                             |
| Create a tabbed interface | [`/cmp/tab/`](../cmp/tab/README.md)                                                                                 |
| Build a desktop app or explore desktop components | [`/desktop/`](../desktop/README.md)                                                                                 |
| Build a configurable dashboard | [`/desktop/cmp/dash/`](../desktop/cmp/dash/README.md)                                                               |
| Configure a desktop panel (toolbars, masks, collapse) | [`/desktop/cmp/panel/`](../desktop/cmp/panel/README.md)                                                             |
| Show an info or warning banner within a panel | [Panel Banners](../desktop/cmp/panel/README.md#banners) |
| Build a mobile app | [`/mobile/`](../mobile/README.md)                                                                                   |
| Save and restore named view configurations | [`/cmp/viewmanager/`](../cmp/viewmanager/README.md)                                                                 |
| Select a period or date range (presets, lookbacks, months, custom) | [`/cmp/daterange/`](../cmp/daterange/README.md)                                                                   |
| Display a PDF document (page nav, zoom, find, download) | [`/cmp/pdfviewer/`](../cmp/pdfviewer/README.md) |
| Let users reorder a list by drag or keyboard | [`/cmp/sortablelist/`](../cmp/sortablelist/README.md) |
| Show the fields of a record as labeled values | [`/cmp/propertytable/`](../cmp/propertytable/README.md) |
| Compare JSON values and show where they differ | [`/cmp/jsondiff/`](../cmp/jsondiff/README.md) |
| Label a status, category or value, or show removable or toggle chips | [`/cmp/chip/`](../cmp/chip/README.md) |
| Style a heading, label, description, caption or code text | [`/cmp/text/`](../cmp/text/README.md) |
| Set off a note, caveat or warning within content | [`/cmp/callout/`](../cmp/callout/README.md) |
| Add buttons, button groups, menu buttons and split buttons, on desktop or mobile | [`/cmp/button/`](../cmp/button/README.md) |
| Show progress or usage against a limit as a bar | [`/cmp/progressbar/`](../cmp/progressbar/README.md) |
| Open content beside a target on click or hover | [`/cmp/popover/`](../cmp/popover/README.md) |
| Show a form or other rich content in a modal dialog | [`/cmp/dialog/`](../cmp/dialog/README.md) |
| Show a menu blade or side panel docked to the window edge | [`/cmp/drawer/`](../cmp/drawer/README.md) |
| Show a short label on hover or focus | [`/cmp/tooltip/`](../cmp/tooltip/README.md) |
| Chart values over time from a Store, with panes, rebase and range buttons | [`/cmp/chart/`](../cmp/chart/README.md) |
| Chart values by category from a Store, as columns, bars, a pie or a waterfall | [`/cmp/chart/`](../cmp/chart/README.md) |
| Draw a scatter, bubble or line chart of one value against another from a Store | [`/cmp/chart/`](../cmp/chart/README.md) |
| Show a small inline trend chart beside a figure or in a grid cell | [`/cmp/sparkline/`](../cmp/sparkline/README.md) |
| Use layout containers (Box, HBox, VBox, Frame) | [`/cmp/layout/`](../cmp/layout/README.md)                                                                           |
| Work with Stores, Records, Fields, or Filters | [`/data/`](../data/README.md)                                                                                       |
| Set up Cube aggregation with Views and Queries | [`/data/cube/`](../data/cube/README.md)                                                                             |
| Use FetchService, ConfigService, or PrefService | [`/svc/`](../svc/README.md)                                                                                         |
| Add tracing, metrics, or activity tracking | [Telemetry & Observability](./telemetry.md)                                                                                         |
| Format numbers, dates, or currencies | [`/format/`](../format/README.md)                                                                                   |
| Define a format as data (named formats, JSON Schema) | [`/format/` Named Formats](../format/README.md#named-formats) |
| Understand localization / locale support | [`/format/` Localization](../format/README.md#localization) |
| Understand app lifecycle (startup sequence) | [Lifecycle: App](./lifecycle-app.md)                                                                                |
| Understand model/service lifecycles and loading | [Lifecycle: Models & Services](./lifecycle-models-and-services.md)                                                  |
| Add authentication (OAuth, login) | [Authentication](./authentication.md)                                                                               |
| Persist UI state (columns, filters, panel sizes) | [Persistence](./persistence.md)                                                                                     |
| Check roles, gates, or app access | [Authorization](./authorization.md)                                                                                 |
| Configure client-side routing or URL-driven tabs | [Routing](./routing.md)                                                                                             |
| Handle exceptions and display error dialogs | [Error Handling](./error-handling.md)                                                                               |
| Add testId selectors for test automation | [Test Automation](./test-automation.md)                                                                             |
| Use Promises with error handling and tracking | [`/promise/`](../promise/README.md)                                                                                 |
| Work with MobX, `@bindable`, or `@observable` | [`/mobx/`](../mobx/README.md)                                                                                       |
| Use timers, decorators, LocalDate, or utility hooks | [`/utils/`](../utils/README.md)                                                                                     |
| Understand app shell, dialogs, toasts, or theming | [`/appcontainer/`](../appcontainer/README.md)                                                                       |
| Use icons in buttons, menus, and grids | [`/icon/`](../icon/README.md)                                                                                       |
| Customize the spinner icon or animation | [`/icon/`](../icon/README.md#spinner-component)                                                                     |
| Configure OAuth authentication (Auth0 or MSAL) | [`/security/`](../security/README.md) + [Authentication](./authentication.md)                                       |
| Debug model instances or detect memory leaks | [`/inspector/`](../inspector/README.md)                                                                             |
| Understand third-party library integration | [`/kit/`](../kit/README.md)                                                                                         |
| Set up builds, CI/CD, or deployment | [Build & Publish Hoist React](./build-and-publish.md), [Build & Deploy Apps](./build-and-deploy-app.md) |
| Configure local development environment | [Development Environment](./development-environment.md)                                                             |
| Write or run unit tests, in an app or hoist-react | [Unit Testing](./unit-testing.md) |
| Serve a Hoist library's docs through Hoist Docs | [Companion Library Docs](./companion-library-docs.md) |
| Customize colors, fonts, spacing, or theme | [`/styles/`](../styles/README.md) + [Theming](./theming.md) |
| Follow XH coding conventions | [Coding Conventions](./coding-conventions.md)                                                                       |
| Write or update documentation | [Documentation Conventions](./doc-conventions.md) |
| Check hoist-react / hoist-core / hoist-dev-utils version compatibility | [Version Compatibility](./version-compatibility.md)                                              |
| Upgrade to a new major hoist-react version | [Upgrade Notes](#upgrade-notes)                                                                                     |

## Package Documentation

### Core Framework

| Package | Description | Key Topics |
|---------|-------------|------------|
| [`/core/`](../core/README.md) | Foundation classes defining Hoist's component, model, and service architecture | HoistBase, HoistModel, HoistService, hoistCmp, XH, element factories, decorators, lifecycle |
| [`/data/`](../data/README.md) | Observable data layer with Store, Field, filtering, validation, tree data, and memory tuning | Store, StoreRecord, Field, Filter, tree data, loadData, loadDataAsync, updateData, digestSpec, projectionOnly, diagnostics |
| [`/data/cube/`](../data/cube/README.md) | Client-side OLAP-style aggregation with dimensions, measures, Views, and pivoting | Cube, CubeField, View, Query, aggregator, dimension, includeRoot, includeLeaves, pivot |
| [`/svc/`](../svc/README.md) | Built-in singleton services for data access and app-wide operations | FetchService, ConfigService, PrefService, IdentityService, TrackService, TraceService, WebSocketService |

### Components

| Package | Description | Key Topics |
|---------|-------------|------------|
| [`/cmp/`](../cmp/README.md) | Cross-platform component overview and catalog | Component categories, factory pattern, platform-specific vs shared |
| [`/cmp/grid/`](../cmp/grid/README.md) | Primary data grid built on AG Grid | GridModel, Column, ColumnGroup, sorting, grouping, filtering, selection, inline editing, export |
| [`/cmp/cubegrid/`](../cmp/cubegrid/README.md) | Cube View rendered as a tree grid with the app's columns, plus pivot paths as nested column groups and docked summaries | CubeGridModel, CubeGrid, CubeGridPivotModel, cube, pivot, PivotSpec, measures, cellFields, pivotConfig, PivotDimensionSpec, PivotMeasureSpec, measuresOutermost |
| [`/cmp/form/`](../cmp/form/README.md) | Form infrastructure for data entry with validation | FormModel, FieldModel, SubformsFieldModel, validation rules, data binding, rightItems, inputRenderer |
| [`/cmp/input/`](../cmp/input/README.md) | Base classes and interfaces for input components | HoistInputModel, change/commit lifecycle, value binding, focus management |
| [`/cmp/jsondiff/`](../cmp/jsondiff/README.md) | Structural comparison of two or more JSON values, as a tree grid or as side by side text | JsonDiffModel, JsonDiff, diffJson, sources, tree and text modes, arrayKeys, changes |
| [`/cmp/chip/`](../cmp/chip/README.md) | Compact label for a status, category or value | Chip, intent, color, minimal, outlined, active, onRemove, Chip or Badge, keyboard |
| [`/cmp/text/`](../cmp/text/README.md) | Text of a named type, and headings by level | Text, Heading, type, level, label, description, caption, code, muted, caps, truncate, lineClamp |
| [`/cmp/callout/`](../cmp/callout/README.md) | Short note set off within content, tinted by its intent | Callout, intent, icon, title, Callout or Banner or Card, untrusted text |
| [`/cmp/button/`](../cmp/button/README.md) | Buttons shared by desktop and mobile | Button, ButtonGroup, MenuButton, SplitButton, RefreshButton and other preconfigured buttons, size, loading, minimal, outlined, platform differences |
| [`/cmp/layout/`](../cmp/layout/README.md) | Flexbox-based layout containers | Box, VBox, HBox, Frame, Viewport, Separator, LayoutProps, pixel conversion |
| [`/cmp/dialog/`](../cmp/dialog/README.md) | Modal dialog over the app, for desktop and mobile | Dialog, DialogProps, onClose, panel content, bbar, scrollable, size, DialogPanel |
| [`/cmp/drawer/`](../cmp/drawer/README.md) | Modal container docked to one side of the window, for desktop and mobile | Drawer, DrawerProps, side, size, animate, inline, DialogProps |
| [`/cmp/popover/`](../cmp/popover/README.md) | Content that floats beside a target, opened by click or hover, built on Floating UI | Popover, PopoverProps, position, interactionKind, isOpen, onInteraction, xh-popover-dismiss |
| [`/cmp/tooltip/`](../cmp/tooltip/README.md) | Short label shown beside a target on hover or focus, a hover Popover with tooltip defaults | Tooltip, TooltipProps, content, interactionKind, intent, compact, position, targetTagName |
| [`/cmp/sortablelist/`](../cmp/sortablelist/README.md) | Container users reorder by drag or keyboard, with caller-rendered items | SortableList, onChange, bind, value, itemKey, handle, keyboard reorder, dnd-kit |
| [`/cmp/propertytable/`](../cmp/propertytable/README.md) | Display-only list of labeled values, such as the fields of a record in a detail panel | PropertyTable, PropertyTableEntry, entries, labelSide, columns, minColumnWidth, PropertyTable or read-only Form |
| [`/cmp/progressbar/`](../cmp/progressbar/README.md) | Bar that shows a value against a maximum, or indeterminate progress | ProgressBar, value, min, max, label, valueRenderer, intent, target, indeterminate |
| [`/cmp/tab/`](../cmp/tab/README.md) | Tabbed interface system | TabContainerModel, routing integration, render modes, refresh strategies |
| [`/cmp/viewmanager/`](../cmp/viewmanager/README.md) | Save/load named bundles of component state | ViewManagerModel, views, sharing, pinning, auto-save, unsaved changes, JsonBlob persistence |
| [`/cmp/daterange/`](../cmp/daterange/README.md) | Period selection as presets, relative lookbacks, months/years, or custom ranges, resolved to dates and filters | DateRangePickerModel, DateRangePicker, DateRangeSelection, presets, anchorDate, LocalDateRange, currentRangeFilter, priorRange |
| [`/cmp/pdfviewer/`](../cmp/pdfviewer/README.md) | PDF document viewer built on pdf.js, with a configurable toolbar and observable model API | PdfViewerModel, PdfViewer, PdfSource, toolbar tokens, find, zoom presets, pdfjs-dist |
| [`/cmp/chart/`](../cmp/chart/README.md) | Highcharts charts - raw ChartModel, and declarative time series, category and XY (scatter) models built from a config | Chart, ChartModel, BaseStoreChartModel, TimeSeriesChartModel, TimeSeriesChartConfig, CategoryChartModel, CategoryChartConfig, XYChartModel, XYChartConfig, scatter, bubble, panes, splitBy, stacking, waterfall, rebase, range presets, navigator, persistence, copyToClipboardAsync, localExportAsync |
| [`/cmp/sparkline/`](../cmp/sparkline/README.md) | Small inline trend chart in plain SVG, for a stat card or a grid cell | Sparkline, line, area, bar, colorBy, markers, baseline, shared scale, grid column renderer, scope, Sparkline or Chart, AG Grid sparkline |
| [`/desktop/`](../desktop/README.md) | Desktop-specific components and app container | Desktop components, dialogs, desktop navigation |
| [`/desktop/cmp/dash/`](../desktop/cmp/dash/README.md) | Configurable dashboard system with draggable, resizable widgets | DashContainerModel, DashCanvasModel, DashViewSpec, DashViewModel, widget persistence, ViewManager integration |
| [`/desktop/cmp/panel/`](../desktop/cmp/panel/README.md) | Desktop panel container with toolbars, banners, masks, and collapsible behavior | Panel, PanelModel, Toolbar, Banner, mask, collapse/resize, persistence, modal support |
| [`/mobile/`](../mobile/README.md) | Mobile-specific components for touch devices | AppContainer, NavigatorModel, Panel, AppBar, mobile inputs, touch navigation, tabs |

### Utilities

| Package | Description | Key Topics |
|---------|-------------|------------|
| [`/format/`](../format/README.md) | Number, date, and miscellaneous formatting for grids and display | fmtNumber, fmtPercent, fmtMillions, numberRenderer, dateRenderer, numberTextRenderer, dateTextRenderer, Formats, FormatRef, named formats, ledger, colorSpec, auto-precision, localization |
| [`/appcontainer/`](../appcontainer/README.md) | Application shell — lifecycle, dialogs, toasts, banners, theming, and environment | AppContainerModel, MessageSpec, ToastSpec, BannerSpec, ExceptionDialogModel, ThemeModel, RouterModel, AppOption |
| [`/utils/`](../utils/README.md) | Async, datetime, JS, and React utility functions used throughout hoist-react | Timer, LocalDate, forEachAsync, decorators (@debounced, @computeOnce, @sharePendingPromise), logging, hooks |
| [`/promise/`](../promise/README.md) | Promise prototype extensions for error handling, tracking, masking, and timeouts | catchDefault, catchWhen, track, linkTo, timeout, thenAction, wait, waitFor, tap |
| [`/mobx/`](../mobx/README.md) | MobX integration layer — re-exports, action enforcement, and @bindable decorator | @bindable, @bindableRef, accessor, observer, action, observable, computed, enforceActions |

### Concepts

Cross-cutting documentation that spans multiple packages:

| Concept | Description | Key Topics |
|---------|-------------|------------|
| [Lifecycle: App](./lifecycle-app.md) | How a Hoist app initializes — from entry point to RUNNING state | XH.renderApp, AppSpec, AppContainerModel, initialization sequence, AppState |
| [Lifecycle: Models & Services](./lifecycle-models-and-services.md) | Model, service, and load/refresh lifecycles after app startup | HoistModel (onLinked, afterLinked, doLoadAsync, destroy), HoistService (initAsync), LoadSupport, LoadSpec, RefreshContextModel |
| [Authentication](./authentication.md) | How Hoist apps authenticate users via OAuth or form-based login | HoistAuthModel, MsalClient, AuthZeroClient, Token, IdentityService, checkAccess, impersonation |
| [Persistence](./persistence.md) | Persisting user UI state to various backing stores | @persist, markPersist, PersistenceProvider, localStorage, Preference, ViewManager, GridModel/FormModel/PanelModel persistence |
| [Authorization](./authorization.md) | Role-based authorization and config-driven feature gates | HoistUser, hasRole, hasGate, checkAccess, HOIST_ADMIN, roles, gates, Admin Console role management |
| [Routing](./routing.md) | Client-side routing via RouterModel (Router5 wrapper) | RouterModel, getRoutes, XH.routerState, XH.navigate, route parameters, TabContainerModel route integration, NavigatorModel |
| [Error Handling](./error-handling.md) | Centralized exception handling, display, and logging | XH.handleException, ExceptionDialog, catchDefault, alertType, toast, requireReload, ErrorBoundary, doLoadAsync |
| [Telemetry & Observability](./telemetry.md) | Client-side tracing, metrics, activity tracking, and timed logging composed via the Runner chain | Runner, CallContext, TraceService, MetricsService, span, traceparent, sampling, telemetryPrefix, metrics, activity tracking |
| [Theming](./theming.md) | Color system behind the light and dark themes, with recipes to re-skin a theme. Type sizes and heights | neutral ramp, `--xh-neutral-hue`, `--xh-neutral-tint`, `--xh-bg`, `--xh-bg-alt`, intent colors, color families, `Colors`, `-text-color`, contrast, dark theme, `--xh-font-size`, `--xh-line-height`, grid row heights |
| [Test Automation](./test-automation.md) | Test automation support via testId selectors | testId, TestSupportProps, data-testid, getTestId, FormField auto-testId, XH.getModelByTestId |
| [Coding Conventions](./coding-conventions.md) | Coding conventions for imports, naming, class structure, component patterns, null handling, async, error handling, logging, and CSS | conventions, code style, imports, naming, TypeScript, class structure, hoistCmp, exports, async, error handling, logging, CSS, BEM |
| [Documentation Conventions](./doc-conventions.md) | How to write and maintain hoist-react docs: principles, README sections, code samples, index and registry | documentation, README, code samples, doc comments, index, registry |
| [Version Compatibility](./version-compatibility.md) | Reference mapping hoist-react releases to required/recommended hoist-core and hoist-dev-utils versions | version matrix, hoist-core pairing, hoist-dev-utils pairing, node version, upgrade requirements, compatibility |

### Supporting Packages

| Package | Description | Key Topics |
|---------|-------------|------------|
| [`/icon/`](../icon/README.md) | Factory-based icon system wrapping FontAwesome Pro | Icon singleton, IconProps, intent coloring, size variants, asHtml, fileIcon, Spinner, SpinnerProps |
| [`/security/`](../security/README.md) | OAuth 2.0 client abstraction for Auth0 and Microsoft Entra ID (MSAL) | BaseOAuthClient, AuthZeroClient, MsalClient, Token, AccessTokenSpec, auto-refresh, re-login |
| [`/kit/`](../kit/README.md) | Centralized wrappers for third-party libraries used by Hoist | installAgGrid, installHighcharts, GoldenLayout, react-select, version constraints |
| [`/inspector/`](../inspector/README.md) | Built-in developer tool for real-time inspection of Hoist instances and memory | InspectorPanel, InspectorModel, StatsModel, InstancesModel, DiagnosticsModel, property watchlist, model leak detection |
| [`/styles/`](../styles/README.md) | CSS custom properties, theming, BEM naming, SCSS conventions, and utility classes | `--xh-*` CSS vars, vars.scss, XH.scss, dark theme, ThemeModel, BEM, `xh-` prefix, intent colors, utility classes |

### Other Packages

Additional packages without dedicated READMEs:

- `/admin/`
- `/dynamics/` - platform-specific classes that cross-platform code binds at startup
- `/exception/` - `HoistException`, covered in [Error Handling](./error-handling.md)
- `/test-support/` - the `@xh/hoist/test-support` kit, covered in [Unit Testing](./unit-testing.md)

## DevOps and Environment

| Document | Description |
|----------|-------------|
| [Build & Publish](./build-and-publish.md) | GitHub Actions workflows for linting, unit tests, CodeQL analysis, and npm publishing of hoist-react |
| [App Build & Deploy](./build-and-deploy-app.md) | Building and deploying full-stack Hoist applications (Gradle, Rsbuild, Docker) |
| [Development Environment](./development-environment.md) | Local development environment setup for Hoist and app developers |
| [Unit Testing](./unit-testing.md) | Unit tests for apps and hoist-react: the `@xh/hoist/test-support` kit, the fake hoist-core server, writing tests, and CI reports |
| [Compilation Notes](./compilation-notes.md) | Notes on TypeScript/SWC compilation, build tooling internals, and running an app against a local hoist-react checkout |

## Developer Tools

| Tool | Description |
|------|-------------|
| [Companion Library Docs](./companion-library-docs.md) | How a library that builds on Hoist ships a Hoist Docs index in its npm package, so agents get its docs and API next to Hoist's |

## Upgrade Notes

Step-by-step guides for upgrading applications across major hoist-react versions, with
breaking changes, before/after code examples, and verification checklists.

> **Always check the latest version of these notes on the
> [`develop` branch on GitHub](https://github.com/xh/hoist-react/tree/develop/docs/upgrade-notes).**
> Upgrade notes are refined after release as developers report issues and new patterns emerge. The
> copy bundled in your installed hoist-react package may be outdated — the GitHub version is the
> most authoritative source.

| Version | Released | Difficulty | Key Changes |
|---------|----------|------------|-------------|
| [v93](./upgrade-notes/v93-upgrade-notes.md) | TBD | 🟢 LOW | AG Grid 37 required, with `ScrollGestureModule` for apps that list their modules. Tint variables renamed to `-tint` and `-tint-strong`, with a codemod. Colored `Chip`, `Badge` and `IntentInput` classes renamed. `ContextMenuOffset`, `DateRangeAnchorDay` and `Menu.defaults` removed or renamed. `fmtQuantity` adds `unscaledPrecision`. New heading scale and tooltip behavior to check |
| [v92](./upgrade-notes/v92-upgrade-notes.md) | 2026-12-08 | 🟠 MEDIUM | Blueprint removed - Hoist's own popovers, tooltips, dialogs, menus, toasts and controls. Shared buttons and inputs moved to `cmp/button` and `cmp/input`. `bp6-*` class names removed. Inputs rebuilt on one shared box, width model and size system, with renamed `--xh-input-*` variables. Three codemods cover the import moves, the class names and the variables. `kit/react-beautiful-dnd` and `@hello-pangea/dnd` removed in favor of `SortableList` and `kit/dnd-kit` |
| [v91](./upgrade-notes/v91-upgrade-notes.md) | 2026-11-20 | 🟠 MEDIUM | hoist-core >= 45.0.0, CSS custom property overhaul (override hooks removed, units in values, renamed vars), element factory `children` key - both with codemods, AG Grid 36.3 required, inline masks without a Blueprint overlay, `params`-only fetches sent as GET, MCP server and `hoist-docs` / `hoist-ts` CLIs moved to Hoist Docs |
| [v90](./upgrade-notes/v90-upgrade-notes.md) | 2026-11-02 | 🟢 LOW | numbro removed (`formatConfig`), desktop `DateInput` on react-day-picker 10, Onsen UI removed from mobile, `Column.textRenderer` on built-in column specs, panel splitter redesign, renderer import paths, removed libraries |
| [v89](./upgrade-notes/v89-upgrade-notes.md) | 2026-10-13 | 🟢 LOW | TypeScript 7 (strongly recommended), `GridFilterModelConfig.fieldSpecs` no longer an allow-list |
| [v88](./upgrade-notes/v88-upgrade-notes.md) | 2026-09-28 | 🔴 HIGH | TC39 decorators (`accessor`, no `makeObservable`) + dev-utils 16 / Rsbuild, MobX 7 named exports, AG Grid 36 + Theming API, React 19.3, v86 scheduled removals |
| [v87](./upgrade-notes/v87-upgrade-notes.md) | 2026-08-25 | 🟠 MEDIUM | React 19 + Floating UI popovers, data-layer perf overhaul (`leafMap`, `getCubeLeaves`, `StoreRecord.data` access), new column chooser + `RowDragModule`, hoist-core >= 40.5.0 |
| [v86](./upgrade-notes/v86-upgrade-notes.md) | 2026-06-12 | 🟠 MEDIUM | AG Grid 34→35, CodeInput → CodeMirror v6 (`mode`→`language`), FileChooser redesign, mobile DateInput native picker, `Runner` API + `withSpan` deprecation |
| [v85](./upgrade-notes/v85-upgrade-notes.md) | 2026-04-23 | 🟢 LOW | `InitContext` on `HoistService.initAsync()` / `HoistAppModel.initAsync()`, nested app-load spans, Swiper 11→12 |
| [v84](./upgrade-notes/v84-upgrade-notes.md) | 2026-04-15 | 🟢 LOW | FontAwesome v7, icon-based Spinner, `getClassName` removal, hoistCmp `defaults` |
| [v83](./upgrade-notes/v83-upgrade-notes.md) | 2026-03-24 | 🟢 LOW | TraceService, static defaults pattern, `downloadjs` removal, `SegmentedControl` |
| [v82](./upgrade-notes/v82-upgrade-notes.md) | 2026-02-25 | 🟢 LOW | `FetchService` static correlation IDs, `xh-popup--framed` removal, DashContainer CSS wrapper |
| [v81](./upgrade-notes/v81-upgrade-notes.md) | 2026-02-12 | 🟢 LOW | Panel CSS rename, `completeAuthAsync` return type, Blueprint `Card` → `BpCard` |
| [v80](./upgrade-notes/v80-upgrade-notes.md) | 2026-01-27 | 🟢 LOW | FormField BEM CSS classes, `appLoadModel` → `appLoadObserver`, jQuery resolution |
| [v79](./upgrade-notes/v79-upgrade-notes.md) | 2026-01-05 | 🟠 MEDIUM | Blueprint 5→6, `moduleResolution: "bundler"`, `loadModel` → `loadObserver` |
| [v78](./upgrade-notes/v78-upgrade-notes.md) | 2025-11-21 | 🎉 TRIVIAL | `GridModel.setColumnState` behavior change |
| [v77](./upgrade-notes/v77-upgrade-notes.md) | 2025-10-29 | 🟠 MEDIUM | Highcharts v11→v12, `disableXssProtection` → `enableXssProtection`, AG Grid context menu markup |
| [v76](./upgrade-notes/v76-upgrade-notes.md) | 2025-09-26 | 🟠 MEDIUM | AG Grid v31→v34, new package names and module registration, `groupRowRenderer` value change |
| [v75](./upgrade-notes/v75-upgrade-notes.md) | 2025-08-11 | 🟢 LOW | Removed deprecated APIs, Cube View row data `_meta`/`buckets` removal |
| [v74](./upgrade-notes/v74-upgrade-notes.md) | 2025-06-11 | 🟢 LOW | `ViewManagerModel.settleTime` removal, `ChartModel.showContextMenu` → `contextMenu` |
| [v73](./upgrade-notes/v73-upgrade-notes.md) | 2025-05-16 | 🟢 LOW | `hoist-core >= 31`, `makeObservable` enforcement, admin `initAsync` super call, ESLint 9 |

## Additional Resources

- [`/CLAUDE.md`](../CLAUDE.md) — AI coding assistant guidance: architecture patterns and key
  dependencies
- [`/CHANGELOG.md`](../CHANGELOG.md) — Version history and release notes (v86+)
- [`archive/CHANGELOG-archive.md`](./archive/CHANGELOG-archive.md) — Archived changelog for
  older versions (v85 and earlier)
- [`changelog-format.md`](./changelog-format.md) — Conventions for writing and reviewing
  hoist-react library CHANGELOG entries
- [Toolbox](https://github.com/xh/toolbox) — XH's example application showcasing hoist-react
  patterns and components
