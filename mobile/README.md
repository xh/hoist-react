# Mobile Package

## Overview

The `/mobile/` package provides Hoist's mobile-specific UI components. They render native
elements, styled for touch, and extend the cross-platform foundation from `/cmp/` with gestures
and navigation patterns designed for mobile devices.

Mobile applications use components from both `/mobile/` and `/cmp/` - the mobile package adds
platform-specific wrappers, inputs, and navigation while leveraging shared models and logic from
the cross-platform package.

## Architecture

```
/mobile/
├── /appcontainer/    # Mobile app shell and lifecycle
│   ├── AppContainer  # Top-level app wrapper
│   ├── LoginPanel    # Authentication UI
│   ├── ImpersonationBar, VersionBar  # Chrome elements
│   ├── Dialogs (About, Feedback, Options)
│   └── /suspend/ (IdlePanel, SuspendPanel)
│
└── /cmp/             # Mobile-specific components
    ├── Input components (DateInput, ButtonGroupInput, CheckboxButton, SegmentedControl, Label)
    ├── Navigator (page-based navigation with pull-to-refresh)
    ├── Panel, DialogPanel, Header/AppBar, Toolbar
    ├── Buttons (mobile-only: NavigatorBack, ColChooser, ExpandCollapse, ExpandToLevel, ZoneMapper)
    ├── Form, Grouping
    └── Internal implementations of /cmp/ components (Tab, Grid column chooser, PinPad, etc.)
```

## Relationship to /cmp/

Mobile components extend cross-platform models and components:

| Cross-platform (`/cmp/`) | Mobile (`/mobile/cmp/`) |
|--------------------------|-------------------------|
| GridModel | `Grid` from `/cmp/grid/`, with the mobile column chooser and selection disabled by default |
| TabContainerModel | TabContainer with a tab switcher docked top or bottom |
| FormModel, FieldModel | FormField with mobile inputs |
| Store, StoreFilterField | StoreFilterField renders a TextInput that filters as you type |
| Button, ButtonGroup, MenuButton, SplitButton, RefreshButton and other preconfigured buttons | Shared as-is - see [`/cmp/button/`](../cmp/button/README.md) |

**Example:** Mobile apps use the cross-platform `Grid` and `GridModel` from `/cmp/grid/`. On
mobile, Grid disables selection by default and uses the mobile column chooser.

## AppContainer

The mobile `AppContainer` is the top-level wrapper for mobile Hoist applications. It is imported
and passed as `containerClass` to `XH.renderApp()`, which handles React rendering internally:

```typescript
import {XH} from '@xh/hoist/core';
import {AppContainer} from '@xh/hoist/mobile/appcontainer';
import {AppComponent} from '../mobile/AppComponent';
import {AppModel} from '../mobile/AppModel';

XH.renderApp({
    componentClass: AppComponent,
    modelClass: AppModel,
    containerClass: AppContainer,
    isMobileApp: true,
    checkAccess: 'APP_READER'
});
```

Nearly all mobile applications use the default `AppContainer` shipped with Hoist — custom
containers are the rare exception.

**AppContainer provides:**
- Application lifecycle management (authentication, initialization)
- Impersonation bar (for admin users)
- Version bar footer
- App-wide load mask
- Exception dialog
- Toast and message support
- Idle detection and app suspension (IdlePanel, SuspendPanel)

## Component Sub-Packages

### Navigator (`/cmp/navigator/`)

Route-based page navigation for mobile apps with animated transitions:

```typescript
import {navigator, NavigatorModel} from '@xh/hoist/mobile/cmp/navigator';

const navModel = new NavigatorModel({
    pages: [
        {id: 'home', content: () => homePage()},
        {id: 'detail', content: () => detailPage()},
        {id: 'settings', content: () => settingsPage()}
    ],
    track: true,
    pullDownToRefresh: true,
    transitionMs: 500  // default
});

navigator({model: navModel})
```

**NavigatorModel config:**
- `pages` - Array of `PageConfig` objects defining available pages
- `track` - Enable page view tracking via `TrackService`
- `pullDownToRefresh` - Enable pull-down gesture to trigger page refresh
- `transitionMs` - Transition animation duration (default 500ms)
- `renderMode` / `refreshMode` - Default strategies for all pages (overridable per-page)

**NavigatorModel properties:**
- `activePage` - The currently displayed `PageModel`
- `activePageId` - ID of the current page
- `stack` - Observable array of `PageModel` instances representing the navigation stack

**Navigation** is route-based, driven by Router5 routes and `XH.appendRoute()`:

```typescript
// Navigate forward by appending to the current route
XH.appendRoute('detail', {recordId: 123});

// Or navigate to an absolute route
XH.navigate('home.detail', {recordId: 123});

// Route parts are dot-separated page IDs that build a navigation stack:
// 'home'          → stack: [home]
// 'home.detail'   → stack: [home, detail]
```

**PageConfig** supports:
- `id` - Unique page ID, must match a configured Router5 route name
- `content` - Component to render
- `renderMode` / `refreshMode` - Per-page render/refresh strategy overrides
- `disableDirectLink` - Prevent deep-linking to this page in new sessions

The Navigator supports swipe-back gestures for backward navigation.

### Input Components (`/cmp/input/`)

Mobile form inputs with touch-optimized styling. `TextInput`, `TextArea`, `NumberInput`,
`SearchInput`, `Select`, `Checkbox`, `SwitchInput` and `RadioInput` are shared with desktop. Import them from
[`/cmp/input/`](../cmp/input/README.md). This package does not export them. In a mobile app the
text inputs fill a parent that stacks them, such as a FormField, and take their natural width in
a row, such as a toolbar. The controls draw larger.

| Component | Description |
|-----------|-------------|
| `TextInput` | Single-line text entry |
| `TextArea` | Multi-line text entry |
| `NumberInput` | Numeric input with a decimal keyboard |
| `DateInput` | Calendar picker (react-day-picker) shown in a modal dialog |
| `Select` | Selection from a dropdown list. Type-to-search is off by default, so a tap does not open the keyboard. A select with `queryFn` always accepts typed queries. Supports `enableFullscreen` for full-screen selection on small devices, and async `queryFn` for server-side filtering |
| `Checkbox` | Checkbox control |
| `CheckboxButton` | Button-style checkbox |
| `SwitchInput` | Toggle switch |
| `RadioInput` | Radio button group |
| `ButtonGroupInput` | Segmented button selection |
| `SearchInput` | `TextInput` preset with a search icon and clear button |
| `Label` | Form label |

```typescript
import {searchInput, select, textInput} from '@xh/hoist/cmp/input';

formField({
    field: 'name',
    children: textInput({placeholder: 'Enter name...'})
}),
formField({
    field: 'category',
    children: select({options: categories})
})

// Search input for filtering
searchInput({bind: 'searchQuery'})
```

### Panel (`/cmp/panel/`)

Mobile panel with header and toolbar support:

```typescript
import {panel} from '@xh/hoist/mobile/cmp/panel';

panel({
    title: 'User Details',
    icon: Icon.user(),
    headerItems: [refreshButton()],
    children: [userForm()],
    bbar: toolbar(saveButton()),
    scrollable: true,
    mask: 'onLoad'
})
```

Mobile panels also support the `banner` prop, with the same API as desktop - see
[Panel Banners](../desktop/cmp/panel/README.md#banners).

The package also provides `dialogPanel` — a panel variant rendered as a full-screen dialog overlay,
useful for detail views or modal editing workflows. Set `onClose` to let browser Back close it.
Without an `onClose`, Back does nothing while it is open.

### AppBar (`/cmp/header/`)

Page/panel header with title and action buttons:

```typescript
import {button} from '@xh/hoist/cmp/button';
import {Icon} from '@xh/hoist/icon';
import {appBar} from '@xh/hoist/mobile/cmp/header';

appBar({
    title: 'Dashboard',
    rightItems: [button({icon: Icon.add(), onClick: () => model.addOrder()})]
})
```

AppBar also provides built-in back, refresh, and app menu buttons that can be shown/hidden
via `hideBackButton`, `hideRefreshButton`, and `hideAppMenuButton` props. Use `backButtonProps`
to customize the back button.

### Button (`/cmp/button/`)

`Button`, `MenuButton`, `SplitButton`, `RefreshButton` and the other buttons used on both
platforms live in [`/cmp/button/`](../cmp/button/README.md). This package holds the mobile-only
buttons, such as `NavigatorBackButton` and the mobile grid buttons.

```typescript
import {button} from '@xh/hoist/cmp/button';

button({text: 'Save', onClick: save})
button({icon: Icon.menu(), minimal: true})
```

### Toolbar (`/cmp/toolbar/`)

Toolbar container for mobile actions:

```typescript
import {toolbar} from '@xh/hoist/mobile/cmp/toolbar';

toolbar(
    button({text: 'Cancel', onClick: cancel}),
    filler(),
    button({text: 'Save', intent: 'primary', onClick: save})
)
```

### Tab Container (`/cmp/tab/`)

Tabbed interface with a switcher of buttons docked above or below the content (`switcher:
{orientation: 'top' | 'bottom'}`, default `'bottom'`):

```typescript
import {tabContainer, TabContainerModel} from '@xh/hoist/cmp/tab';

const tabModel = new TabContainerModel({
    tabs: [
        {id: 'list', title: 'List', content: listPanel},
        {id: 'map', title: 'Map', content: mapPanel}
    ]
});

tabContainer({model: tabModel})
```

### Dialog

Mobile uses the cross-platform `Dialog` from `@xh/hoist/cmp/dialog`. See the
[Dialog README](../cmp/dialog/README.md). A common pattern is to render a single mobile `panel` as
its content, with buttons in the panel's `bbar`. Set `contentBoxProps: {padding: true}` to pad the
content, and `scrollable: true` when it can be tall. For alerts and confirmations, use
`XH.message()` and `XH.confirm()` instead. For a full-screen form, use `DialogPanel` from
`@xh/hoist/mobile/cmp/panel`.

```typescript
import {dialog} from '@xh/hoist/cmp/dialog';
import {panel} from '@xh/hoist/mobile/cmp/panel';

dialog({
    title: 'Rename',
    isOpen: model.isRenaming,
    onClose: () => model.cancelRename(),
    children: panel({
        contentBoxProps: {padding: true},
        children: textInput({bind: 'name'}),
        bbar: [
            filler(),
            button({text: 'Cancel', onClick: () => model.cancelRename()}),
            button({text: 'Save', intent: 'primary', onClick: () => model.saveRename()})
        ]
    })
})
```

### MenuButton

`MenuButton` is shared with desktop, in [`/cmp/button/`](../cmp/button/README.md). On mobile, it
opens its menu in a popover over a backdrop:

```typescript
import {menuButton} from '@xh/hoist/cmp/button';

menuButton({
    icon: Icon.ellipsisVertical(),
    menuItems: [
        {text: 'Edit', icon: Icon.edit(), actionFn: edit},
        {text: 'Delete', icon: Icon.delete(), actionFn: del}
    ]
})
```

Menu items are `MenuItemLike` objects with `text`, `icon`, and `actionFn` properties.

### Popover

Mobile uses the cross-platform `Popover` from `@xh/hoist/cmp/popover` - see the
[Popover README](../cmp/popover/README.md#on-mobile).

```typescript
import {popover} from '@xh/hoist/cmp/popover';

popover({
    children: button({icon: Icon.info()}),
    content: detailCard(),
    position: 'auto'
})
```

### Other Mobile Components

| Sub-package | Description |
|-------------|-------------|
| `/appOption/` | App-wide configuration options (theme, sizing mode, auto-refresh) |
| `/button/grid/` | Mobile grid buttons: `colChooserButton`, `expandCollapseButton`, `expandToLevelButton`. `colAutosizeButton` and `expandCycleButton` are shared, in `/cmp/button/` |
| `/button/zoneGrid/` | `zoneMapperButton` for ZoneGrid column configuration |
| `/form/` | FormField wrapper for mobile inputs |
| `/grouping/` | Grouping chooser UI |

The mobile `/error/`, `/grid/`, `/menu/`, `/pdfviewer/`, `/pinpad/`, `/store/` and `/zoneGrid/`
folders hold internal implementations only. Apps reach them through the cross-platform components
in `/cmp/`.

## Platform Differences

### Selection Behavior

Grid selection is **disabled by default** on mobile (vs single-select on desktop):

```typescript
// Desktop default: selModel: 'single'
// Mobile default: selModel: 'disabled'

// To enable selection on mobile
const gridModel = new GridModel({
    selModel: 'single',  // or 'multiple'
    ...
});
```

### Navigation Patterns

Desktop apps typically use side navigation or top tabs. Mobile apps often use:
- **Navigator** - Stack-based page navigation with back gestures
- **TabContainer** - Bottom tabs for primary navigation
- Combination of both

```typescript
// Common mobile pattern: tabs with navigator per tab
const appModel = new TabContainerModel({
    tabs: [
        {id: 'home', title: 'Home', icon: Icon.home(), content: homeNavigator},
        {id: 'search', title: 'Search', icon: Icon.search(), content: searchNavigator},
        {id: 'profile', title: 'Profile', icon: Icon.user(), content: profileNavigator}
    ]
});
```

### Touch Considerations

- Larger touch targets for buttons and interactive elements
- Swipe gestures for navigation and dismissal
- Pull-to-refresh patterns
- Native-feeling momentum scrolling

## Common Patterns

### Building a Mobile Page

```typescript
import {panel} from '@xh/hoist/mobile/cmp/panel';
import {toolbar} from '@xh/hoist/mobile/cmp/toolbar';
import {button} from '@xh/hoist/cmp/button';
import {searchInput} from '@xh/hoist/cmp/input';
import {grid} from '@xh/hoist/cmp/grid';

const userListPage = hoistCmp.factory({
    model: uses(UserListModel),

    render({model}) {
        return panel({
            title: 'Users',
            headerItems: [
                button({icon: Icon.add(), onClick: () => model.addUser()})
            ],
            children: [
                searchInput({
                    bind: 'searchQuery',
                    placeholder: 'Search users...'
                }),
                grid({model: model.gridModel})
            ]
        });
    }
});
```

### Navigator with Detail Pages

```typescript
class AppModel extends HoistModel {
    @managed navModel = new NavigatorModel({
        pages: [
            {id: 'list', content: () => listPage({model: this})},
            {id: 'detail', content: () => detailPage()}
        ]
    });

    showDetail(recordId: string) {
        // Navigate via route - builds stack [list, detail]
        XH.navigate('list.detail', {recordId});
    }
}
```

### Form with Mobile Inputs

```typescript
import {form, formFieldSet} from '@xh/hoist/cmp/form';
import {formField} from '@xh/hoist/mobile/cmp/form';
import {numberInput, select, switchInput, textInput} from '@xh/hoist/cmp/input';

form({
    model: formModel,
    children: [
        formFieldSet({
            title: 'Basic Info',
            modelConfig: {collapsible: true},
            children: [
                formField({field: 'name', children: textInput({enableClear: true})}),
                formField({
                    field: 'customer',
                    children: select({
                        enableFullscreen: true,
                        queryFn: q => model.queryCustomersAsync(q)
                    })
                }),
                formField({field: 'active', children: switchInput()})
            ]
        }),
        formFieldSet({
            title: 'Financials',
            children: [
                formField({
                    field: 'salary',
                    children: numberInput({displayWithCommas: true})
                })
            ]
        })
    ]
})
```

## Common Pitfalls

### Importing desktop components in a mobile app

Mobile apps should import platform-specific components from `@xh/hoist/mobile/` and shared models
from `@xh/hoist/cmp/`. Accidentally importing from `@xh/hoist/desktop/` will pull in desktop-only code, styles and
dependencies, and components that won't render correctly in a mobile context.

```typescript
// ✅ Do: Import cross-platform components from /cmp/ and mobile components from /mobile/
import {grid, GridModel} from '@xh/hoist/cmp/grid';
import {TabContainerModel} from '@xh/hoist/cmp/tab';
import {panel} from '@xh/hoist/mobile/cmp/panel';
import {dateInput} from '@xh/hoist/mobile/cmp/input';
import {formField} from '@xh/hoist/mobile/cmp/form';

// ❌ Don't: Import desktop components in a mobile app
import {panel} from '@xh/hoist/desktop/cmp/panel';
import {dateInput} from '@xh/hoist/desktop/cmp/input';
import {formField} from '@xh/hoist/desktop/cmp/form';
```

## Related Packages

- [`/appcontainer/`](../appcontainer/README.md) - Shared AppContainer models (messages, toasts, banners, theming, routing)
- [`/cmp/`](../cmp/README.md) - Cross-platform components and models
- [`/desktop/`](../desktop/README.md) - Desktop platform components
- [`/core/`](../core/README.md) - HoistModel, hoistCmp, XH singleton
