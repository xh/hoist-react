# Lifecycles: Models, Services, and Load/Refresh

This is Part 2 of the Lifecycle documentation, covering the lifecycles of **models and services**.
For how a Hoist app goes from its entry point to the `RUNNING` state, see
[Part 1: Application Lifecycle](./lifecycle-app.md).

Hoist manages three core lifecycles:

- **HoistModel** - created, linked to a component, loaded, refreshed, destroyed on unmount
- **HoistService** - created and initialized during startup, loaded/refreshed, lives for the app
  lifetime
- **LoadSupport** - the shared loading/refresh infrastructure used by both

## HoistModel Lifecycle

A linked HoistModel goes through a fixed sequence of phases. The sequence tells you where to put
initialization code, reactions, and cleanup logic.

```
Construction → Linking (onLinked) → Post-Link (afterLinked, initial load) → Refresh → Destruction
```

A model is **linked** if Hoist creates it for a component, for example via `creates()` or
`useLocalModel()`. A model that your own code creates is not linked. It has the construction and
destruction phases only, so its owner must load it and destroy it.

### Construction

The constructor runs before the model is associated with any component. At this point:

- `LoadSupport` is auto-created if the class overrides `doLoadAsync()`
- MobX observables declared with `@observable` or `@bindable` are active
- Persistence decorators (`@persist`) read from the backing store and apply saved values
- `lookupModel()` and `@lookup` properties are **not yet available**

Create child models, stores, and other objects here if they do not depend on the component
hierarchy:

```typescript
class OrderPanelModel extends HoistModel {
    @managed gridModel: GridModel;
    @managed filterModel: FilterChooserModel;

    constructor() {
        super();
        this.gridModel = new GridModel({columns: [...]});
        this.filterModel = new FilterChooserModel({...});
    }
}
```

### Linking (`onLinked`)

When the owning component renders for the first time, Hoist links the model to the component
hierarchy:

1. `lookupModel()` becomes available.
2. Hoist resolves `@lookup` properties from the ancestor hierarchy. It throws if it finds no match.
3. Hoist sets `componentProps` from the component's current props.
4. Hoist calls **`onLinked()`**.

`onLinked()` runs **during the first render** of the linked component. Use it for work that
requires access to parent models or component props:

```typescript
class DetailPanelModel extends HoistModel {
    @lookup(ParentModel) parentModel: ParentModel;

    @managed dashModel: DashContainerModel;
    @managed panelModel: PanelModel;

    @bindable accessor selectedId: StoreRecordId = null;

    override onLinked() {
        const {persistWith} = this.parentModel;

        this.dashModel = new DashContainerModel({
            persistWith: {...persistWith, path: 'detailDash'},
            viewSpecs: [...]
        });

        this.panelModel = new PanelModel({
            persistWith: {...persistWith, path: 'detailPanel'},
            defaultSize: 400,
            side: 'bottom'
        });

        this.addReaction({
            track: () => this.parentModel.selectedRecord,
            run: record => this.selectedId = record?.id ?? null,
            debounce: 300
        });
    }
}
```

Key points about `onLinked()`:
- Runs synchronously during render, so avoid expensive work
- `lookupModel()` and `@lookup` properties are available
- `componentProps` are set and readable
- Safe to create child models that depend on the parent hierarchy
- Safe to set up `addReaction()` / `addAutorun()` calls

### Post-Link (`afterLinked`)

After the first render completes, Hoist runs a `useEffect` that:

1. Calls **`afterLinked()`** on the model
2. Calls `loadAsync()` if the model has `LoadSupport` (i.e. overrides `doLoadAsync()`)
3. Registers the model with the nearest `RefreshContextModel` for future refresh cycles

`afterLinked()` runs after the component has mounted, with the same timing as `useEffect`. Use it
for work that depends on rendered state:

```typescript
override afterLinked() {
    this.addReaction({
        track: () => this.commentModel.unreadCount,
        run: count => this.updateBadge(count),
        fireImmediately: true
    });
}
```

With `fireImmediately: true`, the reaction also runs once at the start with the current value of the
tracked expression. Use it to sync initial state, such as a badge count, without repeating the logic
outside the reaction.

Most reactions and child models belong in `onLinked()`. Use `afterLinked()` only when you need
post-render timing.

### Loading (`doLoadAsync`)

If a model overrides `doLoadAsync()`, Hoist creates a `LoadSupport` instance for it. If the model is
linked, Hoist also calls `loadAsync()` after linking. The `doLoadAsync()` method receives a
`LoadSpec` describing the load:

```typescript
override async doLoadAsync(loadSpec: LoadSpec) {
    const data = await XH.fetchJson(
        {url: 'orders'},
        {loadSpec} // Pass to FetchService for auto-refresh awareness
    );
    if (loadSpec.isStale) return;  // A newer load was triggered - discard results

    this.gridModel.loadData(data);
}
```

**Never call `doLoadAsync()` directly.** Always use `loadAsync()`, `refreshAsync()`, or
`autoRefreshAsync()`, which create `LoadSpec` instances and route through `LoadSupport`.

See [LoadSupport Deep Dive](#loadsupport-deep-dive) below for details on `LoadSpec` properties.

### Destruction

When a component unmounts, Hoist calls `destroy()` on its linked model. The base
`HoistBase.destroy()` implementation:

1. Marks the instance as destroyed (`isDestroyed = true`)
2. Disposes all managed MobX subscriptions (autoruns, reactions) added via `addAutorun()` /
   `addReaction()`
3. Calls `XH.safeDestroy()` on all objects registered via `markManaged()`
4. Calls `XH.safeDestroy()` on all properties decorated with `@managed`

An object that arrives after its owner was destroyed, such as one created after an `await` in
`doLoadAsync()`, is destroyed immediately. This applies to objects passed to `markManaged()` and to
values assigned to a `@managed` property.

This cascade cleans up child models, stores, and other resources automatically. If one object's
`destroy()` throws, Hoist logs the error and still destroys the rest. Use the `@managed` decorator
to declare ownership:

```typescript
class ReportModel extends HoistModel {
    @managed gridModel: GridModel;
    @managed store: Store;
    @managed cubeView: View;

    // NOT @managed - this ViewManagerModel is owned by AppModel, not this model
    viewManagerModel: ViewManagerModel;
}
```

**Avoid:** Overriding `destroy()` to clean up resources that `@managed` and `addReaction()` /
`addAutorun()` already handle.

## HoistService Lifecycle

Services share the same loading infrastructure as models but differ in key ways:

| Aspect | HoistModel | HoistService |
|--------|-----------|--------------|
| Creation | Component mount or app code | `XH.installServicesAsync()` during startup |
| Count | Many instances, matching component tree | One singleton per class |
| Initialization | `onLinked()` / `afterLinked()` | `initAsync()` during app startup |
| Component access | `componentProps`, `lookupModel()` | None |
| Destruction | On component unmount, if linked | Typically lives for app lifetime |
| Access pattern | Via props, context, or `lookupModel()` | Via `XH.myService` |

### `initAsync()`

`XH.installServicesAsync()` constructs each service, then calls its `initAsync()`. Apps call it
during startup. Services within a single `installServicesAsync()` call initialize concurrently. To
enforce an order, use separate `await`ed calls:

```typescript
// In AppModel.initAsync()
override async initAsync(ctx: InitContext) {
    // Phase 1: reference data (must complete first)
    await XH.installServicesAsync([LookupService], ctx);

    // Phase 2: these can initialize concurrently
    await XH.installServicesAsync([OrderService, TradeService], ctx);
}
```

**Throwing from `initAsync()` will block app startup.** Handle non-fatal errors internally:

```typescript
class AnalyticsService extends HoistService {
    config: AnalyticsConfig;

    override async initAsync(ctx: InitContext) {
        try {
            this.config = await XH.fetchJson({url: 'analytics/config'}, ctx);
        } catch (e) {
            // Non-fatal - analytics can degrade gracefully
            this.logWarn('Failed to load analytics config', e);
            this.config = DEFAULT_CONFIG;
        }
    }
}
```

### Load Support

Services use the same `LoadSupport` system as models. Override `doLoadAsync()` to enable loading.
However, **services are not bound to a component, so Hoist never loads them or registers them with a
`RefreshContextModel`**. A service's `doLoadAsync()` runs only if the app calls `loadAsync()` on it.

The standard practice is to call service loads from `AppModel.doLoadAsync()`. Pass the `loadSpec`
through, so that staleness tracking, auto-refresh handling, and load masking work end-to-end:

```typescript
// In AppModel - wire service loads into the app-level refresh cycle
override async doLoadAsync(loadSpec: LoadSpec) {
    await XH.pricingService.loadAsync(loadSpec);
    await XH.portfolioService.loadAsync(loadSpec);
}
```

**Hoist calls `AppModel.doLoadAsync()` on each app refresh, but not at startup.** If your services
need an initial load, call `this.loadAsync(ctx)` from `AppModel.initAsync()` after you install them.
See [the full example below](#appmodel-with-phased-service-installation).

The service implements `doLoadAsync()` like a model:

```typescript
class PricingService extends HoistService {
    prices: Map<string, number> = new Map();

    override async initAsync(ctx: InitContext) {
        // One-time setup, such as WebSocket subscriptions
    }

    override async doLoadAsync(loadSpec: LoadSpec) {
        const data = await XH.fetchJson({url: 'pricing/latest'}, {loadSpec});
        this.prices = new Map(data.map(it => [it.symbol, it.price]));
    }
}
```

Order service loads as you order service installs. Load services one at a time when later loads
depend on earlier results, and group independent loads together:

```typescript
override async doLoadAsync(loadSpec: LoadSpec) {
    // Phase 1: reference data that other services depend on
    await XH.lookupService.loadAsync(loadSpec);

    // Phase 2: independent domain services can load concurrently
    await Promise.all([
        XH.orderService.loadAsync(loadSpec),
        XH.tradeService.loadAsync(loadSpec)
    ]);
}
```

### Singleton Pattern

Hoist creates each service class once and installs it as a camelCase property on `XH`:

```typescript
class OrderService extends HoistService {
    static instance: OrderService;
    ...
}
// After installation: XH.orderService, or OrderService.instance
```

Hoist also sets the new service on a static `instance` property of its class. `HoistService` does
not declare that property. Declare it on your class, as shown, to get typed access.

## LoadSupport Deep Dive

`LoadSupport` is the shared infrastructure behind `loadAsync()`, `refreshAsync()`, and
`autoRefreshAsync()` on both models and services. Hoist creates it when a class overrides
`doLoadAsync()`.

### LoadSpec Properties

Every call to `doLoadAsync()` receives a `LoadSpec` with these properties:

| Property | Type | Description |
|----------|------|-------------|
| `isRefresh` | `boolean` | `true` if triggered by refresh (manual or auto). `false` for initial load. |
| `isAutoRefresh` | `boolean` | `true` if triggered by `autoRefreshAsync()`, as the auto-refresh timer does. Implies `isRefresh`. |
| `isFirstLoad` | `boolean` | `true` if this is the first load. |
| `isStale` | `boolean` | `true` if a newer load has been **requested** since this one started. |
| `isObsolete` | `boolean` | `true` if a newer load has **successfully completed** since this one started. |
| `meta` | `PlainObject` | Application-specific metadata attached to the load request. |
| `loadNumber` | `number` | Sequential index of this load (0-based). |

### Staleness Checking

`isStale` and `isObsolete` are the key tools for handling concurrent loads. Check them after any
`await` to avoid overwriting newer data with stale results:

```typescript
override async doLoadAsync(loadSpec: LoadSpec) {
    const rawData = await XH.fetchJson({url: 'positions'}, {loadSpec});
    if (loadSpec.isStale) return;  // A newer load is already in progress

    const enriched = await this.enrichDataAsync(rawData);
    if (loadSpec.isStale) return;  // Check again after second async call

    this.gridModel.loadData(enriched);
}
```

- **`isStale`** - a newer load has started. The current load's results may be superseded.
- **`isObsolete`** - a newer load has completed successfully. The current load's results are
  definitely superseded.

### Load Observer

`LoadSupport` creates a `TaskObserver` (`loadObserver`) that tracks whether a load is pending. It
does not track auto-refreshes. Use it to mask UI during loading:

```typescript
panel({
    mask: 'onLoad',  // Masks entire panel (including tbar) during loadAsync()
    tbar: [refreshButton(), exportButton()],
    children: [
        grid(),
        mask({bind: model.calcTask})  // Masks grid area only during a custom task
    ]
})
```

The `mask: 'onLoad'` prop on `panel` covers the entire panel, including its toolbar. The `mask()`
component, as a sibling of the grid, covers only the panel's content area. The toolbar stays
interactive during a long-running calculation.

> **Note:** `mask: 'onLoad'` requires the panel's context model to implement `doLoadAsync()`. See
> the [pitfall below](#using-mask-onload-without-loadsupport) for details.

### Load Metadata

`LoadSupport` tracks observable timestamps and the last exception:

| Property | Type | Description |
|----------|------|-------------|
| `lastLoadRequested` | `Date` | When the most recent load was triggered |
| `lastLoadCompleted` | `Date` | When the most recent load finished (success or failure) |
| `lastLoadException` | `any` | The exception from the last load, or `null` if it succeeded |

### Auto-Refresh Skip Logic

When `autoRefreshAsync()` is called, `LoadSupport` applies special handling:

1. If another load is already pending on `loadObserver`, it **skips** the auto-refresh as redundant.
2. It does **not link** auto-refresh loads to `loadObserver`, so they do not trigger load masks or
   disrupt the user.

Application code can also check `loadSpec.isAutoRefresh`, for example to skip expensive work, change
exception handling, or apply a longer timeout.

## Refresh System

Hoist provides a coordinated refresh system that cascades through the component hierarchy.

### RefreshContextModel

`RefreshContextModel` keeps a list of registered targets. Its `refreshAsync()` calls `loadAsync()`
on all of them concurrently. A failure in one target does not block the others.

If a linked model has `LoadSupport`, Hoist registers it with the nearest `RefreshContextModel` when
its component mounts, and unregisters it on unmount.

### RootRefreshContextModel

The top-level `RootRefreshContextModel` (available as `XH.refreshContextModel`) adds one key
behavior: **AppModel loads first, then registered targets load in parallel**. The built-in refresh
button in the `AppBar` triggers this refresh. To hide the button, set `AppBar.hideRefreshButton`.

```
XH.refreshAppAsync()
  → RootRefreshContextModel.refreshAsync()
    → 1. AppModel.loadAsync(loadSpec)           // Sequential - completes first
    → 2. loadAllAsync(registeredTargets, loadSpec)  // Parallel - all at once
```

With this order, services refreshed in `AppModel.doLoadAsync()` have updated data before individual
models refresh. If `AppModel.doLoadAsync()` throws, the refresh stops and the registered targets do
not load. Catch any failure there that should not block the rest of the app.

### TabContainer Refresh Contexts

Each `TabModel` has its own `refreshContextModel`, a `ManagedRefreshContextModel` that applies the
tab's `refreshMode`. Inactive tabs can then defer or skip refreshes. See the
[Tab documentation](../cmp/tab/README.md) for details.

### AutoRefreshService

`AutoRefreshService` provides built-in app-wide auto-refresh via the root `RefreshContextModel`.
When active, it periodically calls `autoRefreshAsync()` on the root context. That loads the
`AppModel` and its wired services, then all registered models, subject to the `refreshMode` of
inactive tabs.

Auto-refresh requires two settings:

1. **A refresh interval for the client app.** Set it in the `xhAutoRefreshIntervals` JSON soft
   config, in seconds and keyed by `clientAppCode`. Different client apps within the same project
   can have different rates:
   ```json
   {"app": 120, "tradeBlotter": 15}
   ```

2. **The user's `xhAutoRefreshEnabled` preference.** Hoist Core creates this boolean pref with a
   default of `true`. To let users toggle it, add an `autoRefreshAppOption()` to the options
   returned by `AppModel.getAppOptions()`.

The interval counts from the end of the last app-wide refresh, so a manual refresh resets it. The
service does not refresh while the page is hidden or while another app-wide refresh is in progress.
Slow-loading apps therefore do not pile up overlapping refreshes.

## Common Patterns

### Standard Model with Loading and Reactions

```typescript
class OrderListModel extends HoistModel {
    @managed gridModel: GridModel;
    @managed filterModel: FilterChooserModel;

    constructor() {
        super();
        this.gridModel = new GridModel({columns: [...]});
        this.filterModel = new FilterChooserModel({...});

        this.addReaction({
            track: () => this.filterModel.value,
            run: () => this.loadAsync()
        });
    }

    override async doLoadAsync(loadSpec: LoadSpec) {
        try {
            const orders = await XH.fetchJson({url: 'orders'}, {loadSpec});
            if (loadSpec.isStale) return;
            this.gridModel.loadData(orders);
        } catch (e) {
            // Don't alert the user, or clear good data, for a superseded or background load
            if (loadSpec.isStale || loadSpec.isAutoRefresh) return;
            this.gridModel.clear();
            XH.handleException(e, {alertType: 'toast'});
        }
    }
}
```

### Model Using `onLinked` to Access Parent State

```typescript
class DetailModel extends HoistModel {
    @lookup(MasterModel) masterModel: MasterModel;
    @managed panelModel: PanelModel;

    override onLinked() {
        this.panelModel = new PanelModel({
            persistWith: {...this.masterModel.persistWith, path: 'detailPanel'},
            defaultSize: 350,
            side: 'bottom'
        });

        this.addReaction({
            track: () => this.masterModel.selectedRecord,
            run: () => this.loadAsync(),
            debounce: 200
        });
    }

    override async doLoadAsync(loadSpec: LoadSpec) {
        // Load details for this.masterModel.selectedRecord
    }
}
```

### AppModel with Phased Service Installation

```typescript
class AppModel extends HoistAppModel {
    @managed tabModel: TabContainerModel;

    override async initAsync(ctx: InitContext) {
        // Phase 1: reference data (other services depend on these lookups)
        await XH.installServicesAsync([LookupService], ctx);

        // Phase 2: domain services (can initialize concurrently)
        await XH.installServicesAsync([OrderService, TradeService], ctx);

        // Phase 3: initial load of service data - a failure here blocks app startup
        await this.loadAsync(ctx);

        // Phase 4: set up application UI
        this.tabModel = new TabContainerModel({
            route: 'default',
            track: true,
            tabs: [...]
        });
    }

    override async doLoadAsync(loadSpec: LoadSpec) {
        // Services are not in the RefreshContextModel, so load them here.
        // Pass loadSpec through for staleness tracking and auto-refresh awareness.
        await XH.lookupService.loadAsync(loadSpec);
        await Promise.all([
            XH.orderService.loadAsync(loadSpec),
            XH.tradeService.loadAsync(loadSpec)
        ]);
    }
}
```

### doLoadAsync with Auto-Refresh Optimization

```typescript
override async doLoadAsync(loadSpec: LoadSpec) {
    // On auto-refresh, skip expensive reprocessing if the raw data hasn't changed
    if (loadSpec.isAutoRefresh) {
        const summary = await XH.fetchJson({url: 'positions/summary'}, {loadSpec});
        if (summary.lastModified <= this.lastDataTimestamp) return;
    }

    const data = await XH.fetchJson({url: 'positions/full'}, {loadSpec});
    if (loadSpec.isStale) return;

    this.lastDataTimestamp = data.lastModified;
    this.gridModel.loadData(data.rows);
}
```

## Common Pitfalls

### Calling `lookupModel()` Before Linking

`lookupModel()` and `@lookup` properties are only available during or after `onLinked()`. In the
constructor, `lookupModel()` warns and returns `null`, and `@lookup` properties are not set:

```typescript
// ❌ Don't: lookupModel is not available during construction
constructor() {
    super();
    const parent = this.lookupModel(ParentModel);  // null - not linked yet
}

// ✅ Do: use onLinked() for hierarchy-dependent work
override onLinked() {
    const parent = this.lookupModel(ParentModel);  // Works
}
```

### Calling `doLoadAsync()` Directly

A direct call to `doLoadAsync()` bypasses the tracking, masking, and staleness detection in
`LoadSupport`:

```typescript
// ❌ Don't: bypasses LoadSupport
this.doLoadAsync(new LoadSpec(...));

// ✅ Do: go through the managed API
this.loadAsync();
this.refreshAsync();
```

### Triggering `loadAsync` from a Reaction Without a Closure

When you call `loadAsync()` from a reaction, wrap it in a closure. Otherwise the reaction passes its
tracked value to `loadAsync()` as a load config. Hoist logs an error and ignores the value if it is
a primitive or an array, but it cannot detect other objects:

```typescript
// ❌ Don't: reaction passes tracked value to loadAsync as first arg
this.addReaction({
    track: () => this.filterModel.value,
    run: this.loadAsync  // Tracked value passed as load config
});

// ✅ Do: wrap in closure
this.addReaction({
    track: () => this.filterModel.value,
    run: () => this.loadAsync()
});
```

### Forgetting `@managed` on Owned Child Models

Decorate child models and stores created by a model with `@managed`, so that Hoist destroys them
with their parent. Without it, resources leak:

```typescript
// ❌ Don't: gridModel will not be destroyed when this model is destroyed
gridModel: GridModel;

// ✅ Do: @managed ensures automatic cleanup
@managed gridModel: GridModel;
```

Do **not** use `@managed` on models that are owned elsewhere, such as a `ViewManagerModel` owned by
`AppModel` but referenced by many child models.

### Not Wiring Service Loads into `AppModel.doLoadAsync()`

If nothing calls `loadAsync()` on a service, its `doLoadAsync()` **never runs**. That includes app
refresh, auto-refresh, and the refresh button:

```typescript
// ❌ Don't: service has doLoadAsync() but is never wired into the refresh cycle
class PricingService extends HoistService {
    override async doLoadAsync(loadSpec: LoadSpec) {
        this.prices = await XH.fetchJson({url: 'pricing/latest'}, {loadSpec});
    }
}
// AppModel.doLoadAsync() doesn't call XH.pricingService.loadAsync()
// → PricingService.doLoadAsync() never runs

// ✅ Do: wire the service into AppModel.doLoadAsync()
class AppModel extends HoistAppModel {
    override async doLoadAsync(loadSpec: LoadSpec) {
        await XH.pricingService.loadAsync(loadSpec);
    }
}
```

### Not Checking `isStale` After Async Calls

A newer load can supersede a long-running one, for example if the user changes a filter while data
is loading. Without staleness checks, old data can overwrite new data:

```typescript
// ❌ Don't: stale data may overwrite fresh data from a newer load
override async doLoadAsync(loadSpec: LoadSpec) {
    const data = await XH.fetchJson({url: 'positions'}, {loadSpec});
    this.gridModel.loadData(data);  // Might be stale!
}

// ✅ Do: check isStale after each await
override async doLoadAsync(loadSpec: LoadSpec) {
    const data = await XH.fetchJson({url: 'positions'}, {loadSpec});
    if (loadSpec.isStale) return;
    this.gridModel.loadData(data);
}
```

### Using `mask: 'onLoad'` Without LoadSupport

`mask: 'onLoad'` on a `panel` uses the `loadObserver` of the nearest context model. If that model
does not override `doLoadAsync()`, it has no `loadObserver`. No mask appears, and Hoist logs a
warning to the console. Either implement `doLoadAsync()` on the model, or bind the mask to a
specific `TaskObserver`:

```typescript
// ❌ Don't: model has no doLoadAsync, so mask: 'onLoad' only logs a warning
panel({
    mask: 'onLoad',
    children: grid()
})

// ✅ Do: bind to a specific TaskObserver when the model lacks LoadSupport
panel({
    mask: model.saveTask,
    children: grid()
})
```

## Key Source Files

| File | Contents |
|------|----------|
| `core/HoistBase.ts` | Base class for models and services |
| `core/HoistBaseDecorators.ts` | `@managed` and `@persist` |
| `core/HoistService.ts` | Service base class |
| `core/HoistAppModel.ts` | App model base class |
| `core/model/HoistModel.ts` | Model base class |
| `core/model/Hooks.ts` | Model linking and `useLocalModel()` |
| `core/model/RefreshContextModel.ts` | Refresh coordination |
| `core/model/RootRefreshContextModel.ts` | AppModel-first app refresh |
| `core/load/LoadSupport.ts` | Managed loading |
| `core/load/LoadSpec.ts` | Load metadata |
