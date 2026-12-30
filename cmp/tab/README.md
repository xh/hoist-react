# Tab Package

## Overview

The `/cmp/tab/` package provides Hoist's tabbed interface system - components and models for
organizing content into switchable views. The system supports routing integration, lazy rendering,
smart refresh strategies, nested tab containers, and dynamic (user-configurable) tabs.

This package also defines the cross-platform `TabContainer` component. It renders the desktop or
mobile implementation, which live in `/desktop/cmp/tab/` and `/mobile/cmp/tab/` and share the
models defined here.

## Architecture

```
TabContainerModel
├── tabs: TabModel[]              # Child tabs
├── activeTabId: string           # Currently active tab ID
├── route: string                 # Base route for routing (desktop only)
├── renderMode: RenderMode        # Default render strategy for tabs
├── refreshMode: RefreshMode      # Default refresh strategy for tabs
├── refreshContextModel           # RefreshContext for coordinated refresh
├── dynamicTabSwitcherModel       # For user-configurable tabs
└── Methods: setActiveTabId(), activateTab(), addTab(), removeTab(), requestRemoveTabAsync(), setTabs()

TabModel
├── id: string                    # Unique identifier
├── title: ReactNode              # Tab button text
├── icon: ReactElement            # Tab button icon
├── content: Content              # Tab body content
├── disabled: boolean             # Prevent activation
├── renderMode / refreshMode      # Per-tab overrides
├── childContainerModel           # For nested tab containers
└── Methods: activate(), setDisabled()
```

## TabContainerModel

The main model for configuring and managing a tabbed interface.

### Basic Usage

```typescript
import {TabContainerModel, tabContainer} from '@xh/hoist/cmp/tab';

const tabModel = new TabContainerModel({
    tabs: [
        {id: 'overview', title: 'Overview', content: () => overviewPanel()},
        {id: 'details', title: 'Details', content: () => detailsPanel()},
        {id: 'history', title: 'History', content: () => historyPanel()}
    ],
    defaultTabId: 'overview'
});

// Render
tabContainer({model: tabModel})
```

### Configuration

| Property | Type | Description |
|----------|------|-------------|
| `tabs` | `TabConfig[]` | Tab definitions |
| `defaultTabId` | `string` | Initial active tab (defaults to first tab) |
| `route` | `string` | Base route for URL routing (desktop only) |
| `restoreTabRouteParams` | `boolean` | Restore a tab's own route params on return (default: `true`) |
| `renderMode` | `RenderMode` | When to render tab content (default: `'lazy'`) |
| `refreshMode` | `RefreshMode` | When to refresh tab content (default: `'onShowLazy'`) |
| `track` | `boolean` | Track tab views in activity log |
| `switcher` | `TabSwitcherConfig` | Tab switcher behavior (default: `{mode: 'static'}`) |
| `persistWith` | `PersistOptions` | Persistence configuration |
| `emptyText` | `ReactNode` | Placeholder when no tabs |
| `beforeRemoveTabFn` | `(tab) => Awaitable<boolean>` | Confirm or veto a user's close of a tab |

### Routing (Desktop Only)

Enable URL-based tab navigation by connecting TabContainerModel to routes defined in your AppModel.

**Routes must be defined centrally in AppModel's `getRoutes()`** - the `route` property on
TabContainerModel refers to a route name, and tab IDs must match child route names:

```typescript
// In AppModel - define route hierarchy
override getRoutes() {
    return [{
        name: 'default',
        path: '/app',
        children: [
            {name: 'overview', path: '/overview'},
            {name: 'reports', path: '/reports', children: [
                {name: 'daily', path: '/daily'},
                {name: 'weekly', path: '/weekly'}
            ]}
        ]
    }];
}

// TabContainerModel - route property references route name, tab IDs match child route names
@managed tabModel = new TabContainerModel({
    route: 'default',  // Matches route name above
    tabs: [
        {id: 'overview', content: overviewPanel},  // ID matches route name
        {
            id: 'reports',  // ID matches route name
            content: {
                tabs: [
                    {id: 'daily', content: dailyReport},   // ID matches nested route name
                    {id: 'weekly', content: weeklyReport}
                ]
            }
        }
    ]
});
// URLs: /app/overview, /app/reports/daily, /app/reports/weekly
```

When the user switches tabs, the container carries over only the route params declared by its own
`route` or that route's ancestors. Params declared by a tab's route (or its descendants) belong to
that tab and are never passed to its siblings - declare any param that tabs should share on a
parent route.

Each tab's last route - including any child route and its params - is remembered and restored when
the user switches back to it via the container. Memory is discarded if a shared path param has
since changed (e.g. `/book/:bookId`), so one book's selection never reappears under another. Set
`restoreTabRouteParams: false` to return to the tab's bare route instead. Note that navigating
explicitly to a tab's bare route (e.g. via `XH.navigate()`) resets its memory.

See the built-in Admin console (`/admin/AppModel.ts`) or Toolbox app for complete examples of
routed tab hierarchies.

### Render Modes

Control when tab content is mounted:

| Mode | Description |
|------|-------------|
| `'lazy'` | Mount on first activation, keep mounted (default) |
| `'always'` | Mount all tabs immediately |
| `'unmountOnHide'` | Mount on activation, unmount when hidden |

```typescript
const tabModel = new TabContainerModel({
    renderMode: 'lazy',  // Container default
    tabs: [
        {id: 'light', content: lightPanel},
        {id: 'heavy', content: heavyPanel, renderMode: 'unmountOnHide'}  // Per-tab override
    ]
});
```

### Load a Tab's Code on Demand

Render modes control when a tab is mounted, but the tab's code still ships in the app's initial
bundle. To load a tab's code only when the tab is first shown, wrap its content in `asyncContent`
with a `contentFn` that gets it from a dynamic `import()`. The build splits that module into its own
chunk, along with any library that only it imports.

```typescript
import {asyncContent} from '@xh/hoist/cmp/asynccontent';

const tabModel = new TabContainerModel({
    tabs: [
        {id: 'overview', content: overviewPanel},
        {
            id: 'charts',
            content: asyncContent({
                contentFn: () => import('./charts/ChartsPanel').then(it => it.chartsPanel)
            })
        }
    ]
});
```

A load mask shows while the chunk loads. If the load fails, an error message with a Retry button
shows in its place. The module must not also be imported statically by code that loads at startup,
or it stays in the initial bundle. `asyncContent` works the same way for the `content` of a dash
view, dock view or mobile navigator page.

### Run Async Setup Before a Tab Shows

The `contentFn` can do any async work before it returns the content. For example, it can install a
service that only one tab uses, so that the service does not slow app startup:

```typescript
{
    id: 'trades',
    content: asyncContent({
        contentFn: async () => {
            if (!XH.tradeService) await XH.installServicesAsync(TradeService, {span: null});
            return tradesPanel;
        }
    })
}
```

To customize the mask that shows during the wait, set `mask`:

```typescript
asyncContent({
    contentFn: () => loadTradesPanelAsync(),
    mask: mask({isDisplayed: true, spinner: true, message: 'Loading trades...'})
})
```

- Use a service installed this way only within the content that installs it. It is undefined on `XH`
  until then.
- The function runs each time the content mounts, and again on Retry, so check for setup that is
  already done. Hoist throws if an app installs the same service twice.
- By default, a tab stays mounted once shown, so the function runs once. With the `unmountOnHide`
  render mode, it runs each time the user returns to the tab.
- A tab refresh does not run the function again. Load data that must refresh in the `doLoadAsync()`
  method of a model instead.

### Refresh Modes

Control when tab content is refreshed:

| Mode | Description |
|------|-------------|
| `'always'` | Refresh on every request, even while the tab is hidden |
| `'onShowLazy'` | Refresh on show only if a refresh was requested while hidden (default) |
| `'onShowAlways'` | Refresh every time the tab is shown, whether or not a refresh was requested |
| `'skipHidden'` | Ignore refresh requests while hidden. Do not refresh on show |

```typescript
const tabModel = new TabContainerModel({
    refreshMode: 'onShowLazy',
    tabs: [
        {id: 'dashboard', content: dashboard, refreshMode: 'onShowAlways'},
        {id: 'settings', content: settings, refreshMode: 'skipHidden'}
    ]
});
```

### Tab Navigation

```typescript
// Activate by ID
tabModel.setActiveTabId('details');

// Sequential navigation
tabModel.activateNextTab();
tabModel.activatePrevTab();
tabModel.activateNextTab(true);  // Cycle to first if at end

// Read active state
tabModel.activeTabId;   // 'overview'
tabModel.activeTab;     // TabModel instance
tabModel.nextTab;       // Next enabled tab
tabModel.prevTab;       // Previous enabled tab
```

### Dynamic Tabs

Add, remove, and modify tabs at runtime. `setTabs()`, `addTab()` and `removeTab()` throw if the
container has a `route` and on mobile. `requestRemoveTabAsync()` throws there too when it removes
a tab.

```typescript
// Add a tab
tabModel.addTab({
    id: 'newTab',
    title: 'New Tab',
    showRemoveAction: true,   // Required for requestRemoveTabAsync() to remove it
    content: () => newTabPanel()
}, {
    index: 2,                 // Insert position
    activateImmediately: true // Activate after adding
});

// Remove a tab
tabModel.removeTab('newTab');
tabModel.removeTab(tabModel.findTab('newTab'));

// Remove a tab at the user's request, as its close button and a middle-click do.
// Removes only a tab with showRemoveAction.
await tabModel.requestRemoveTabAsync('newTab');

// Update tab title
tabModel.setTabTitle('details', 'User Details');

// Replace all tabs
tabModel.setTabs(newTabs);
```

#### Closing Tabs

The desktop `TabSwitcher` shows a close button on a tab with `showRemoveAction`, and closes that tab
on a middle-click. Set `beforeRemoveTabFn` to confirm or veto the close:

```typescript
new TabContainerModel({
    tabs: [...],
    beforeRemoveTabFn: tab => XH.confirm({message: `Close ${tab.title}?`})
});
```

The static switcher's overflow menu uses the same path. The dynamic switcher's close button hides
a tab and does not remove it, so the hook does not apply there.

### User-Configurable Tabs (Dynamic Switcher) - Desktop Only

The dynamic switcher enables users to customize their tab bar:

- **Drag-and-drop reordering** - Users can reorder tabs by dragging
- **Favorites** - Mark frequently-used tabs for quick access
- **Overflow handling** - Smooth horizontal scrolling when tabs exceed available width
- **Persistence** - Favorites, and their order, persist across sessions

Recommended for any tab container, especially an app's primary navigation container, where a non-trivial
number of tabs are available and/or some users might focus on particular tabs but not need others.

```typescript
const tabModel = new TabContainerModel({
    switcher: {mode: 'dynamic'},  // or {mode: 'static'} (default)
    tabs: [...],
    persistWith: {
        localStorageKey: 'tabs',
        persistFavoriteTabIds: true
    }
});
```

### Overflowing Tabs (Static Switcher) - Desktop Only

Set `enableOverflow` when a static switcher may hold more tabs than fit. Its tab strip then
scrolls, and tabs scrolled more than a quarter out of view are also listed in a menu at the end of
the switcher. `enableOverflow` is a prop of the switcher component, so pass it through the
`switcher` prop of `tabContainer`, not the `switcher` config of `TabContainerModel`:

```typescript
tabContainer({
    model: tabModel,
    switcher: {orientation: 'top', enableOverflow: true}
})
```

Tabs overflow only when something stops the switcher from growing to fit them, such as its
container or a `maxWidth` on the switcher (`maxHeight` for a `left` / `right` switcher).

When the active tab changes, the switcher scrolls its tab strip by the smallest distance that shows
the tab. A scrolling panel or page around the switcher never moves.

### Grouped Tabs (Vertical Switchers) - Desktop Only

Long `left` / `right` switcher rails can be broken up with display-only group headers. Assign a
`group` key to each tab, and optionally provide titles and icons via `switcher.groups` - a group
without an entry there uses its key as its title.

```typescript
const tabModel = new TabContainerModel({
    switcher: {
        mode: 'static',
        groups: [
            {key: 'forms', title: 'Forms'},
            {key: 'inputs', title: 'Inputs', icon: Icon.edit()}
        ]
    },
    tabs: [
        {id: 'overview', content: overviewPanel},  // Ungrouped - no header
        {id: 'form', group: 'forms', content: formPanel},
        {id: 'toolbarForms', group: 'forms', content: toolbarFormPanel},
        {id: 'textInput', group: 'inputs', content: textInputPanel},
        {id: 'select', group: 'inputs', content: selectPanel}
    ]
});
```

Tabs render in their declared order, with a header emitted wherever the group changes - so declare
grouped tabs contiguously. Ungrouped tabs can appear anywhere; one that follows a grouped run is
set off by a small gap. Headers are not tabs: they are not focusable or routable, and
arrow-key navigation and `activateNextTab()` / `activatePrevTab()` skip over them. When
`enableOverflow` is set, overflowed tabs are grouped under matching dividers in the overflow menu.

Horizontal (`top` / `bottom`) switchers, the dynamic switcher, and mobile ignore groups. Style
headers via the `--xh-tab-switcher-vertical-group-*` CSS variables. By default headers are minimal
text labels, with a rule line above each group after the first. For a bolder look, give headers a
background and drop the rule:

```scss
.my-switcher {
  --xh-tab-switcher-vertical-group-header-bg: var(--xh-orange);
  --xh-tab-switcher-vertical-group-header-text-color: white;
  --xh-tab-switcher-vertical-group-border: none;
  --xh-tab-switcher-vertical-group-gap: var(--xh-spacing-half);
}
```

### Persistence

Persist active tab and/or favorite tabs:

```typescript
const tabModel = new TabContainerModel({
    tabs: [...],
    persistWith: {
        localStorageKey: 'mainTabs',
        persistActiveTabId: true  // Remember last active tab
    }
});
```

`persistFavoriteTabIds` defaults to `true` when the container has a dynamic switcher.

**Note:** `persistActiveTabId` and `route` cannot both be used - routing takes precedence.

## TabModel

Configuration for individual tabs within a container.

### TabConfig Properties

| Property | Type | Description |
|----------|------|-------------|
| `id` | `string` | Unique identifier (required) |
| `title` | `ReactNode` | Display title (defaults to startCase of id) |
| `icon` | `ReactElement` | Icon for tab button |
| `tooltip` | `ReactNode` | Tooltip on hover |
| `disabled` | `boolean` | Prevent activation |
| `excludeFromSwitcher` | `boolean` | Hide from UI but allow programmatic/routed access |
| `showRemoveAction` | `boolean` | Show close button, and close on a middle-click (desktop only) |
| `group` | `string` | Group key - see [Grouped Tabs](#grouped-tabs-vertical-switchers---desktop-only) |
| `content` | `Content` | Tab body - function, element, or nested tabs |
| `renderMode` | `RenderMode` | Override container's render mode |
| `refreshMode` | `RefreshMode` | Override container's refresh mode |
| `omit` | `boolean \| () => boolean` | Conditionally exclude tab |

### Content Types

```typescript
// Function returning content
{id: 'panel', content: () => myPanel()}

// Element factory or component
{id: 'overview', content: overviewPanel}

// Direct element
{id: 'static', content: myStaticElement}

// Nested tab container (array shorthand)
{
    id: 'reports',
    content: [
        {id: 'daily', content: dailyReport},
        {id: 'weekly', content: weeklyReport}
    ]
}

// Nested tab container (explicit config)
{
    id: 'reports',
    content: {
        tabs: [...],
        renderMode: 'unmountOnHide'
    }
}
```

Use `renderMode` to control when content mounts.

### TabModel Methods

```typescript
const tab = tabModel.findTab('details');

// Activate this tab
tab.activate();

// Check state
tab.isActive;   // boolean
tab.disabled;   // boolean

// Enable/disable
tab.setDisabled(true);

// Update appearance (direct assignment calls underlying @bindable setter)
tab.title = 'New Title';
tab.icon = Icon.check();
tab.showRemoveAction = false; // Hide the close button, such as for a pinned tab
```

## Refresh Integration

TabContainer integrates with Hoist's refresh system via `RefreshContextModel`:

```typescript
class OrdersTabModel extends HoistModel {
    @managed gridModel = new GridModel({columns: [...]});

    override async doLoadAsync(loadSpec: LoadSpec) {
        // Called based on tab's refreshMode
        const orders = await XH.fetchJson({url: 'orders'}, {loadSpec});
        this.gridModel.loadData(orders);
    }
}

// In TabContainer config
{
    id: 'orders',
    content: () => ordersTab(),
    refreshMode: 'onShowLazy'  // Refresh on show if requested while hidden
}
```

The tab's `refreshContextModel` coordinates with the container's context for cascading refresh.

## Common Patterns

### Tab Container in a Model

```typescript
class AppModel extends HoistModel {
    @managed tabModel = new TabContainerModel({
        tabs: [
            {id: 'dashboard', title: 'Dashboard', icon: Icon.home(), content: dashboardPanel},
            {id: 'reports', title: 'Reports', icon: Icon.chartLine(), content: reportsPanel},
            {id: 'settings', title: 'Settings', icon: Icon.gear(), content: settingsPanel}
        ],
        track: true,
        persistWith: {localStorageKey: 'mainTabs'}
    });
}
```

### Conditional Tabs

```typescript
const tabModel = new TabContainerModel({
    tabs: [
        {id: 'overview', content: overview},
        {
            id: 'manage',
            content: managementPanel,
            omit: () => !XH.getUser().hasRole('MANAGER')
        },
        {
            id: 'debug',
            content: debugPanel,
            omit: () => XH.environmentService.isProduction()
        }
    ]
});
```

### Tabs with Dynamic Titles

Tab titles can be any ReactNode. For reactive titles (e.g., with badges that update), use a
reaction to update the title when the underlying data changes:

```typescript
// In your model constructor
this.addReaction({
    track: () => this.alertCount,
    run: count => {
        const alertsTab = this.tabModel.findTab('alerts');
        alertsTab.title = count > 0
            ? span('Alerts ', badge({children: count, intent: 'danger'}))
            : 'Alerts';
    },
    fireImmediately: true  // Set initial title from current count
});
```

### Reacting to Tab Changes

```typescript
this.addReaction({
    track: () => this.tabModel.activeTabId,
    run: id => {
        if (id === 'details') {
            this.loadDetailsAsync();
        }
    }
});
```

## Common Pitfalls

### Setting `activeTabId` Directly

```typescript
// ❌ Don't: Setting activeTabId directly won't trigger proper tab activation
tabModel.activeTabId = 'details';

// ✅ Do: Use setActiveTabId()
tabModel.setActiveTabId('details');
```

`setActiveTabId()` handles routing updates, last-active tab tracking, and the disabled check that
direct property assignment would bypass. It can also be used as a bind target for UI controls (e.g.,
SegmentedControl) that need to switch tabs.

### Missing Route Definitions

Setting `route` on a TabContainerModel without defining matching routes in your AppModel's
`getRoutes()` will silently fail - tabs will render but URL navigation won't work. Ensure every
routed tab ID has a corresponding route name in the hierarchy:

```typescript
// ❌ Tab has route but no matching route definition in AppModel.getRoutes()
new TabContainerModel({
    route: 'main',
    tabs: [{id: 'overview', ...}]  // Won't route unless 'main' with child 'overview' is defined
});

// ✅ Route hierarchy in AppModel matches tab IDs
getRoutes() {
    return [{name: 'main', path: '/main', children: [
        {name: 'overview', path: '/overview'}
    ]}];
}
```

## Related Packages

- `/desktop/cmp/tab/` - Desktop tab switchers and the internal desktop TabContainer implementation
- `/mobile/cmp/tab/` - Internal mobile TabContainer implementation with a docked button switcher
- [`/core/`](../../core/README.md) - RefreshContextModel, RenderMode, RefreshMode
