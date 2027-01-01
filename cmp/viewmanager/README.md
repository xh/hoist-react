# ViewManager Package

## Overview

The `/cmp/viewmanager/` package provides a system for saving, loading, and managing named bundles
of component state. This enables users to create, share, and switch between different configurations
of complex UI components like grids, dashboards, or filter sets.

**Key features:**
- Save and restore component state as named "views"
- Support for private, shared, and global views
- Auto-save capability for owned views
- A diff of the unsaved changes to a view
- Pinned views for quick access
- Persistence via JsonBlob backend storage

The cross-platform `ViewManagerModel` lives here in `/cmp/` with the intent of supporting both
desktop and mobile UI components. Currently, only the desktop implementation exists
(`/desktop/cmp/viewmanager/`), which renders the controls for selecting, saving, and managing views.

## Architecture

```
ViewManagerModel
├── type: string                  # Discriminator for view type (e.g., 'portfolioGridView')
├── view: View                    # Currently active view
├── views: ViewInfo[]             # Available saved views
├── autoSave: boolean             # User's auto-save preference
├── userPinned: Record            # User's pin preferences
└── Methods:
    ├── selectViewAsync()         # Switch to a view
    ├── saveAsync()               # Save pending changes
    ├── saveAsAsync()             # Create new view
    ├── resetAsync()              # Discard pending changes
    └── deleteViewsAsync()        # Remove views

View
├── info: ViewInfo               # Metadata (null for default)
├── value: Partial<T>            # Persisted component state
├── name, group, description     # Display properties
├── isDefault, isGlobal, isShared, isOwned
└── token: string                # Unique identifier

ViewInfo
├── token, type, name            # Identity
├── owner, isShared, isGlobal    # Ownership/visibility
├── dateCreated, lastUpdated     # Timestamps
└── isPinned, isUserPinned       # Quick-access state
```

## ViewManagerModel

The central model for managing views.

### Creating a ViewManagerModel

ViewManagerModels are created via an async factory (`createAsync`) that loads available views from
the server before returning. Create the VMMs your app's first screen needs within
`AppModel.initAsync()` - this ensures they have loaded their available state as early as possible,
so the first components and models that are constructed can be initialized correctly with the
persisted state they need. If only one tab needs a VMM, you can
[create it when that tab first shows](#create-a-view-manager-for-one-tab) instead.

> **Hold VMMs outside `AppModel`:** Keep the created models in a dedicated module rather than as
> properties of `AppModel` itself. Consumers can then import them directly. Reaching a VMM through
> `AppModel` requires the consumer to import `AppModel` - which commonly imports, directly or
> transitively, the very components that consume it. Where it does, the result is a circular
> import, and one that surfaces as a runtime failure rather than a build error.

```typescript
// viewManagers.ts
import {ViewManagerModel} from '@xh/hoist/cmp/viewmanager';
import type {InitContext} from '@xh/hoist/core';

class ViewManagers {
    portfolioGridView: ViewManagerModel;

    async initAsync(ctx: InitContext) {
        this.portfolioGridView = await ViewManagerModel.createAsync(
            {
                type: 'portfolioGridView',
                typeDisplayName: 'view'
            },
            ctx
        );
    }
}

export const viewManagers = new ViewManagers();
```

```typescript
// AppModel.ts
class AppModel extends HoistAppModel {
    override async initAsync(ctx: InitContext) {
        await viewManagers.initAsync(ctx);
    }
}
```

`AppModel` still drives and awaits creation, so the ordering guarantee above is unchanged - it
simply no longer owns the references.

Use specific property names for the created models, generally matching the `type` - avoid overly
generic names like `viewManager`. Apps commonly have multiple VMMs for different parts of the UI,
and clear naming keeps them distinct.

> **Binding the `viewManager()` component:** Because the models are no longer on a model in the
> component hierarchy, `viewManager()` cannot resolve them via its default context lookup. Pass the
> model explicitly: `viewManager({model: viewManagers.portfolioGridView})`.

### Configuration

| Property | Type | Description |
|----------|------|-------------|
| `type` | `string` | Unique discriminator for this class of views (required) |
| `typeDisplayName` | `string` | User-facing name (e.g., "view", "dashboard"). Always lowercased. Defaults to `type` split into lowercase words, so `portfolioGridView` gives "portfolio grid view". |
| `instance` | `string` | For multiple managers of same type in one app. For one created per tab or session, set `persistCurrentView: false`. |
| `persistCurrentView` | `boolean` | `false` to keep this instance's current view off the server. Defaults to `true`. |
| `enableDefault` | `boolean` | Allow selecting in-code default state. Defaults to `true`. |
| `enableAutoSave` | `boolean` | Allow auto-save for owned views. Defaults to `true`. |
| `enableGlobal` | `boolean` | Allow users to create and manage global (admin-managed) views. Defaults to `true`. |
| `enableSharing` | `boolean` | Allow sharing personal views. Defaults to `true`. |
| `enableShowChanges` | `boolean` | Offer the "Show Changes..." menu item on desktop. Defaults to `false` - see [Showing Unsaved Changes](#showing-unsaved-changes). |
| `manageGlobal` | `boolean` | `false` to hide global view management even if the server allows it. Defaults to the server's answer - see [Global views](#sharing-and-visibility). |
| `preserveUnsavedChanges` | `boolean` | Preserve pending changes across refresh. Defaults to `true`. |
| `defaultDisplayName` | `string` | Label for in-code default option |
| `globalDisplayName` | `string` | Label for global views |
| `initialViewSpec` | `(views) => ViewInfo` | Function to select initial view |

### Setting App-Wide Defaults

`ViewManager.defaults` holds app-wide defaults for the props that set the buttons, icons and menu
position of the desktop component. See `ViewManagerDefaults` for the list. A prop on a component
takes precedence.

```typescript
// Bootstrap.ts
ViewManager.defaults.showSaveButton = 'always';
```

### Binding Components

Components connect to ViewManagerModel via their `persistWith` config:

```typescript
class PortfolioGridModel extends HoistModel {
    @managed gridModel: GridModel;

    constructor() {
        super();
        this.gridModel = new GridModel({
            columns: [...],
            persistWith: {
                viewManagerModel: viewManagers.portfolioGridView,
                path: 'gridState'
            }
        });
    }
}
```

Multiple components can bind to the same ViewManagerModel. Hoist components that support
`persistWith` use a preconfigured default path, so you only need to set `path` explicitly when
persisting multiple instances of the same type of model within a single VMM:

```typescript
const vmModel = viewManagers.portfolioGridView;

// Different model types use their own default paths ('grid', 'filterChooser', etc.)
this.gridModel = new GridModel({
    persistWith: {viewManagerModel: vmModel}           // path defaults to 'grid'
});
this.filterChooserModel = new FilterChooserModel({
    persistWith: {viewManagerModel: vmModel}           // path defaults to 'filterChooser'
});

// Two grids in the same view - need explicit paths to distinguish
this.portfolioGridModel = new GridModel({
    persistWith: {viewManagerModel: vmModel, path: 'portfolioGrid'}
});
this.ordersGridModel = new GridModel({
    persistWith: {viewManagerModel: vmModel, path: 'ordersGrid'}
});
```

### Working with Views

Most applications interact with ViewManagerModel indirectly - via `persistWith` bindings and the
built-in ViewManager UI component. The API below is available for building custom extensions or
programmatic view management, but is not commonly needed.

```typescript
const vmModel = viewManagers.portfolioGridView;

// Get current view
vmModel.view;           // View instance
vmModel.view.name;      // "My Portfolio View"
vmModel.view.isOwned;   // true

// Check for pending changes
vmModel.isValueDirty;   // Has unsaved changes?
vmModel.isViewSavable;  // Can current view be saved?

// Switch views
await vmModel.selectViewAsync('tokenXYZ');
await vmModel.selectViewAsync(viewInfo);

// Save current changes
await vmModel.saveAsync();

// Create new view
await vmModel.saveAsAsync({
    name: 'My New View',
    description: 'Custom grid layout',
    group: 'Reports',
    isShared: false,
    isGlobal: false,
    value: vmModel.getValue()
});

// Discard pending changes
await vmModel.resetAsync();

// Delete views
await vmModel.deleteViewsAsync([viewInfo1, viewInfo2]);
```

### Showing Unsaved Changes

On desktop, the ViewManager menu can offer a "Show Changes..." item. It opens a
[`JsonDiff`](../jsondiff/README.md) that compares the saved value of the view with its current
value. The user sees what changed before they save or revert it. The menu disables the item while
the view has no unsaved changes.

The user can resize the dialog, move it by its title bar, or maximize it to compare a large view. It
keeps its size and position until the `ViewManager` unmounts.

The in-code default view holds no saved state. A change to that view shows as added state, not as
a change to one property.

The item is off by default. The dialog shows the raw JSON state of the view, which means more to
admins and technical users than to most business users. Set `enableShowChanges` to offer it, with a
role check to limit it to those users. An app that creates its models together can share the setting:

```typescript
async initAsync(ctx: InitContext) {
    const conf = {enableShowChanges: XH.getUser().hasRole('VIEW_ADMIN')};

    this.portfolioGridView = await ViewManagerModel.createAsync(
        {type: 'portfolioGridView', ...conf},
        ctx
    );
    this.tradeBlotterView = await ViewManagerModel.createAsync(
        {type: 'tradeBlotterView', ...conf},
        ctx
    );
}
```

The model reads the config once, when the app creates it.

### Sharing and Visibility

Views support three ownership/visibility levels. The `enableSharing` and `enableGlobal` flags
control whether users can create and manage shared and global views.

**Private views** (`isOwned: true, isShared: false`) - Owned by a user, visible only to them.
This is the default when a user creates a new view.

**Shared views** (`isOwned: true, isShared: true`) - Owned by a user who has opted to make them
discoverable by other users. Other users can find and select shared views via the management
dialog, but shared views do not appear on other users' menus by default - users must explicitly
pin them for quick access. Only the owner can edit a shared view. Set `enableSharing: false` to
stop users from sharing and managing shared views. Existing shared views still load, and pinned
ones still show in the menu.

**Global views** (`isGlobal: true, owner: null`) - Not owned by any user and visible to all.
Global views are typically curated by administrators and represent canonical/standard
configurations. They appear pinned on all users' menus by default (users can unpin them). Set
`enableGlobal: false` to stop users from creating and managing global views. Existing global views
still load, and pinned ones still show in the menu.

The server decides who can create or edit global views. Hoist Core enforces this in
`JsonBlobService`, using roles from the `xhJsonBlobConfig.globalWriteRoles` soft config. The config
is keyed by view `type`, with `*` as the fallback, and defaults to `HOIST_ADMIN` only. A type's
list replaces the `*` list. In this example, add `HOIST_ADMIN` to the `portfolioGridView` list to
keep admin access:

```json
{
  "globalWriteRoles": {
    "portfolioGridView": ["MANAGE_GRID_VIEWS"],
    "*": ["HOIST_ADMIN"]
  }
}
```

The server returns its answer for the current user with the model's views, and
`ViewManagerModel.manageGlobal` reflects it - apps don't need to repeat the role on the client. The
`manageGlobal` config can only restrict: set it to `false` to hide global view management on a
particular model. That's mainly useful when several models share a `type`, since the server applies
one role list per type.

See the
[hoist-core JsonBlob documentation](https://github.com/xh/hoist-core/blob/develop/docs/jsonblob.md#configuration)
for the full server-side access rules.

```typescript
const vmModel = await ViewManagerModel.createAsync({
    type: 'portfolioGridView',
    globalDisplayName: 'Acme Corp'  // Customizable label (default "global")
});

// Access views by category
vmModel.ownedViews;     // Views owned by current user
vmModel.sharedViews;    // Views shared *with* current user (not owned by them)
vmModel.globalViews;    // Global views
vmModel.pinnedViews;    // All views in user's pinned list
vmModel.views;          // All available views
```

### Pinning

Pinning controls which views appear directly in the ViewManager menu for quick access. Views
that are not pinned can still be selected via the management dialog.

Default pinning behavior depends on the view type:
- **Global views** - pinned by default for all users
- **Owned views** - pinned by default for the owner
- **Shared views** (from other users) - *not* pinned by default, must be explicitly pinned

Users can override the default pinning for any view:

```typescript
// Pin/unpin a view
vmModel.userPin(viewInfo);
vmModel.userUnpin(viewInfo);

// Check pin state
viewInfo.isPinned;       // Effective pinned state (user preference or default)
viewInfo.isUserPinned;   // User's explicit preference, or undefined if using default
```

### Auto-Save

When enabled, changes to owned views are automatically saved after a debounce period:

```typescript
// User preference for auto-save (opt-in per user)
vmModel.autoSave;           // boolean
vmModel.autoSave = true;

// Check if current view can be auto-saved
vmModel.isViewAutoSavable;  // Owned + autoSave enabled + not impersonating
vmModel.autoSaveUnavailableReason;  // Explanation if not available
```

Auto-save only applies to the user's own views - global and shared views from other users
cannot be auto-saved.

### TaskObservers

For masking UI during view operations:

```typescript
// Link to mask during view switches
mask({bind: vmModel.selectTask})

// Link to mask during saves
mask({bind: vmModel.saveTask})

// Check any loading state
vmModel.isLoading;
```

## View

A named bundle of persisted state.

### View Properties

| Property | Type | Description |
|----------|------|-------------|
| `name` | `string` | Display name |
| `description` | `string` | Optional description |
| `group` | `string` | Optional grouping category |
| `token` | `string` | Unique identifier (null for default) |
| `value` | `Partial<T>` | Persisted component state |
| `isDefault` | `boolean` | Is this the in-code default? |
| `isOwned` | `boolean` | Owned by current user? |
| `isShared` | `boolean` | Shared with other users? |
| `isGlobal` | `boolean` | Global (admin-managed)? |
| `lastUpdated` | `number` | Last update timestamp |

### Default View

The "default" view is a special view that represents the in-code initial state of all bound
components. Unlike saved views, it is not persisted as data anywhere - it is derived from the
code-defined defaults of the bound models (e.g., a GridModel's initial column configuration).
It has no `token` and no `info`.

The default view is enabled via `enableDefault: true` (the default) and appears as an option in
the ViewManager menu, labeled with `defaultDisplayName` (default "Default") + `typeDisplayName`.

```typescript
vmModel.view.isDefault;  // true when on the in-code default
vmModel.view.token;      // null for the default view
```

**Disabling the default view** (`enableDefault: false`) is useful when you want all users to
always work from a saved view definition. This means the default view configuration can be
updated by saving a new version - no software release is required. When the default view is
disabled, you **must** provide an `initialViewSpec` function, and at least one global view
should exist to provide an initial selection for new users:

```typescript
const vmModel = await ViewManagerModel.createAsync({
    type: 'portfolioGridView',
    enableDefault: false,
    initialViewSpec: views => {
        return views.find(v => v.isGlobal && v.name === 'Standard') ??
               views.find(v => v.isGlobal) ??
               views[0];
    }
});
```

## ViewInfo

Metadata about a saved view (excluding the actual value).

### ViewInfo Properties

| Property | Type | Description |
|----------|------|-------------|
| `token` | `string` | Unique identifier |
| `type` | `string` | View type discriminator |
| `name` | `string` | Display name |
| `description` | `string` | Optional description |
| `owner` | `string` | Username of owner (null for global) |
| `group` | `string` | Optional grouping category |
| `isGlobal` | `boolean` | Global (no owner)? |
| `isShared` | `boolean` | Shared by owner? |
| `isOwned` | `boolean` | Owned by current user? |
| `isEditable` | `boolean` | Can current user edit? |
| `isPinned` | `boolean` | In user's pinned list? |
| `dateCreated` | `number` | Creation timestamp |
| `lastUpdated` | `number` | Last update timestamp |
| `lastUpdatedBy` | `string` | Username of last updater |

## Common Patterns

### Create Multiple View Managers

```typescript
// viewManagers.ts
class ViewManagers {
    portfolioGridView: ViewManagerModel;
    portfolioDashboard: ViewManagerModel;

    async initAsync(ctx: InitContext) {
        [this.portfolioGridView, this.portfolioDashboard] = await Promise.all([
            ViewManagerModel.createAsync(
                {type: 'portfolioGridView'},
                ctx
            ),
            ViewManagerModel.createAsync(
                {
                    type: 'portfolioDashboard',
                    typeDisplayName: 'dashboard',
                    enableSharing: false
                },
                ctx
            )
        ]);
    }
}

export const viewManagers = new ViewManagers();
```

### Create a View Manager for One Tab

If only one tab uses a VMM, you can create it in the `loadFn` of that tab's
[`content`](../tab/README.md#load-a-tabs-code-on-demand) instead of in
`AppModel.initAsync()`. Other users
then do not wait for it, and a failed load affects only that tab. The Admin Console's Activity tab
does this.

### Bind Grid State

```typescript
class PortfolioGridModel extends HoistModel {
    @managed gridModel: GridModel;

    constructor() {
        super();
        this.gridModel = new GridModel({
            columns: [...],
            sortBy: 'symbol',
            persistWith: {
                viewManagerModel: viewManagers.portfolioGridView,
                path: 'grid',
                persistColumns: true,
                persistSort: true,
                persistGrouping: true
            }
        });
    }
}
```

Note that columns added to the code after a view was saved are hidden by default when persisting
to a ViewManager, so that a software release does not add columns to views users have curated.
They remain available via the column chooser, and the in-code default view continues to show them.
See [Newly Added Columns](../../docs/persistence.md#newly-added-columns) to adjust this behavior
via `hideNewColumns`.

### React to View Changes

```typescript
class MyModelClass extends HoistModel {
    @computed
    get showGlobalViewBanner(): boolean {
        return viewManagers.portfolioGridView.view?.isGlobal;
    }
}
```

## Related Packages

- [`/core/`](../../core/README.md) - PersistenceProvider, ViewManagerProvider interfaces
- [`/svc/`](../../svc/README.md) - `JsonBlob` type. Hoist Core's `ViewService` stores views as
  JsonBlobs, via the `xhView` endpoints.
- [`/cmp/jsondiff/`](../jsondiff/README.md) - `JsonDiff`, which shows the unsaved changes to a view
- `/desktop/cmp/viewmanager/` - Desktop ViewManager UI component
