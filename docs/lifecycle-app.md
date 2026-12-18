# Application Lifecycle: Initialization

Every Hoist React application starts from an entry point file that calls `XH.renderApp()`. This
document explains how an app goes from that file to a running application. It covers entry points,
the `AppSpec` config, and the initialization sequence.

> This is Part 1 of the Lifecycle documentation, covering **application initialization**.
> Part 2, [Models, Services, and Load/Refresh](./lifecycle-models-and-services.md), covers
> the runtime lifecycles of models and services (`onLinked`, `doLoadAsync`, `initAsync`, etc.).

## The `apps/` Folder — Entry Points and Bundles

Each `.ts` or `.js` file in a project's `client-app/src/apps/` directory is the entry point for one
client app, except `*.spec.*` and `*.test.*` files, which the build skips. The build system
(`hoist-dev-utils`) reads this folder and creates a bundle for each entry point, with its own HTML
page. The filename sets the URL path, so `app.ts` is served at `/app/`.

A project's client apps are separate in the browser, but they are not separate deployments. They
share one codebase, one version, and one Hoist server. A single build produces all of the bundles,
and they deploy together. See [Build and Deploy](./build-and-deploy-app.md) for how nginx serves
them.

Common entry point files include:

| File | Purpose |
|------|---------|
| `app.ts` | Main desktop application |
| `admin.ts` | Hoist Admin Console |
| `mobile.ts` | Mobile variant of the application |

A project can define as many entry points as needed. Toolbox, for example, has one for each of its
standalone example apps.

## `XH.renderApp()`

Every entry point file calls `XH.renderApp()` to start a Hoist application, or its wrapper
[`XH.renderAdminApp()`](#xhrenderadminapp) to start the Admin Console. Both accept a config object
matching the `AppSpec` class shape.

### A Typical Entry Point

```typescript
import '../Bootstrap';

import {XH} from '@xh/hoist/core';
import {AppContainer} from '@xh/hoist/desktop/appcontainer';
import {AppComponent} from '../desktop/AppComponent';
import {AppModel} from '../desktop/AppModel';
import {AuthModel} from '../core/AuthModel';

XH.renderApp({
    clientAppCode: 'app',
    clientAppName: 'My App',
    componentClass: AppComponent,
    modelClass: AppModel,
    containerClass: AppContainer,
    authModelClass: AuthModel,
    isMobileApp: false,
    enableLogout: true,
    checkAccess: 'ACCESS_APP'
});
```

Five properties are required: `componentClass`, `modelClass`, `containerClass`, `isMobileApp`, and
`checkAccess`. They define the root component and model, the platform container, and the access
control rule. The remaining properties are optional and default to sensible values.

### AppSpec Properties

| Property | Required | Description |
|----------|----------|-------------|
| `componentClass` | Yes | Root `hoistCmp` for the application. Despite the name, functional components are expected. |
| `modelClass` | Yes | Root `HoistAppModel` class (reference to class, not an instance). |
| `containerClass` | Yes | Platform container. Import from `@xh/hoist/desktop/appcontainer` or `@xh/hoist/mobile/appcontainer`. Nearly all apps use the default `AppContainer` shipped with Hoist. |
| `isMobileApp` | Yes | `true` for mobile apps, `false` for desktop. |
| `checkAccess` | Yes | A role string (for example `'ACCESS_APP'`) or a function `(user) => boolean \| {hasAccess, message}`. |
| `clientAppCode` | No | Short code identifying this client app. Defaults to the Rsbuild config `appCode`. |
| `clientAppName` | No | Display name for this client app. Defaults to the Rsbuild config `appName`. |
| `authModelClass` | No | Custom `HoistAuthModel` subclass for OAuth or other auth flows. Defaults to `HoistAuthModel`, which suits only transparent SSO like NTLM or the built-in login form. |
| `enableLoginForm` | No | `true` to show a login form when not authenticated. Default `false`, as most apps use OAuth/SSO. |

`AppSpec` also has options for logout, custom login and lockout content, WebSockets, XSS protection,
and more. See `core/AppSpec.ts` for the full list with detailed doc comments.

## What Happens When `renderApp()` Is Called

`XH.renderApp()` delegates to `AppContainerModel.renderApp()`, which does the following:

### 1. Clear the Preload Spinner

The HTML page displays a loading spinner while JavaScript bundles download. `renderApp()` hides it.

### 2. Create the AppSpec

If the config object is not already an `AppSpec` instance, Hoist creates one from it. The `AppSpec`
constructor throws if a required property is missing.

### 3. Render the Container

Hoist creates a React root on the `#xh-root` DOM element. It then renders the `containerClass`
(typically `AppContainer`) with the `AppContainerModel` as its model.

### 4. AppContainer Mounts and Triggers `initAsync()`

When the container component mounts, it calls `AppContainerModel.initAsync()`, which drives the
application through a series of states:

```
PRE_AUTH → AUTHENTICATING → INITIALIZING_HOIST → INITIALIZING_APP → RUNNING
```

Each state transition is observable, and the `AppContainer` component renders the UI for the current
state:

- A loading mask during initialization
- A login panel, if required
- A lockout panel, if the user is denied access
- The full application, once running
- A suspended panel, if the app is suspended

### The Initialization Sequence in Detail

**PRE_AUTH** - Entry state. Hoist installs the services it needs to trace the load and to make
server requests. It also adds CSS classes to `document.body` for platform-specific styling, such as
`xh-app` and either `xh-standard` or `xh-mobile`.

**AUTHENTICATING** - Hoist creates the `AuthModel` and calls `completeAuthAsync()`. OAuth-based apps
override this method to run their login flow. See [Authentication](./authentication.md). If the
method returns no user, the next step depends on `enableLoginForm`:

- If `true`, the app transitions to `LOGIN_REQUIRED`. Initialization resumes after the user logs in.
- If `false`, the app transitions to `LOAD_FAILED`.

Once the user is authenticated, Hoist installs `IdentityService` and runs `checkAccess`. If access
is denied, the app transitions to `ACCESS_DENIED` and stops.

**INITIALIZING_HOIST** - Hoist installs its built-in services in phases, so that later services can
use earlier ones. Local storage comes first, then environment, configs, and preferences, then
activity tracking, then all others. Hoist then initializes its internal models, such as those for
theme and sizing. All built-in services are ready before any app code in the next state runs. See
`AppContainerModel.completeInitAsync()` for the exact order.

**INITIALIZING_APP** - Hoist creates the application's `HoistAppModel` from the `modelClass` in the
AppSpec and calls its `initAsync()` method. Applications do their own startup work there, such as
installing app services and loading initial data. Hoist then starts the router with the routes
returned by the model's `getRoutes()` method.

**RUNNING** - The app is fully initialized. The `AppContainer` renders the application's root
`componentClass` within the standard app chrome, such as the impersonation bar, banners, version
bar, and load mask.

### Off-Sequence States

The app leaves the main sequence when it enters one of these states. `LOGIN_REQUIRED` is the only
one that returns to it.

| State | Trigger |
|-------|---------|
| `LOGIN_REQUIRED` | User not authenticated and `enableLoginForm: true` |
| `ACCESS_DENIED` | `checkAccess` returned `false` / user lacks required role |
| `LOAD_FAILED` | An exception during initialization, or user not authenticated and `enableLoginForm: false` |
| `SUSPENDED` | App suspended due to idle timeout, a forced suspension from the server, or a required app update. Apps can also call `XH.suspendApp()`, for example when auth expires. |

See `core/types/AppState.ts` for the full state enumeration.

## `XH.renderAdminApp()`

`renderAdminApp()` is a convenience wrapper for projects that include the Hoist Admin Console. It
calls `renderApp()` with defaults for the admin app:

- `clientAppCode: 'admin'`
- `clientAppName: '${appName} Admin'`
- `isMobileApp: false`
- `checkAccess: 'HOIST_ADMIN_READER'`

A typical admin entry point:

```typescript
import '../Bootstrap';

import {XH} from '@xh/hoist/core';
import {AppComponent} from '@xh/hoist/admin/AppComponent';
import {AppModel} from '@xh/hoist/admin/AppModel';
import {AppContainer} from '@xh/hoist/desktop/appcontainer';
import {AuthModel} from '../core/AuthModel';

XH.renderAdminApp({
    componentClass: AppComponent,
    modelClass: AppModel,
    containerClass: AppContainer,
    authModelClass: AuthModel,
    enableLogout: true
});
```

`componentClass`, `containerClass`, and `modelClass` are still required. Hoist does not provide
defaults for them, because that would import admin-only code into non-admin bundles.

The admin `AppComponent` expects the admin `AppModel`. An app that customizes the Admin Console can
pass its own model class, but that class must extend `AppModel` from `@xh/hoist/admin/AppModel`.

## The Bootstrap File

Every entry point imports `../Bootstrap`. All of a project's client apps share this one file,
`client-app/src/Bootstrap.ts`. It holds their common setup code:

- **AG Grid and Highcharts registration** - Imports and registers the AG Grid modules and
  Highcharts chart modules used by the application, including any enterprise license keys.
- **Icon, format, and color registration** - Imports the app modules that register custom icons,
  formats, and colors with Hoist.
- **Service declarations** - Uses TypeScript interface merging to declare the application's custom
  services on `XHApi`, for typed access via `XH.myService`.
- **User type extensions** - Extends the `HoistUser` interface with app-specific properties.

Import this file first in each entry point, so that its setup runs before other app modules load.

### Import `@xh/hoist/core` First

Within `Bootstrap.ts`, import `@xh/hoist/core` before any other Hoist module, including app modules
that import Hoist themselves. Hoist's packages import each other in cycles that resolve only when
`core` loads first. If a package such as `@xh/hoist/icon` loads before it, the app crashes at
startup with an error such as `TypeError: span is not a function`. Typecheck, lint and app-level
cycle checks do not catch this, because the cycles are inside Hoist.

```typescript
// Bootstrap.ts
import {XH} from '@xh/hoist/core'; // First Hoist import
import {installAgGrid} from '@xh/hoist/kit/ag-grid';
// ...
import './core/Icons'; // App modules that import Hoist come after core
```

## Key Source Files

| File | Contents |
|------|----------|
| `core/AppSpec.ts` | `AppSpec` class definition with all property docs |
| `core/XH.ts` | `renderApp()` and `renderAdminApp()` methods |
| `appcontainer/AppContainerModel.ts` | `renderApp()` implementation, `initAsync()`, `completeInitAsync()` |
| `core/types/AppState.ts` | `AppState` enumeration |
| `desktop/appcontainer/AppContainer.ts` | Desktop `AppContainer` component |
| `mobile/appcontainer/AppContainer.ts` | Mobile `AppContainer` component |
