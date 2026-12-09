# Kit

> **Status: DRAFT** — This document is awaiting review by an XH developer. Content may be
> incomplete or inaccurate. Do not remove this banner until a human reviewer approves the doc.

The `/kit/` package provides centralized wrappers for all third-party UI and charting libraries
used by Hoist. It serves two purposes:

1. **Install-at-bootstrap libraries** — ag-Grid and Highcharts are provided by applications at
   runtime (since apps must supply their own licensed versions). Kit provides `installAgGrid()` and
   `installHighcharts()` functions that applications call during bootstrap to register these
   libraries with Hoist, along with version constraints to ensure compatibility.

2. **Re-exported component libraries** — react-select, GoldenLayout, and several
   other UI libraries are imported by Kit, wrapped as needed (with element factories, prop
   stripping, transition disabling, etc.), and re-exported for use by Hoist's own components. Apps
   typically do not import from Kit directly — they use Hoist's higher-level component wrappers
   in `/desktop/`, `/mobile/`, and `/cmp/`.

## Architecture

```
kit/
├── ag-grid/              # ag-Grid install function + type re-exports
├── dnd-kit/              # dnd-kit provider and hooks, with Hoist's drag defaults
├── floating-ui/          # Element factories for Floating UI components
├── golden-layout/        # GoldenLayout v1.5.9 with React 18 patches
├── highcharts/           # Highcharts install function with default config
├── pdfjs/                # Lazy loader for pdf.js (optional peer dependency)
├── react-day-picker/     # Calendar for desktop and mobile DateInput, with shared theme
├── react-dropzone/       # File drop zone re-export
├── react-grid-layout/    # Grid layout re-exports with element factories and its stylesheet
├── react-markdown/       # Markdown renderer re-export
├── react-select/         # Select variants (async, creatable, windowed)
└── swiper/               # Touch slider re-export for mobile
```

## Installation Libraries

These libraries must be installed by the application during bootstrap, since they require
app-provided licensed versions.

### ag-Grid

Hoist's grid system (`GridModel` / `Grid` component) is built on ag-Grid. Applications provide
their own ag-Grid package (community or enterprise) via `installAgGrid()`:

```typescript
// In Bootstrap.ts
import {installAgGrid} from '@xh/hoist/kit/ag-grid';
import {AgGridReact} from 'ag-grid-react';
import {version} from 'ag-grid-community/package.json';

installAgGrid(AgGridReact, version);
```

**Version constraints:** Hoist requires ag-Grid **36.3.0 – 36.\*.\***. Attempting to install an
out-of-range version will log an error and leave ag-Grid unavailable.

Kit also re-exports key ag-Grid types (e.g. `GridOptions`, `GridApi`, `ColDef`) and select hooks
(e.g. `useGridCellEditor`) so that Hoist's internal grid implementation can reference them without
directly depending on the ag-Grid package.

### Highcharts

Hoist's charting system (`ChartModel` / `Chart` component) is built on Highcharts. Applications
provide their own Highcharts instance:

```typescript
// In Bootstrap.ts
import {installHighcharts} from '@xh/hoist/kit/highcharts';
import Highcharts from 'highcharts/highstock';

installHighcharts(Highcharts);
```

**Version constraints:** Hoist requires Highcharts **12.4.0 – 12.\*.\***.

On installation, Kit applies default Highcharts options:
- Comma thousands separator
- Numeric symbols: `k`, `m`, `b`, `t` (replaces SI `G` for billions)

## UI Component Libraries

These libraries are imported and wrapped by Kit for use by Hoist's component packages. Applications
should generally import Hoist components (from `/desktop/`, `/mobile/`, or `/cmp/`) rather than
these Kit wrappers directly.

### react-select

[react-select](https://react-select.com/) powers Hoist's `Select` input component. Kit re-exports
four variants with element factories:

| Export | Description |
|--------|-------------|
| `reactSelect` | Standard select |
| `reactCreatableSelect` | Allows creating new options |
| `reactAsyncSelect` | Loads options asynchronously |
| `reactAsyncCreatableSelect` | Async + creatable combined |

### GoldenLayout

[GoldenLayout](http://golden-layout.com/) (v1.5.9) powers Hoist's `DashContainerModel` — the
tabbed, draggable, resizable dashboard layout. This is the most heavily patched library in Kit,
with several patches applied directly to GoldenLayout's internal classes:

- **React 18 support** — `ReactComponentHandler._render()` is patched to use `createRoot()` instead
  of the legacy `ReactDOM.render()`, and `_destroy()` uses `root.unmount()`
- **Functional component support** — `_getReactComponent()` is patched to pass through props
  (including a unique `id`, `viewState`, and GoldenLayout container/event hub references) instead
  of relying on class component lifecycle methods
- **Touch drag improvements** — `DragListener` is patched to handle touch events correctly,
  including longer hold-to-drag delays and context menu triggering on shorter holds
- **Root drop zone fix** — Patches `_$createRootItemAreas` to account for non-zero viewport offsets
- **jQuery touchmove** — Configures non-passive touchmove handlers to prevent errors

### Other Libraries

| Library | Kit Sub-package | Used By | Purpose |
|---------|-----------------|---------|---------|
| pdf.js (`pdfjs-dist`) | `pdfjs/` | PdfViewer | Loaded on first use. Optional peer - apps add it to opt in. See [`/cmp/pdfviewer/`](../cmp/pdfviewer/README.md) |
| dnd-kit (`@dnd-kit/react`, `@dnd-kit/dom`) | `dnd-kit/` | SortableList, DynamicTabSwitcher, GroupingChooser, mobile ColChooser | `dragDropProvider`, with Hoist's sensors and plugins by default, `useSortable`, and helpers such as `DND_TRANSITION`, `moveItem` and `stopDragKeys`. Prefer `SortableList` - see [`/cmp/sortablelist/`](../cmp/sortablelist/README.md) |
| react-day-picker | `react-day-picker/` | Desktop and mobile DateInput | `DayPicker` calendar (v10) and the stylesheet that themes it for both platforms |
| react-dropzone | `react-dropzone/` | FileChooser | File drop zone via `Dropzone` component |
| react-grid-layout | `react-grid-layout/` | DashCanvas | Draggable, resizable grid via `ReactGridLayout`, with `GridBackground` and the compactors |
| react-markdown | `react-markdown/` | Markdown display | `ReactMarkdown` component for rendering markdown content |
| Swiper | `swiper/` | Mobile TabContainer | Touch slider with creative effect for swipeable tabs |

## Usage Patterns

### Bootstrap Setup

A typical application's `Bootstrap.ts` calls the installation functions early in setup:

```typescript
import {installAgGrid} from '@xh/hoist/kit/ag-grid';
import {installHighcharts} from '@xh/hoist/kit/highcharts';
import {AgGridReact} from 'ag-grid-react';
import Highcharts from 'highcharts/highstock';

installAgGrid(AgGridReact, '36.3.0');
installHighcharts(Highcharts);
```

### Importing from Kit (Internal Use)

Hoist's own component packages import from Kit. Application code should almost never need to:

```typescript
// ✅ Do: Import Hoist's component wrappers
import {select} from '@xh/hoist/cmp/input';

// ❌ Don't: Import from Kit directly in application code
import {reactSelect} from '@xh/hoist/kit/react-select';
```

## Common Pitfalls

### Version Mismatch Errors

Both `installAgGrid()` and `installHighcharts()` enforce version ranges. If you see an error like
"This version of Hoist requires an ag-Grid version between X and Y," upgrade or downgrade the
library to match Hoist's required range.

### GoldenLayout jQuery Dependency

GoldenLayout v1.5.9 requires jQuery. Hoist includes jQuery as a dependency, but some bundler
configurations may need explicit resolution. See the [v80 upgrade notes](../docs/upgrade-notes/v80-upgrade-notes.md)
for jQuery resolution guidance.

## Related Packages

- [`/cmp/grid/`](../cmp/grid/README.md) — Grid system built on ag-Grid (installed via Kit)
- [`/desktop/cmp/dash/`](../desktop/cmp/dash/README.md) — Dashboard system built on GoldenLayout
  (imported via Kit)
- [`/desktop/`](../desktop/README.md) — Desktop components
- [`/mobile/`](../mobile/README.md) — Mobile components, built on native elements with no Kit library
