# Persistence

Hoist's persistence system saves user-specific UI state — grid column layouts, form values, active
tabs, panel sizes — to various backing stores and restores it automatically on return. Key backing
stores include server-side **preferences** (roam across devices), browser **localStorage** (survive
restarts), and **ViewManager** (named, saveable, shareable views). This gives users a seamless
experience: their customizations survive page refreshes, browser restarts, and even device changes.

A key design principle is that models and components consume persistence through a uniform API
regardless of the backing store. Code that declares `persistWith` works the same whether state is
saved to localStorage, a server-side preference, or a full ViewManager. This means you can start
simple — or with no persistence at all — and upgrade the backing store later without changing the
models that produce and consume the persisted state.

## How It Works

The core flow has four steps:

1. **Read** — On model construction, `PersistenceProvider` reads saved state from the backing store
2. **Apply** — Saved state is applied immediately to the model, replacing defaults
3. **Watch** — A MobX reaction observes the model for future state changes
4. **Write** — Changes are debounced and written back to the backing store

This happens early in construction — before reactions fire and before the component renders.
Critically, there is no "thrashing": persisted state replaces defaults in one step, not as a
separate update that would trigger unnecessary reaction cycles.

```
Model defaults set → PersistenceProvider reads store → Saved state applied → Reaction installed
                                                      (no render yet)       (watches for changes)
```

If the backing store has no saved state (first-time user) or the read fails, the in-code default
value is used. The system fails gently — persistence errors are logged but never block the app.

### Write Behavior

When persisted state changes:

- If the new state **equals the default**, the stored value is **cleared** (removed from the
  backing store) rather than written. This keeps the store clean and ensures users who haven't
  customized anything have no stored state.
- If a `settleTime` is configured and the last read was recent (within `settleTime` ms), the
  write is **suppressed**. This handles cases where components re-interpret saved state during
  or shortly after render — e.g. a dashboard converting relative sizes to pixels — producing
  observable changes that are not actually user-driven and should not be written back.
- Writes are **debounced** (default 250ms) to avoid excessive storage operations during rapid
  changes like column resizing.
- Destroying a provider writes any pending change at once. Pushing stored state back to the
  target drops a pending write, as when a `ViewManagerModel` loads another view.

## Backing Stores

Hoist provides six `PersistenceProvider` implementations:

| Provider | Shortcut Key | Scope | Survives |
|----------|-------------|-------|----------|
| `LocalStorageProvider` | `localStorageKey` | Browser + domain | Sessions, restarts |
| `SessionStorageProvider` | `sessionStorageKey` | Browser tab | Tab lifetime only |
| `PrefProvider` | `prefKey` | Server, per-user | Everything (synced to server) |
| `ViewManagerProvider` | `viewManagerModel` | Named saved views | Everything (shareable) |
| `DashViewProvider` | `dashViewModel` | Dashboard widget | With parent dashboard |
| `CustomProvider` | `getData` / `setData` | App-defined | App-defined |

### localStorage

Stores state in the browser's `localStorage` via `LocalStorageService`. Values are scoped to the
browser and domain — they persist across sessions and browser restarts but are not available on
other devices. Keys are namespaced by app code and username. If browser storage is unavailable,
values stay in memory and are lost when the page closes.

Best for: column widths, panel sizes, UI preferences that don't need to roam between devices.

### sessionStorage

Stores state in the browser's `sessionStorage` via `SessionStorageService`. Values are scoped to
the current tab and cleared when the tab closes.

Best for: temporary state that should reset on each visit, like expanded/collapsed sections.

### Preference (Server-Side)

Stores state in a Hoist Preference (JSON type) via `PrefService`. Values are saved to the server
and associated with the current user — they survive everything and are available from any device.

The preference must already exist on the server, with a JSON value that is an object, such as
`{}`. Otherwise Hoist logs an error and nothing persists.

Best for: important user preferences that should roam, like default groupings or filter settings.

### ViewManager

Stores state within named saved views managed by `ViewManagerModel`. Multiple components can
register with the same `ViewManagerModel`, and their combined state is saved as a single named
view that users can create, switch between, share, and pin.

Best for: complex multi-component configurations (grid + filters + grouping) that users want to
save and switch between. See the [ViewManager README](../cmp/viewmanager/README.md) for full
details.

### DashView

Stores state within a `DashViewModel`, which represents a single widget in a dashboard. The
`DashModel` (parent) collects and persists all widget states together. This provider is used
by components rendered inside dashboard widgets.

Best for: widget-specific state within a dashboard layout. Models used within dashboard widgets
should look up their `DashViewModel` and use it as their persistence target. This is especially
important for widgets that allow multiple copies (the default — `DashViewSpec.unique: false`).
Multiple copies of a widget are only useful if each instance can be configured differently, and
persisting each instance's settings to its own `DashViewModel` is what makes that possible.

See [`/desktop/cmp/dash/`](../desktop/cmp/dash/README.md) for the full dashboard architecture,
including the widget state persistence pattern with `onLinked()` and `markPersist()`.

### Custom

Provides app-defined `getData` / `setData` functions for full control over storage. `getData`
returns the whole store object. It returns `{}` when the store is empty, never `null`. `setData`
receives that whole object back, with each target's state keyed by its `path`.

## Configuration

### PersistOptions

All persistence configuration flows through `PersistOptions`:

| Property | Type | Description |
|----------|------|-------------|
| `path` | `string` | Dot-delimited key within the backing store object |
| `pathPrefix` | `string` | Inheritable prefix prepended to `path`. Concatenates through merges. |
| `prefKey` | `string` | Hoist Preference key (implies `PrefProvider`) |
| `localStorageKey` | `string` | localStorage key (implies `LocalStorageProvider`) |
| `sessionStorageKey` | `string` | sessionStorage key (implies `SessionStorageProvider`) |
| `viewManagerModel` | `ViewManagerModel` | ViewManager instance (implies `ViewManagerProvider`) |
| `dashViewModel` | `DashViewModel` | DashView instance (implies `DashViewProvider`) |
| `getData` / `setData` | functions | Custom read/write (implies `CustomProvider`) |
| `debounce` | `number` or `DebounceSpec` | Write debounce interval in ms. Default `250`. |
| `settleTime` | `number` | Suppress writes for this many ms after a read. |
| `type` | `string` or `Class` | Explicit provider type (usually inferred from shortcut keys). |

The provider type is usually inferred from which shortcut key is present. You don't need to
specify `type` explicitly.

## Using Persistence

There are three approaches to making state persistent, from simplest to most flexible.

### Approach 1: `@persist` / `@persist.with` Decorators

The simplest way to persist an individual property. Apply the decorator to any `@observable` or
`@bindable` property on a `HoistBase` subclass:

```typescript
class MyModel extends HoistModel {
    override persistWith = {localStorageKey: 'myPanel'};

    @bindable @persist accessor showAdvanced = false;
    @observable @persist accessor selectedView = 'summary';
    @bindable @persist.with({prefKey: 'myPanelTheme'}) accessor theme = 'light';
}
```

The `@persist` decorator (without arguments) uses the model's `persistWith` as its provider
config and the property name as its path. `@persist.with(options)` allows overriding with
property-specific options — including a completely different provider.

**Decorator ordering matters:** `@persist` must come after the MobX decorator in source order
(which means it is applied first at runtime, though its `init` hook runs second; see Decorator
Ordering under Common Pitfalls):

```typescript
// ✅ Correct: MobX decorator first, then @persist
@bindable @persist accessor showAdvanced = false;

// ❌ Wrong: @persist must come after the MobX decorator
@persist @bindable accessor showAdvanced = false;
```

### Approach 2: `markPersist()`

The imperative equivalent of `@persist`. Use it when persistence cannot be set up at property
declaration time — most commonly in dashboard widgets, where the backing store is a
`DashViewModel` that must be looked up from the component hierarchy via `onLinked()`:

```typescript
class WidgetModel extends HoistModel {
    @bindable accessor selectedRegion = 'all';
    @bindable accessor groupBy = 'sector';

    override onLinked() {
        // DashViewModel is only available after linking into the component tree
        const dashViewModel = this.lookupModel(DashViewModel);
        this.persistWith = {dashViewModel};
        this.markPersist('selectedRegion');
        this.markPersist('groupBy');
    }
}
```

### Approach 3: Model Constructor Config (`persistWith`)

Many built-in Hoist models accept `persistWith` as a constructor config and handle their own
persistence setup internally. This is the most common approach for complex models like `GridModel`:

```typescript
const gridModel = new GridModel({
    persistWith: {localStorageKey: 'orderGrid'},
    columns: [...]
});
```

See [Built-in Model Support](#built-in-model-support) below for which models support this.

## Built-in Model Support

Several Hoist models have built-in persistence support, accepting `persistWith` in their
constructor config and managing their own `PersistenceProvider` instances internally.

### GridModel

The most sophisticated built-in persistence, with five independently configurable aspects:

| Aspect | Path | What's Persisted |
|--------|------|------------------|
| `persistColumns` | `grid.columns` | Column visibility, order, width, pinned state |
| `persistColumnGroups` | `grid.columnGroups` | Column group expand/collapse state |
| `persistSort` | `grid.sortBy` | Sort columns and directions |
| `persistGrouping` | `grid.groupBy` | Row grouping columns |
| `persistExpandToLevel` | `grid.expandLevel` | Expand level for grouped/tree data |

Each aspect is specified within the grid's `persistWith` config - a `GridModelPersistOptions` - and
can be `true` (use the root options), `false` (skip), or a `PersistOptions` object to override the
provider for that aspect:

```typescript
new GridModel({
    persistWith: {
        viewManagerModel: myViewManager,
        persistColumns: true,       // Use viewManagerModel (the default)
        persistSort: false,         // Do not persist - default sort should always be restored
        persistGrouping: true,      // Use viewManagerModel
        persistExpandToLevel: {localStorageKey: 'orderGridExpandLevel'}  // Override: localStorage
    },
    columns: [...]
});
```

#### Newly Added Columns

Columns added to the code after a user's state was saved are always added to that state, in the
position at which they are defined. Whether they are initially *visible* depends on the backing
store, via the `hideNewColumns` option:

- **`viewManager` and `dashView`** - defaults to `true`, so new columns are hidden. Persisted state
  here is a named view the user curated deliberately, often to capture a specific report, and a
  release should not add columns to it.
- **All other providers** - defaults to `false`, so new columns follow their in-code `hidden`
  config. Persisted state here is an implicit record of the user's last-used layout, and surfacing
  new columns helps users discover data added by a release.

Set `hideNewColumns` explicitly to override:

```typescript
persistWith: {
    viewManagerModel: myViewManager,
    hideNewColumns: false       // Opt in to legacy behavior - new columns appear in saved views
}
```

Two exceptions apply in all cases, as the app has indicated these columns must be displayed and/or
could not be restored by a user: columns configured with `hideable: false` (which includes tree
columns by default) or `excludeFromChooser: true` are never force-hidden.

Note also that the ViewManager "default" view - the in-code state active when no saved view is
selected - always follows the columns as defined in code, as it is not a curated artifact. Apps
that disable that view in favor of a globally-shared default get the curated behavior throughout,
with new columns surfacing only when an admin adds and saves them. Set `hideNewColumns: true`
explicitly to force-hide new columns in the default view as well.

Hidden or not, new columns remain available to users via the column chooser. Newly hidden columns
also do not mark a saved view as dirty, so users are not prompted to save a change they cannot see.

### FormModel

Persists field values with optional include/exclude lists:

```typescript
new FormModel({
    persistWith: {
        localStorageKey: 'searchForm',
        includeFields: ['status', 'dateRange'],  // Only persist these fields
        // Or: excludeFields: ['password']        // Persist all except these
    },
    fields: [...]
});
```

FormModel handles `Date` and `LocalDate` serialization automatically — these types are tagged
with `_xhType` markers in the stored JSON and deserialized back to their proper types on read.

### TabContainerModel

Persists the active tab ID and favorite tabs (for dynamic tab switchers):

```typescript
new TabContainerModel({
    persistWith: {
        localStorageKey: 'mainTabs',
        persistActiveTabId: true,      // Persist last-active tab
        persistFavoriteTabIds: true     // Persist favorited tabs
    },
    switcher: {mode: 'dynamic'},       // Required for favorite tabs. Desktop only.
    tabs: [...]
});
```

Favorite tabs need a dynamic switcher. Without one, `persistFavoriteTabIds` has no effect. With
one, favorite tabs persist by default.

**Note:** `persistActiveTabId` must be `false` (or omitted) when using route-based tabs (`route`
config), as the route already determines the active tab.

### PanelModel

Persists collapsed state and panel size. Panels are frequently a good candidate for localStorage
persistence, since panel sizing and layout tend to be driven by screen size and device
considerations rather than needing to roam across devices:

```typescript
new PanelModel({
    persistWith: {localStorageKey: 'detailPanel'},
    side: 'bottom',
    defaultSize: 400,
    collapsible: true
});
```

### GroupingChooserModel

Persists the selected grouping dimensions and favorite groupings. Favorites persist by default
whenever `persistWith` is set, in the same store as the value. The component then enables UI for
saving, loading, and managing favorite groupings. No additional setup is required. Pass
`persistFavorites: false` to opt out.

The `persistFavorites` option can use a different backing store than the value itself. This is a
useful pattern when you have multiple choosers across different views that share the same
dimensions. The selected value persists per-instance (e.g. within a ViewManager view), but
favorites can be stored in a server-side preference and shared across all choosers:

```typescript
new GroupingChooserModel({
    persistWith: {
        viewManagerModel: myViewManager,                        // Value: per-view
        persistFavorites: {prefKey: 'favePortfolioGroupings'}   // Favorites: shared across views
    },
    dimensions: ['region', 'sector', 'symbol'],
    initialValue: ['region', 'sector']
});
```

### FilterChooserModel

Persists the active filter selections and favorite filters. Favorites persist by default, in the
same store as the value, and `persistFavorites: false` opts out. The same split-store
pattern can be used here — filter value persists per-instance, favorites shared across views:

```typescript
new FilterChooserModel({
    persistWith: {
        viewManagerModel: myViewManager,                      // Value: per-view
        persistFavorites: {prefKey: 'favePortfolioFilters'}   // Favorites: shared across views
    },
    fieldSpecs: [...]
});
```

## Configuration Inheritance

The `persistWith` property on `HoistBase` sets default options for the model's own `@persist` and
`markPersist()` properties. `HoistBase` does not pass these options to child models. A parent shares
its defaults by passing `this.persistWith`, or a `persistOptions()` extension of it, in each child's
config.

### How `persistOptions()` Works

When a child specifies persistence options, the exported `persistOptions()` function combines
the parent defaults with the child overrides using this rule:

- **Type-related keys** (`prefKey`, `localStorageKey`, `viewManagerModel`, etc.) — child values
  **replace** the parent entirely. You can't inherit a `localStorageKey` and add a `prefKey`.
- **`pathPrefix`** — child values **concatenate** with parent values, joined by `.`. This
  enables hierarchical namespacing through a chain of merges (see below).
- **Other keys** (`path`, `debounce`, `settleTime`) — child values **merge** with parent values.

`persistOptions()` accepts one or more `PersistOptions` arguments and merges them with
later-wins semantics (`persistOptions(defaults, override1, override2)` — rightmost wins). Null
or undefined arguments are skipped, which is useful when an override is conditional.

This means a model can set `persistWith` once and pass it to all its child models. They share the
same backing store, each using a different `path` to namespace their state:

```typescript
class ReportModel extends HoistModel {
    override persistWith = {viewManagerModel: myViewManager};

    @managed gridModel: GridModel;
    @managed filterModel: FilterChooserModel;
    @managed detailFilterModel: FilterChooserModel;
    @managed groupingModel: GroupingChooserModel;

    constructor() {
        super();
        // All children share the ViewManager provider but use their own paths
        this.gridModel = new GridModel({
            persistWith: this.persistWith,  // grid.columns, grid.sortBy, etc.
            columns: [...]
        });
        this.filterModel = new FilterChooserModel({
            persistWith: persistOptions(
                this.persistWith,
                {persistFavorites: {prefKey: 'reportFilters'}}
            ),
            ...
        });
        // A second FilterChooserModel needs a custom path to avoid colliding
        // with the first — otherwise both would read/write 'filterChooser.value'.
        this.detailFilterModel = new FilterChooserModel({
            persistWith: persistOptions(this.persistWith, {
                path: 'detailFilterChooser',
                persistFavorites: false
            }),
            ...
        });
        this.groupingModel = new GroupingChooserModel({
            persistWith: persistOptions(
                this.persistWith,
                {persistFavorites: {prefKey: 'reportGroupings'}}
            ),
            ...
        });
    }
}
```

In this pattern, all components register with the same `ViewManagerModel`. When the user saves a
view, the grid columns/sort, filter selections, and grouping dimensions are all captured together.
Favorites are stored separately in preferences (server-side), since they should persist across
views. Note the custom `path` on `detailFilterModel` — without it, both filter models would
default to the same `filterChooser.value` path and overwrite each other.

### Hierarchical Namespacing with `pathPrefix`

`pathPrefix` is an inheritable prefix prepended to the resolved `path`. Use it on a parent
model's `persistWith` to namespace all descendants — child models, `@persist` / `markPersist`
properties, and built-in models like `GridModel` — under a shared key in a single backing store.

```typescript
class ReportsModel extends HoistModel {
    override persistWith = {prefKey: 'reportsModel', pathPrefix: 'reports'};

    // Resolves to 'reports.showAdvanced'
    @bindable @persist accessor showAdvanced = false;

    // Resolves to 'reports.grid.columns', 'reports.grid.sortBy', etc.
    @managed gridModel = new GridModel({persistWith: this.persistWith, columns: [...]});

    // Sibling grid: pathPrefix carries through, `path` distinguishes the leaf
    // -> 'reports.gridB.columns', etc.
    @managed gridB = new GridModel({
        persistWith: persistOptions(this.persistWith, {path: 'gridB'}),
        columns: [...]
    });
}
```

`path` retains its existing "exact leaf" semantics — when set, it replaces any natural default
the consumer would otherwise use (the property name for `@persist` / `markPersist`, the internal
default for built-in models). Combine the two when you need both a parent-supplied namespace
and a per-instance leaf to disambiguate sibling components.

### Handing `persistWith` to a Child Model

When a parent passes its `persistWith` down to a child custom `HoistModel`, prefer
`pathPrefix` — the child should own a sub-namespace, not occupy a single leaf slot. A model
typically has (or grows) more than one persisted target, and a leaf-level `path` on its
`persistWith` would force all of them to collide at the same key. Reserve `path` for
single-target consumers: a specific `@persist` / `markPersist` call, or a built-in like
`GridModel` where you need to disambiguate siblings.

```typescript
class ReportsModel extends HoistModel {
    override persistWith = {prefKey: 'reportsModel', pathPrefix: 'reports'};

    // Child owns a sub-namespace: 'reports.detail.foo', 'reports.detail.bar', ...
    @managed detailModel = new DetailModel({
        persistWith: persistOptions(this.persistWith, {pathPrefix: 'detail'})
    });
}
```

**Plain spread does not concatenate `pathPrefix`.** The concatenation rule applies only when
options flow through `persistOptions()` — which the framework itself calls internally for
`@persist`, `markPersist`, and built-in model aspect setup. For `path`, plain spread is fine
(it has always had replace-semantics). For `pathPrefix`, route through `persistOptions()` (or
build the new prefix manually from the parent's existing one) so the parent's prefix is
preserved.

## Timing and Construction Order

### `@persist` Decorator Timing

The `@persist` decorator operates during property initialization (before the constructor body
runs). Decorator functions run innermost first at class definition, so `@persist` runs before the
MobX decorator and only registers an `init` hook. The `init` hooks then run outermost first when
an instance is built: MobX's hook makes the property observable and registers the in-code
default, and the `@persist` hook then creates a `PersistenceProvider`, which:

1. Reads the in-code default value from the now-observable property
2. Reads from the backing store
3. If a stored value exists, replaces the default via the property's MobX setter
4. Installs a MobX reaction right away to watch for future changes

The hook returns the in-code default unchanged. MobX holds the live value, so this does not undo
step 3.

This design ensures the persisted value is in place before any reactions see it — no thrashing.

### Constructor Sequence

For models using `persistWith` in their constructor config (like `GridModel`):

```
1. Set default values (column definitions, initial sort, etc.)
2. Configure persistence (PersistenceProvider reads store, applies saved state)
3. State is now ready — reactions and rendering see the persisted values
```

### ViewManager Initialization

`ViewManagerModel` requires async initialization before it can be used as a persistence provider.
Models that use ViewManager persistence should create the `ViewManagerModel` in `AppModel.initAsync()`
and pass it to child models after it's ready. See
[Creating a ViewManagerModel](../cmp/viewmanager/README.md#creating-a-viewmanagermodel) in the
ViewManager README for the standard setup pattern.

## Common Patterns

### Model with `@persist` Decorators

```typescript
class FilterPanelModel extends HoistModel {
    override persistWith = {localStorageKey: 'filterPanel'};

    @bindable @persist accessor showAdvanced = false;
    @bindable @persist accessor includeArchived = false;
    @observableRef @persist accessor selectedStatuses = ['active', 'pending'];
}
```

### Grid with ViewManager Persistence

```typescript
class OrdersModel extends HoistModel {
    override persistWith = {viewManagerModel: AppModel.instance.ordersViewManager};

    @managed gridModel = new GridModel({
        persistWith: this.persistWith,
        columns: [...]
    });

    @managed filterModel = new FilterChooserModel({
        persistWith: this.persistWith,
        ...
    });
}
```

### Panel Collapse/Resize with localStorage

```typescript
class DetailModel extends HoistModel {
    @managed panelModel = new PanelModel({
        persistWith: {localStorageKey: 'detailPanel'},
        side: 'bottom',
        defaultSize: 350,
        collapsible: true,
        resizable: true
    });
}
```

## Common Pitfalls

### Decorator Ordering

`@persist` (or `@persist.with`) must come after the MobX decorator. Decorators apply innermost
first, so `@persist` is applied first and only returns an `init` hook. The `init` hooks then run in
the opposite order, outermost first: MobX's `init` makes the property observable, and the
`@persist` `init` then reads the default from it and applies any stored value. Reversed, the
`@persist` `init` runs before MobX's and reads a property that is not yet observable:

```typescript
// ✅ Correct: @bindable outer, @persist inner - MobX init runs first,
// then @persist reads the observable
@bindable @persist accessor showAdvanced = false;

// ❌ Wrong: @persist outer - its init runs before MobX's; the read throws,
// the error is logged, and the field never persists
@persist @bindable accessor showAdvanced = false;
```

### Missing `persistWith` on the Model

`@persist` and `markPersist()` merge their options with `this.persistWith`. If `persistWith` is
not set on the model and no explicit provider options are given to the decorator, the persistence
provider cannot be created:

```typescript
// ❌ No persistWith on model — @persist has no backing store
class MyModel extends HoistModel {
    @bindable @persist accessor showAdvanced = false;
}

// ✅ Set persistWith to establish the backing store
class MyModel extends HoistModel {
    override persistWith = {localStorageKey: 'myModel'};
    @bindable @persist accessor showAdvanced = false;
}
```

### Conflicting Route and Persisted Active Tab

`TabContainerModel` cannot use both `route` and `persistActiveTabId` — the route determines the
active tab, so persisting it would conflict. The model logs a warning if both are configured.

## Key Source Files

| File | Contents |
|------|----------|
| `core/persist/PersistenceProvider.ts` | Base provider — `create()`, `bindToTarget()`, read/write/clear |
| `core/persist/Persistable.ts` | `Persistable` interface, `PersistableState` wrapper |
| `core/persist/PersistOptions.ts` | `PersistOptions` interface, `PersistenceProviderType`, `persistOptions()` merge function |
| `core/HoistBase.ts` | `persistWith` property, `markPersist()` method |
| `core/HoistBaseDecorators.ts` | `@persist`, `@persist.with` decorators, timing logic |
| `core/persist/provider/LocalStorageProvider.ts` | Browser localStorage provider |
| `core/persist/provider/SessionStorageProvider.ts` | Browser sessionStorage provider |
| `core/persist/provider/PrefProvider.ts` | Server-side Preference provider |
| `core/persist/provider/ViewManagerProvider.ts` | ViewManager saved views provider |
| `core/persist/provider/DashViewProvider.ts` | Dashboard widget state provider |
| `core/persist/provider/CustomProvider.ts` | App-defined getData/setData provider |
| `cmp/grid/impl/InitPersist.ts` | GridModel persistence setup (columns, column groups, sort, grouping, expandLevel) |
| `cmp/form/FormModel.ts` | FormModel persistence (field values, Date/LocalDate serialization) |
| `cmp/tab/TabContainerModel.ts` | TabContainerModel persistence (activeTabId, favoriteTabIds) |
| `desktop/cmp/panel/PanelModel.ts` | PanelModel persistence (collapsed, size) |
