# Component Package

## Overview

The `/cmp/` package provides Hoist's cross-platform UI components - reusable building blocks that
work across both desktop and mobile applications. These components handle data display, user input,
layout, and interaction patterns while remaining platform-agnostic.

Components in `/cmp/` fall into two categories:
- **Complete components** - Ready-to-use in applications (Grid, Chart, DataView, TabContainer)
- **Base classes and models** - Extended by platform-specific implementations in `/desktop/` and
  `/mobile/` (form fields, input models, layout containers)

## Relationship to Platform Packages

```
/cmp/ (cross-platform)
├── Models, base classes, platform-agnostic logic
├── Used directly by apps OR wrapped by platform packages
│
├── /desktop/
│   ├── Extends /cmp/ components with mouse- and keyboard-oriented UI
│   ├── Adds desktop-specific inputs, panels, toolbars
│   └── Desktop app container and shell
│
└── /mobile/
    ├── Extends /cmp/ components with native, touch-styled elements
    ├── Adds mobile-specific inputs, navigator, panels
    └── Mobile app container and shell
```

**Example: Grid across platforms**

Both `GridModel` and the `Grid` component itself are fully cross-platform - applications import
and use them identically on desktop and mobile. The platform-specific packages provide *helper*
components built with platform-appropriate UI libraries:

- `/desktop/cmp/grid/` - Cell editors, column chooser dialog, filter UI
- `/mobile/cmp/grid/` - Full-screen column chooser dialog

The core grid functionality (sorting, grouping, selection, data binding) works the same everywhere.

## Component Conventions

### Element Factories

Hoist components are created via element factories rather than JSX. Each component exports both
a React component (PascalCase) and a factory function (camelCase):

```typescript
// Component definition exports both forms
export const [Grid, grid] = hoistCmp.withFactory<GridProps>({...});
export const [TabContainer, tabContainer] = hoistCmp.withFactory<TabContainerProps>({...});

// Application usage - factory style (preferred)
panel({
    title: 'Data View',
    children: [
        grid({model: gridModel}),
        tabContainer({model: tabModel})
    ]
})

// JSX also supported
<Panel title="Data View">
    <Grid model={gridModel} />
    <TabContainer model={tabModel} />
</Panel>
```

Factories accept a config object with `children`, or children directly as arguments. Use the
shortcut form when a call passes only children - see
[Choosing a Call Form](../docs/coding-conventions.md#choosing-an-element-factory-call-form).

For details on creating components with `hoistCmp.factory()` and `hoistCmp.withFactory()`,
see the [Core Package README](../core/README.md#element-factories).

### Model-Driven Architecture

Most complex components are paired with a `HoistModel` subclass that manages state and behavior:

| Component | Model | Purpose |
|-----------|-------|---------|
| Grid | GridModel | Data display, sorting, grouping, selection |
| Chart | ChartModel | Highcharts configuration and series data |
| DataView | DataViewModel | Custom item rendering with Grid features |
| TabContainer | TabContainerModel | Tab state and navigation |
| Form | FormModel | Form fields, validation, data binding |
| Card | CardModel | Bordered container, collapsibility, persistence |
| FormFieldSet | FormFieldSetModel | Grouped fields with aggregate validation |

Models are created in application code and passed to components via the `model` prop or
discovered automatically via context lookup (see [Core README](../core/README.md#model-specs-creates-vs-uses)):

```typescript
class MyPanelModel extends HoistModel {
    @managed gridModel = new GridModel({
        store: {fields: ['name', 'value']},
        columns: [{field: 'name'}, {field: 'value'}]
    });
}

// In component
grid({model: this.model.gridModel})
```

### Observable State and Reactive Rendering

Component models use MobX decorators to mark state as observable. Components created with
`hoistCmp` are automatically wrapped as MobX observers - when observable state accessed during
render changes, the component efficiently re-renders.

```typescript
// Model defines observable state
class MyComponentModel extends HoistModel {
    @observable accessor selectedId: string = null;
    @observableRef accessor data: MyData[] = [];

    @action
    setSelectedId(id: string) {
        this.selectedId = id;
    }
}

// Component reads observable state during render
const myComponent = hoistCmp.factory({
    render({model}) {
        const {selectedId, data} = model;
        return div(
            `Selected: ${selectedId}`,
            `Count: ${data.length}`
        );
    }
});
```

This reactive binding is automatic and efficient - MobX tracks which observables each component
accesses and triggers re-renders only when those specific values change. This eliminates manual
subscription management and optimizes rendering without requiring `React.memo` or similar
techniques.

## Sub-Package Catalog

### Data Display

| Sub-package | Description |
|-------------|-------------|
| `/grid/` | Primary data grid built on ag-Grid (sorting, grouping, filtering, editing, export). [See README](./grid/README.md) |
| `/dataview/` | Custom item rendering using Grid infrastructure |
| `/chart/` | Highcharts integration for data visualization. [See README](./chart/README.md) |
| `/treemap/` | Hierarchical treemap and split treemap visualizations. Needs the Highcharts `treemap` module, and `heatmap` or `coloraxis` for its colors |
| `/zoneGrid/` | Multi-zone grid layout for complex record displays |
| `/cubegrid/` | Cube View as a tree grid, with pivot paths as nested column groups when pivoted. [See README](./cubegrid/README.md) |
| `/statcard/` | Tiles that call out key figures (StatCard), laid out in equal-width rows (StatCardStrip). A card in a desktop toolbar, app bar or panel header shows its title and value on the bar |
| `/sortablelist/` | Container users reorder by drag or keyboard, with caller-rendered items (SortableList). [See README](./sortablelist/README.md) |
| `/propertytable/` | Display-only list of labeled values (PropertyTable), such as the fields of a record in a detail panel. [See README](./propertytable/README.md) |
| `/sparkline/` | Small inline trend chart in plain SVG (Sparkline), for a stat card or a grid cell. [See README](./sparkline/README.md) |

### Layout and Containers

| Sub-package | Description |
|-------------|-------------|
| `/layout/` | Foundational flexbox containers (Box, VBox, HBox, Frame, Viewport) and Separator. [See README](./layout/README.md) |
| `/card/` | Bordered container for grouping content with optional header, intent styling, and collapsibility |
| `/asynccontent/` | Component that renders the result of an async function, to load code, run setup or fetch details first (AsyncContent). [See the Tab README](./tab/README.md#load-a-tabs-code-on-demand) |

### Forms and Input

| Sub-package | Description |
|-------------|-------------|
| `/form/` | Form container, field models, and FormFieldSet for grouped validation. [See README](./form/README.md) |
| `/input/` | Inputs shared by desktop and mobile (TextInput, TextArea, NumberInput, SearchInput, Select, Checkbox, SwitchInput, RadioInput), plus the base input model and props. Platform-only inputs are in `desktop/cmp/input` and `mobile/cmp/input`. [See README](./input/README.md) |
| `/button/` | Buttons shared by desktop and mobile: Button, ButtonGroup, MenuButton, SplitButton and common app buttons such as RefreshButton. [See README](./button/README.md) |

### Navigation

| Sub-package | Description |
|-------------|-------------|
| `/tab/` | Tabbed interface container and models. [See README](./tab/README.md) |

### Data Filtering and Grouping

| Sub-package | Description |
|-------------|-------------|
| `/daterange/` | DateRangePickerModel for period selection - presets, relative lookbacks, months and years, custom ranges. [See README](./daterange/README.md) |
| `/filter/` | FilterChooserModel for building filter UIs |
| `/grouping/` | GroupingChooserModel for dimension selection |
| `/store/` | Store-related UI components (count label, filter field) |

### State Persistence

| Sub-package | Description |
|-------------|-------------|
| `/viewmanager/` | Save and restore named views of persisted state - grids, dashboards or other stateful components. [See README](./viewmanager/README.md) |

### Feedback and Status

| Sub-package | Description                                              |
|-------------|----------------------------------------------------------|
| `/badge/` | Badge component for counts and markers attached to other content         |
| `/callout/` | Short note set off within content, with an intent, icon and optional title (Callout). [See README](./callout/README.md) |
| `/chip/` | Compact label for a status, category or value - clickable, toggleable and removable (Chip). [See README](./chip/README.md) |
| `/loadingindicator/` | Loading state display in a compact and non-blocking form |
| `/mask/` | Overlay mask for blocking interactions                   |
| `/progressbar/` | Bar that shows a value against a maximum, or indeterminate progress (ProgressBar). [See README](./progressbar/README.md) |
| `/spinner/` | Loading spinner animations                               |
| `/text/` | Text of a named type - label, description, caption, code - and headings (Text, Heading). [See README](./text/README.md) |

### Utilities

| Sub-package | Description |
|-------------|-------------|
| `/ag-grid/` | AgGridModel wrapper for ag-Grid integration |
| `/clipboard/` | Copy text to the clipboard from a menu item (`clipboardMenuItem()`) |
| `/clock/` | Real-time clock display |
| `/dialog/` | Modal dialog over the app, for desktop and mobile (Dialog). [See README](./dialog/README.md) |
| `/drawer/` | Modal container docked to one side of the window, for menu blades and side panels (Drawer). [See README](./drawer/README.md) |
| `/error/` | Error boundary and error message display |
| `/markdown/` | Markdown rendering component |
| `/pdfviewer/` | PDF document viewer built on pdf.js. [See README](./pdfviewer/README.md) |
| `/pinpad/` | PIN entry interface |
| `/popover/` | Content that floats beside a target, opened by click or hover (Popover). [See README](./popover/README.md) |
| `/relativetimestamp/` | Human-readable relative time display |
| `/tooltip/` | Short label beside a target, shown on hover or keyboard focus (Tooltip). [See README](./tooltip/README.md) |
| `/websocket/` | WebSocket indicator component |

## Key Sub-Packages

### Grid (`/grid/`)

The primary component for tabular data. Wraps ag-Grid with a consistent API for sorting, grouping,
filtering, selection, inline editing, and export. Most data-intensive applications use Grid
extensively.

```typescript
import {grid, GridModel, date, number} from '@xh/hoist/cmp/grid';

// Model - typically created as a @managed property of a parent HoistModel
const gridModel = new GridModel({
    store: {fields: ['name', 'value', 'date']},
    columns: [
        {field: 'name', flex: 1},
        {field: 'value', ...number},
        {field: 'date', ...date}
    ],
    sortBy: 'name'
});

// Component - renders the grid, model found via context or passed explicitly
grid()                        // GridModel found via context lookup
grid({model: gridModel})      // Or pass model explicitly
```

See the [Grid README](./grid/README.md) for complete documentation.

### Chart (`/chart/`)

Highcharts integration for data visualization. ChartModel manages chart configuration and series
data, while the Chart component handles rendering.

```typescript
import {chart, ChartModel} from '@xh/hoist/cmp/chart';

const chartModel = new ChartModel({
    highchartsConfig: {
        chart: {type: 'line'},
        xAxis: {type: 'datetime'},
        yAxis: {title: {text: 'Value'}}
    }
});

chartModel.setSeries([{name: 'Series 1', data: [...]}]);
```

`TimeSeriesChartModel` draws values over time from a `Store`, from a short definition that is plain
JSON. See the [Chart README](./chart/README.md).

### Sparkline (`/sparkline/`)

A small inline trend chart in plain SVG, with no axes or labels, for a `StatCard` or a grid cell.
Use a `Chart` when the reader needs exact values. See the [Sparkline README](./sparkline/README.md).

### DataView (`/dataview/`)

Custom item rendering using Grid infrastructure. Useful when each record needs a custom visual
representation rather than tabular columns.

```typescript
import {dataView, DataViewModel} from '@xh/hoist/cmp/dataview';
import {div, img, span} from '@xh/hoist/cmp/layout';

const dataViewModel = new DataViewModel({
    store: {fields: ['title', 'description', 'thumbnail']},
    itemHeight: 80,
    renderer: (value, {record}) => div({
        className: 'my-card',
        children: [
            img({src: record.data.thumbnail}),
            span(record.data.title)
        ]
    })
});
```

### TabContainer (`/tab/`)

Tabbed interface for organizing content into switchable views. TabContainerModel manages tab
state while platform-specific components handle rendering.

```typescript
import {TabContainerModel} from '@xh/hoist/cmp/tab';

const tabModel = new TabContainerModel({
    tabs: [
        {id: 'overview', title: 'Overview', content: () => overviewPanel()},
        {id: 'details', title: 'Details', content: () => detailsPanel()},
        {id: 'history', title: 'History', content: () => historyPanel()}
    ]
});
```

See the [Tab README](./tab/README.md) for complete documentation.

### Card (`/card/`)

A bordered container for grouping related content with an optional inline header, intent-based
border/header coloring, and collapsible content. Built on an HTML `<fieldset>` and `<legend>` for
base styling. Children are arranged vertically in a flexbox container by default.

```typescript
import {card, CardModel} from '@xh/hoist/cmp/card';
import {Icon} from '@xh/hoist/icon';

// Simple static card - no model needed (created automatically)
card({
    title: 'User Details',
    icon: Icon.user(),
    children: [nameField(), emailField()]
})

// Collapsible card with persistence
const cardModel = new CardModel({
    collapsible: true,
    defaultCollapsed: false,
    renderMode: 'unmountOnHide',
    persistWith: {localStorageKey: 'detailsCard'}
});

card({
    model: cardModel,
    title: 'Details',
    children: [/* ... */]
})
```

CardModel supports `collapsible` state with configurable `renderMode` (`'always'`, `'lazy'`,
`'unmountOnHide'`) and optional persistence of collapsed state. Cards can display an `intent`
(`'primary'`, `'success'`, `'warning'`, `'danger'`) for colored borders and headers.

**FormFieldSet** (`/cmp/form/formfieldset/`) extends Card to group related `FormField` components,
displaying their aggregate validation state as intent-colored borders and tooltips. See the
[Form README](./form/README.md#formfieldset) for details.

### PropertyTable (`/propertytable/`)

A display-only list of labeled values, such as the fields of a record in a detail panel, laid out
in as many columns as the width allows. See the
[PropertyTable README](./propertytable/README.md).

### SortableList (`/sortablelist/`)

A container users reorder by dragging an item or with the keyboard. The caller renders each item;
the list supplies handles, the drop placeholder, auto-scrolling and screen reader announcements, and
reports each completed move once. See the [SortableList README](./sortablelist/README.md).

### Callout (`/callout/`)

A short note set off within a body of content, with an intent, its icon, an optional title and a
body. Use it for a caveat or a warning inside content, and a `Banner` for a status strip in panel
chrome. See the [Callout README](./callout/README.md).

### Chip (`/chip/`)

A compact label for a status, a category or a value, in filled, minimal or outlined style. It can be
clickable, a toggle, or removable. Use a `Badge` for a count attached to other content, and a
`Button` for a command. See the [Chip README](./chip/README.md).

### Dialog (`/dialog/`)

A modal dialog shown over the app with a backdrop, on desktop and mobile. Use it for forms and other
rich content. See the [Dialog README](./dialog/README.md).

### Drawer (`/drawer/`)

A modal container docked to one side of the window, on desktop and mobile. Use it for a menu blade
or a side panel, or set `inline` to dock it within one panel. See the
[Drawer README](./drawer/README.md).

### Popover (`/popover/`)

Content that floats beside a target element, opened by a click or hover on the target. Desktop
menus, pickers and choosers open in it. See the [Popover README](./popover/README.md).

### ProgressBar (`/progressbar/`)

A bar that shows a value against a maximum, with an optional target marker, or an animated fill
for work of unknown length. See the [ProgressBar README](./progressbar/README.md).

### Layout (`/layout/`)

Foundational flexbox containers for building layouts:

- **Box** - Base flex container
- **VBox** - Vertical (column) flex layout
- **HBox** - Horizontal (row) flex layout
- **Frame** - Box that flexes to fill available space (`flex: 'auto'`) with **HFrame/VFrame** variants
- **Viewport** - Full-screen container
- **Separator** - Rule between sections, with an optional label

```typescript
import {vframe, hbox} from '@xh/hoist/cmp/layout';

vframe({
    children: [
        hbox({children: [sidebar(), mainContent()]}),
        footer()
    ]
})
```

See the [Layout README](./layout/README.md) for complete documentation.

## Related Packages

- [`/core/`](../core/README.md) - HoistModel, hoistCmp factory, component infrastructure
- [`/data/`](../data/README.md) - Store, StoreRecord, Field - data layer used by Grid, DataView
- [`/desktop/`](../desktop/README.md) - Desktop platform components extending /cmp/
- [`/mobile/`](../mobile/README.md) - Mobile platform components extending /cmp/
