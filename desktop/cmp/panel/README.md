# Panel

| Section | Description |
|---------|-------------|
| [Overview](#overview) | Panel as the standard desktop container with toolbars and masks |
| [Basic Usage](#basic-usage) | Minimal panel examples with titles, icons, and toolbars |
| [Layout](#layout) | Internal vframe structure and content flow |
| [contentBoxProps](#contentboxprops) | Controlling the inner content frame (padding, flex, scroll) |
| [scrollable](#scrollable) | Vertical content scrolling with block layout |
| [Toolbars](#toolbars) | tbar/bbar, separators, compact mode, and overflow menus |
| [Panel + Grid Pattern](#panel--grid-pattern) | Common panel-wrapping-grid structure from real apps |
| [Mask](#mask) | Loading overlays with TaskObserver and onLoad binding |
| [Banners](#banners) | Info, warning, and error banners for state local to the panel |
| [Collapsing and Resizing](#collapsing-and-resizing) | PanelModel config for collapse, resize, and splitters |
| [collapsedTitle / collapsedIcon](#collapsedtitle--collapsedicon) | Identifying collapsed panels with custom titles and icons |
| [compactHeader](#compactheader) | Reduced-size headers for visual hierarchy |
| [headerItems](#headeritems) | Inline controls in the panel header |
| [headerIntent](#headerintent) | Intent-colored headers for major sections |
| [Persistence](#persistence) | Persisting collapsed state and size across sessions |
| [Modal Support](#modal-support) | Popping panel content into a near-full-screen dialog |
| [Configuration Reference](#configuration-reference) | Full Panel props and PanelModel config tables |
| [Common Pitfalls](#common-pitfalls) | mask: 'onLoad' requirements and collapsible panel tips |
| [Key Source Files](#key-source-files) | Source file locations for Panel and related components |

## Overview

Panel is the standard container for desktop Hoist application views. Nearly every screen in a Hoist
app is built from one or more Panels. Panel renders content in a vertical flexbox (`vframe`) with
optional header, top toolbar (`tbar`), bottom toolbar (`bbar`), banners, and mask overlay.

Panels also support collapsing, resizing, and popping out to a modal dialog — all configured via
`PanelModel` and persistable if so configured.

## Basic Usage

```typescript
import {panel} from '@xh/hoist/desktop/cmp/panel';

// Minimal panel with title and content
panel({
    title: 'User Details',
    icon: Icon.user(),
    children: userForm()
})

// Panel wrapping a grid with toolbars
panel({
    title: 'Orders',
    icon: Icon.list(),
    tbar: [refreshButton(), filler(), storeFilterField()],
    children: grid(),
    bbar: toolbar({compact: true, children: [filler(), colChooserButton(), exportButton()]})
})
```

## Layout

Panel's internal layout is a `vframe` (vertical flexbox). Content flows top-to-bottom:

```
┌──────────────────────────┐
│  Header (title + icon)   │
├──────────────────────────┤
│  tbar                    │
├──────────────────────────┤
│                          │
│  children                │  ← contentBoxProps targets this area
│                          │
├──────────────────────────┤
│  bbar                    │
└──────────────────────────┘
```

When no `width`, `height`, or `flex` is specified, Panel defaults to `flex: 'auto'`, allowing it to
fill available space within its parent container.

A panel that is collapsible, resizable, or shows a splitter ignores layout props such as `width`,
`height`, and `flex`. It sizes from its `PanelModel`: `defaultSize`, then the user's resize.

**Note:** Padding props (`padding`, `paddingTop`, etc.) are stripped from Panel. The header and
toolbars are designed to be flush with the panel edges — use `contentBoxProps` to apply padding to
the content area instead.

## contentBoxProps

The `contentBoxProps` prop provides direct control over the inner frame that wraps Panel's children.
This frame sits between the top and bottom toolbars and receives the CSS class
`xh-panel__content`. It uses `flexDirection: 'column'` by default, matching Panel's standard
vertical layout. The frame always has `flex: 'auto'`, which `contentBoxProps` cannot override. Its
`overflow: 'hidden'` comes from `box()` and can be overridden.

Use `contentBoxProps` to apply padding, change flex direction, enable scrolling, or add custom
classes — without introducing extra wrapper elements or CSS overrides. Pass `className` within
`contentBoxProps` to add custom CSS classes to the content frame — these are merged with the base
`xh-panel__content` class.

```typescript
// Padded content — toolbars remain flush with panel edges
panel({
    title: 'Details',
    contentBoxProps: {padding: true},
    children: detailForm()
})

// Horizontal content layout
panel({
    title: 'Comparison',
    contentBoxProps: {flexDirection: 'row', gap: 5},
    children: [leftPane(), rightPane()]
})

// Scrollable content (via contentBoxProps)
panel({
    title: 'Log',
    contentBoxProps: {overflow: 'auto'},
    children: logOutput()
})
```

This mirrors the `contentBoxProps` API available on `Card`.

## scrollable

The `scrollable` prop sets `display: 'block'` and `overflowY: 'auto'` on the content frame, keeping
the header and toolbars fixed while content scrolls vertically. Use it for flowing content such as
long forms. The block display means flex sizing of children, such as `grid()`, no longer applies.

To scroll while keeping the flex layout, use `contentBoxProps` instead:

```typescript
// Block layout - for flowing content
panel({scrollable: true, children: longForm()})

// Flex layout is kept
panel({contentBoxProps: {overflowY: 'auto'}, children: longForm()})
```

When both `scrollable` and `contentBoxProps.overflowY` are specified, `scrollable` takes
precedence.

## Toolbars

The `tbar` and `bbar` props accept either a `toolbar()` element or a plain array. When an array is
provided, it is automatically wrapped in a `toolbar()`:

```typescript
// These are equivalent:
panel({tbar: toolbar([refreshButton(), filler(), exportButton()])})
panel({tbar: [refreshButton(), filler(), exportButton()]})
```

### Separator Shortcut

The string `'-'` can be used as a toolbar item to insert a visual separator. Consecutive separators
are automatically filtered out, which is useful when some controls between separators might be
`omit`ed due to user roles or other conditions:

```typescript
panel({
    tbar: [refreshButton(), '-', exportButton(), '-', colChooserButton()]
})
```

### Compact Toolbars

Use `compact: true` for reduced-height toolbars. This can be used to keep them more visually lightweight, especially in space constrained layouts such as dashboard views.

A compact toolbar is 28px tall, as a compact panel header is. Both make the buttons and inputs in
them compact: 24px tall, with the 11px compact font. A component's own `size` wins.

```typescript
panel({
    bbar: toolbar({
        compact: true,
        children: [filler(), colChooserButton(), exportButton()]
    })
})
```

### Right-Aligning Controls

Use `filler()` to push subsequent items to the right side of the toolbar:

```typescript
toolbar([
    storeFilterField(),     // left-aligned
    filler(),               // pushes everything after it to the right
    colChooserButton(),     // right-aligned
    exportButton()          // right-aligned
])
```

### Overflow Menu

Set `enableOverflowMenu: true` on a toolbar to collapse overflowing items into a dropdown menu.
This is useful for responsive layouts where toolbar width may be constrained. Only available for
horizontal toolbars.

## Panel + Grid Pattern

A common pattern in Hoist apps is a panel wrapping a grid with toolbars for filtering and
grid helper buttons. This example shows the typical structure drawn from real applications:

```typescript
const reportPanel = hoistCmp.factory<ReportModel>({
    render({model}) {
        return panel({
            title: 'Time Tracking',
            icon: Icon.clock(),
            compactHeader: true,
            tbar: [
                viewManager(),
                groupingChooser({flex: 10, maxWidth: 350}),
                filler(),
                storeCountLabel({unit: 'entry'}),
                '-',
                storeFilterField()
            ],
            children: grid(),
            bbar: toolbar({
                compact: true,
                children: [
                    filler(),
                    expandCycleButton(),
                    colChooserButton(),
                    exportButton()
                ]
            }),
            mask: 'onLoad'
        });
    }
});
```

## Mask

The `mask` prop displays a loading overlay on the panel. It accepts several forms:

| Value | Behavior |
|-------|----------|
| `'onLoad'` | Binds to the context model's `loadObserver`. The model must implement `doLoadAsync` with LoadSupport enabled. See [`/core/README.md`](../../../core/README.md) for Load Support details. |
| `someTaskObserver` | Binds to a specific `TaskObserver` instance. |
| `[task1, task2]` | Binds to multiple `TaskObserver` instances — mask shows when any task is pending. |
| `mask({bind: ..., spinner: false})` | Full control via the `mask()` component factory. |
| `true` | Static mask, always displayed. |

**Recommended:** Use `mask: 'onLoad'` as the default choice when the panel's linked context model
has load support. This is the simplest and most common pattern:

```typescript
// Model overrides doLoadAsync - Hoist installs LoadSupport automatically
panel({
    mask: 'onLoad',
    children: grid()
})

// Bind to a specific or multiple tasks for more targeted masking
panel({
    mask: [model.saveTaskObserver, model.deleteTaskObserver],
    children: grid()
})
```

When `'onLoad'` is specified, Panel looks up the nearest context model's `loadObserver` and creates
a mask with `spinner: true` bound to it. A warning is logged if the context model does not support
loading.

## Banners

The `banner` prop shows an intent-colored strip within the panel for an info, warning, or error
state that applies to its contents - e.g. stale data, a partial result set, or read-only access.
Use it rather than hand-building a styled `div` or `toolbar`.

Banners render **below the top toolbar**, directly above the content they describe. The toolbar
never shifts when a banner appears or disappears. Set `position: 'bottom'` on a spec to render it
above the bottom toolbar instead.

| Value | Behavior |
|-------|----------|
| `{intent, message, ...}` | A `PanelBannerSpec` - `BannerProps` plus an optional `position`. |
| `'Some message'` | Shortcut for a default `'primary'` (info) banner. |
| `banner({...})` | A `banner()` element, or any custom element. Always rendered at the top. |
| `[spec1, spec2]` | Several banners, stacked in order. `null` entries are skipped. |
| `null` | No banner. |

```typescript
panel({
    title: 'Positions',
    tbar: [storeFilterField(), filler(), refreshButton()],
    children: grid(),
    // Conditional banners - null entries are ignored.
    banner: [
        model.isStale
            ? {
                  intent: 'warning',
                  message: 'Prices are **delayed** - last updated 2 hours ago.',
                  actionButtonProps: {text: 'Refresh', onClick: () => model.refreshAsync()}
              }
            : null,
        model.isTruncated
            ? {intent: 'primary', compact: true, position: 'bottom', message: 'Results limited to 1,000 rows.'}
            : null
    ]
})
```

### Banner Props

The same props apply to a standalone `banner()` from `@xh/hoist/desktop/cmp/banner` (or
`@xh/hoist/mobile/cmp/banner`), which can be rendered in any layout - forms, dialogs, or cards.

| Prop | Type | Description |
|------|------|-------------|
| `message` | `ReactNode` | Message to show. Strings render as markdown, supporting **bold**, *italics*, and links. |
| `intent` | `Intent` | Color and default icon. Defaults to `'primary'`. Set to `null` for a neutral banner. |
| `icon` | `ReactElement` | Icon before the message. Defaults to a standard icon for the intent - set to `null` for none. |
| `filled` | `boolean` | Solid intent background with white text, as used by app-wide banners. Default is a lighter tint. |
| `compact` | `boolean` | Reduced padding, height, and font size. |
| `wrap` | `boolean` | Wrap long messages onto multiple lines. Default `true` - set `false` to truncate. |
| `actionButtonProps` | `ButtonProps` | Props for a button within the banner, for a related action. |
| `onClick` | `() => void` | Called when the user clicks the banner's icon or message. |
| `onClose` | `() => void` | Shows a close button that calls this. |

Banners are **controlled** - Panel has no internal state for them. To support closing, provide
`onClose` and stop rendering the banner when it fires:

```typescript
// ✅ Do: Drive visibility from observable model state
banner: model.showReadOnlyWarning
    ? {intent: 'warning', message: 'Read-only view.', onClose: () => (model.showReadOnlyWarning = false)}
    : null

// ❌ Don't: Provide onClose without updating state - the banner will not go away
banner: {intent: 'warning', message: 'Read-only view.', onClose: () => {}}
```

For an app-wide banner across the top of the viewport, use `XH.showBanner()` instead - see
[`/appcontainer/README.md`](../../../appcontainer/README.md).

## Collapsing and Resizing

Collapse and resize behavior is configured via `PanelModel`, provided either as a `model` prop or
inline via `modelConfig`. When using `modelConfig`, Panel creates and manages the `PanelModel`
internally.

### Requirements

`PanelModel` requires both `defaultSize` and `side` when `collapsible` or `resizable` is true.
These tell the panel which dimension to control and which direction to collapse toward.

Both flags default to `true`. The requirement applies to any `modelConfig` unless it sets
`collapsible: false` and `resizable: false`. If a value is missing, the model logs an error and
disables collapsing and resizing.

### Configuration

```typescript
// Collapsible side panel (most common pattern)
panel({
    title: 'Details',
    compactHeader: true,
    modelConfig: {
        collapsible: true,
        side: 'right',
        defaultSize: 380
    },
    children: detailView()
})

// Bottom detail panel with percentage sizing
panel({
    collapsedTitle: 'Details',
    collapsedIcon: Icon.detail(),
    compactHeader: true,
    modelConfig: {
        collapsible: true,
        side: 'bottom',
        defaultSize: '30%',
        persistWith: {localStorageKey: 'myDetailPanelModel'}
    },
    children: dashContainer()
})

// Constrained resize range
panel({
    modelConfig: {
        side: 'left',
        defaultSize: 300,
        minSize: 200,
        maxSize: 600
    },
    children: navTree()
})
```

### PanelModel Config Options

| Option | Default | Description |
|--------|---------|-------------|
| `collapsible` | `true` | Can the panel be collapsed? |
| `resizable` | `true` | Can the panel be resized by dragging? |
| `side` | — | Side toward which the panel collapses/shrinks (`'top'`, `'bottom'`, `'left'`, `'right'`). Relates to the panel's position within a parent `hbox` or `vbox`. |
| `defaultSize` | — | Default size in pixels (number) or percent (string, e.g. `'30%'`). Percentage is used for initial sizing only. Drag and keyboard resizes store pixels, including when persisted. A double-click reset restores `defaultSize` as given. |
| `minSize` | `0` | Minimum resize size in pixels. |
| `maxSize` | `null` | Maximum resize size in pixels. |
| `defaultCollapsed` | `false` | Start collapsed? |
| `showSplitter` | `resizable \|\| collapsible` | Show a splitter line at the panel edge. |
| `showSplitterCollapseButton` | `showSplitter && collapsible` | Show a collapse button on the splitter, on hover. |
| `showHeaderCollapseButton` | see description | Show a collapse button in the panel header (when `collapsible`). Defaults to `true` when collapsed. When expanded, defaults to `true` only if the splitter has no collapse button. An explicit value applies in both states. |
| `showCollapsedStrip` | `true` | Show a thin clickable strip when the panel is collapsed and has no title or icon. Set to `false` to collapse to the splitter line only. |
| `renderMode` | `'lazy'` | How collapsed content is rendered: `'lazy'` (render once, preserve), `'always'`, or `'unmountOnHide'`. |
| `refreshMode` | `'onShowLazy'` | How collapsed content is refreshed when re-expanded. |
| `resizeWhileDragging` | `false` | Redraw panel continuously during resize drag. |
| `modalSupport` | `false` | Enable the modal pop-out. Pass `true` or a `ModalSupportConfig`. See [Modal Support](#modal-support). |
| `errorBoundary` | `false` | Wrap the panel content, excluding the header, in an `ErrorBoundary`. Pass `true` or an `ErrorBoundaryConfig`. |
| `persistWith` | `null` | Options for persisting collapsed state and size. See [Persistence](#persistence). |
| `showModalToggleButton` | `true` | Show a modal toggle button in the panel header. Applies only when `modalSupport` is set. See [Modal Controls](#modal-controls). |
| `xhName` | `null` | Optional developer-facing name for the model, shown in logs and tools. |

### App-Level Defaults

`PanelModel.defaults` sets app-wide defaults for `resizeWhileDragging`,
`showSplitterCollapseButton`, `showHeaderCollapseButton`, and `showCollapsedStrip`. Set them at app
startup, for example in your `AppModel` constructor. Instance config takes precedence.

```typescript
import {PanelModel} from '@xh/hoist/desktop/cmp/panel';

PanelModel.defaults.resizeWhileDragging = true;
PanelModel.defaults.showHeaderCollapseButton = true; // header chevron on expanded panels too
```

Leave `showHeaderCollapseButton` at its `null` default to keep the state-aware behavior described
in the table above.

### Splitter

The splitter is a 1px line with an invisible 8px grab area (20px on touch screens). On hover, an
accent line and a collapse button fade in.

- Drag to resize. Double-click to reset to `defaultSize`, or, on a collapsible panel that is not
  resizable, to toggle collapse.
- Drag a collapsible panel below half its `minSize` (at least 24px) to collapse it. The line turns
  orange and the content dims to preview the collapse. Drag back to cancel.
- The splitter is focusable. Arrow keys resize by 10px, or 50px with Shift. Enter toggles
  collapse.

Style it with the `--xh-panel-splitter-*` CSS variables. The strip uses
`--xh-panel-collapsed-strip-*`.

### Collapse Behavior

- Double-clicking the header toggles collapse.
- A single click anywhere on a collapsed header expands the panel.
- When collapsed to left or right, the header rotates vertically, showing the collapsed title/icon.
- When collapsed to top or bottom, the header remains horizontal.
- A collapsed panel with no title or icon shows a thin strip with a chevron. Click the strip to
  expand the panel. Set `showCollapsedStrip: false` to turn the strip off.
- The splitter collapse button shows on hover in both states. Its chevron points the way the
  panel will move.

## collapsedTitle / collapsedIcon

Always set `collapsedTitle` and `collapsedIcon` on collapsible panels so users can identify the
panel when collapsed. These default to the panel's `title` and `icon` but can be customized for a
more descriptive collapsed label:

```typescript
panel({
    title: `Time Tracking: ${model.datePeriodModel.periodDisplayName}`,
    icon: Icon.clock(),
    collapsedTitle: 'Details',
    collapsedIcon: Icon.detail(),
    compactHeader: true,
    modelConfig: {collapsible: true, side: 'bottom', defaultSize: '30%'},
    children: dashContainer()
})
```

## compactHeader

Use `compactHeader: true` for secondary or detail panels to create visual hierarchy. This reduces
the header's padding and font size, distinguishing it from primary panels with full-size headers:

```typescript
// Primary panel — full-size header (default)
panel({
    title: 'Positions Report',
    icon: Icon.portfolio(),
    children: hframe(
        gridPanel(),
        // Secondary panel — compact header
        panel({
            title: 'Contract Details',
            compactHeader: true,
            modelConfig: {collapsible: true, side: 'right', defaultSize: 400},
            children: detailGrid()
        })
    )
})
```

## headerItems

The `headerItems` prop places controls in the right side of the panel header, inline with the title.
This is useful for embedding lightweight status displays or contextual controls that relate to the
panel's content without taking up toolbar space:

```typescript
panel({
    title: 'Invoices',
    icon: invoiceIcon(),
    headerItems: [
        relativeTimestamp({prefix: 'Refreshed', timestamp: model.lastRefreshed}),
        select({bind: 'client', options: clientNames})
    ],
    children: grid()
})
```

Header items are hidden when the panel is collapsed. The collapsed header shows only the title,
icon, and the built-in collapse toggle button.

## headerIntent

Set `headerIntent` to give the header a solid intent background. Use it to set apart a major
section of an app, or a panel whose header should signal a state. The title, icon, and minimal or
outlined header buttons render in white, in both light and dark themes.

```typescript
panel({
    title: 'Live Orders',
    icon: Icon.bolt(),
    headerIntent: 'primary',
    headerItems: [button({icon: Icon.refresh(), onClick: () => model.refreshAsync()})],
    children: grid()
})
```

Other header items keep their own styling. A standard button or an input still shows its usual
background. The white text color comes from `--xh-panel-title-intent-text-color`. The hover and
pressed fills of minimal and outlined header buttons come from
`--xh-panel-title-intent-button-hover-bg` and `--xh-panel-title-intent-button-active-bg`.

## Persistence

`PanelModel` supports persisting collapsed state and size via `persistWith`. This uses Hoist's
standard persistence system — collapsed/expanded state and drag-resized dimensions are restored
across sessions:

```typescript
panel({
    modelConfig: {
        side: 'bottom',
        defaultSize: '30%',
        persistWith: {localStorageKey: 'myDetailPanelModel'}
    },
    children: detailView()
})
```

The default persistence path is `'panel'`. Use the `path` option to disambiguate when multiple
panels persist via the same provider:

```typescript
panel({
    modelConfig: {
        side: 'right',
        defaultSize: 380,
        persistWith: {...model.persistWith, path: 'commentsPanel'}
    },
    children: commentView()
})
```

## Modal Support

Panels can pop out their content into a near-full-screen dialog while fully preserving state — no
re-render occurs. This is implemented via a DOM portal that moves the content between inline and
modal containers.

Enable via `modalSupport` in `modelConfig`:

```typescript
// Boolean — uses default 90vw x 90vh sizing
panel({
    modelConfig: {
        modalSupport: true,
        collapsible: false,
        resizable: false
    },
    bbar: toolbar({
        compact: true,
        children: [filler(), modalToggleButton()]
    }),
    children: chart({model: chartModel})
})

// Object config — custom sizing
panel({
    modelConfig: {
        modalSupport: {width: '95vw', height: '95vh'},
        defaultSize: '60%',
        side: 'bottom',
        collapsible: false
    },
    children: rateSheetForm()
})
```

### Modal Controls

- `modalToggleButton()` — Place in a toolbar to give users a button to toggle modal state. Shows
  an "open external" icon inline and a "close" icon when in modal state.
- `showModalToggleButton` - A `modelConfig` option. It defaults to `true` when `modalSupport` is
  set. The toggle button shows in the panel header, so the panel needs a `title`, `icon`, or
  `headerItems`. Without a header, add `modalToggleButton()` to a toolbar.
- Double-clicking the header while in modal state closes the modal.

### ModalSupportConfig Options

| Option | Default | Description |
|--------|---------|-------------|
| `width` | `'90vw'` | Width of the modal dialog. |
| `height` | `'90vh'` | Height of the modal dialog. |
| `defaultModal` | `false` | Start in modal state? |
| `canOutsideClickClose` | `true` | Close modal when clicking outside? |

**Recommended for:** Charts, visualizations, document previews, and any panel in space-constrained
layouts like dashboards.

## Configuration Reference

### Panel Props

| Prop | Type | Description |
|------|------|-------------|
| `title` | `ReactNode` | Title text in the panel header. |
| `icon` | `ReactElement` | Icon in the panel header. |
| `collapsedTitle` | `ReactNode` | Title shown when collapsed. Defaults to `title`. |
| `collapsedIcon` | `ReactElement` | Icon shown when collapsed. Defaults to `icon`. |
| `compactHeader` | `boolean` | Reduced-size header styling. |
| `headerItems` | `ReactNode[]` | Items added to the right side of the header. |
| `headerIntent` | `Intent` | Solid intent background for the header, with white text. See [headerIntent](#headerintent). |
| `headerClassName` | `string` | CSS class for the header element. |
| `tbar` | `ReactNode` | Top toolbar. Array auto-wrapped in `toolbar()`. |
| `bbar` | `ReactNode` | Bottom toolbar. Array auto-wrapped in `toolbar()`. |
| `banner` | `Some<PanelBannerSpec \| string \| ReactElement>` | Banner(s) below `tbar`, or above `bbar` with `position: 'bottom'`. See [Banners](#banners). |
| `contentBoxProps` | `BoxProps` | Props for the inner frame wrapping content items. |
| `scrollable` | `boolean` | Allow the panel content area to scroll vertically. |
| `mask` | `Some<TaskObserver> \| ReactElement \| boolean \| 'onLoad'` | Mask overlay specification. |
| `loadingIndicator` | `Some<TaskObserver> \| ReactElement \| boolean \| 'onLoad'` | Loading indicator (same forms as `mask`). |
| `model` | `PanelModel` | Explicit PanelModel for collapse/resize. |
| `modelConfig` | `PanelConfig` | Inline config — Panel creates PanelModel internally. |
| `contextMenu` | `ContextMenuSpec` | Right-click context menu. |
| `hotkeys` | `HotkeyConfig[]` | Keyboard shortcuts scoped to this panel. |

### PanelModel Config

See [Collapsing and Resizing](#collapsing-and-resizing) for the full `PanelConfig` options table.

## Common Pitfalls

### `mask: 'onLoad'` requires LoadSupport on the context model

Panel resolves `'onLoad'` by looking up the `loadObserver` on the nearest context model. If that
model does not implement `doLoadAsync` (and therefore has no `loadObserver`), the mask will
fail. No mask appears, and Panel logs a warning to the console. Ensure the model
linked to the panel has LoadSupport enabled, or bind to a specific `TaskObserver` instead.

```typescript
// ❌ Don't: model has no doLoadAsync — mask: 'onLoad' will not work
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

### Collapsible panel without `collapsedTitle`

A collapsible panel that has no `title`, `collapsedTitle`, or `icon` has no header to show when
collapsed. It collapses to a thin strip with a chevron, which users can click to expand it. The
strip keeps the panel findable, but it does not say what the panel holds. Set `collapsedTitle`
and/or `collapsedIcon` so users can identify the collapsed panel.

With `showCollapsedStrip: false`, such a panel collapses to just its splitter line. The app must
then supply its own control to expand it, such as a toolbar toggle.

```typescript
// ❌ Avoid: no title or collapsedTitle - collapses to an unlabeled strip
panel({
    modelConfig: {collapsible: true, side: 'right', defaultSize: 400},
    children: detailView()
})

// ✅ Better: collapsedTitle ensures the panel is identifiable when collapsed
panel({
    collapsedTitle: 'Details',
    collapsedIcon: Icon.detail(),
    modelConfig: {collapsible: true, side: 'right', defaultSize: 400},
    children: detailView()
})
```

## Key Source Files

| File | Description |
|------|-------------|
| `desktop/cmp/panel/Panel.ts` | Panel component — vframe layout, mask/toolbar parsing. |
| `desktop/cmp/panel/PanelModel.ts` | Collapse/resize state, persistence, modal support config. |
| `desktop/cmp/panel/impl/PanelHeader.ts` | Header rendering, collapsed title/icon switching. |
| `desktop/cmp/panel/impl/Splitter.ts` | Splitter line, hit area, hover accent, and collapse button. |
| `desktop/cmp/panel/impl/dragger/DraggerModel.ts` | Pointer drag, keyboard resize, and drag-to-collapse. |
| `desktop/cmp/panel/impl/CollapsedStrip.ts` | Strip shown for a collapsed panel with no header. |
| `desktop/cmp/toolbar/Toolbar.ts` | Toolbar with separator shortcut, compact mode, overflow menu. |
| `desktop/cmp/modalsupport/ModalSupportModel.ts` | Modal pop-out config and state management. |
| `desktop/cmp/modalsupport/ModalSupport.ts` | Portal-based modal implementation. |
| `cmp/mask/Mask.ts` | Mask component with TaskObserver binding. |
| `desktop/cmp/banner/Banner.ts` | Banner component, rendered by Panel's `banner` prop. |
