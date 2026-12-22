# Hoist React v93 Upgrade Notes

> **From:** v92.x → v93.0.0 | **Released:** TBD | **Difficulty:** 🟢 LOW

## Overview

Hoist React v93 moves to AG Grid 37 and adds a registry of named colors, `Colors`, with a family of
derived shades for every intent and named color. It also adds `Text` and `Heading` components on a
standard type scale, and changes how tooltips open and behave.

Most apps need only Steps 1 and 2. Steps 3 to 6 apply only if an app uses the renamed or removed
names. A codemod covers the renamed tint variables. Step 7 lists what to check in the running app.

- **AG Grid 37 required** - see Step 1. Hoist disables grids when it finds any other version.
- **`ScrollGestureModule` required (if your app registers an explicit list of AG Grid modules)** -
  see Step 2.
- **Tint variables renamed (if your app CSS or code reads `--xh-*-trans1` / `-trans2` or
  `--xh-intent-a1` / `-a2`)** - see Step 3. A codemod renames them.
- **Colored `Chip`, `Badge` and `IntentInput` classes renamed (if your app CSS targets them)** - see
  Step 4.
- **Types and options removed or renamed (if your app uses them)** - see Step 5.
  `ContextMenuOffset`, `DateRangeAnchorDay`, `Menu.defaults` and `GridAutosizeOptions.fillMode`.
- **`fmtQuantity` precision split (if your app passes `precision`)** - see Step 6.

The most significant impacts are:

- **Headings and tooltips look different.** Plain `h1` to `h6` tags now take a size and weight per
  level, smaller than browser defaults. Tooltips open below their target, use body text size, and
  stay open while the pointer moves onto them. See Step 7.
- **Chips no longer shrink in a crowded row.** A row of chips that does not fit now clips the extra
  chips instead of squeezing all of them. See Step 7.

## Prerequisites

Before starting, make sure of the following:

- [ ] Running hoist-react v92.x. An app upgrading from an earlier version should complete the
  prior upgrade notes first.
- [ ] **`@xh/hoist-dev-utils` >= 17.** v92 recommended it, and v93 requires it. An app still on 16
  must first follow the
  [dev-utils v17 upgrade notes](https://github.com/xh/hoist-dev-utils/blob/develop/docs/upgrade-notes/v17-upgrade-notes.md),
  which also raise the Node.js floor to 22.18.
- [ ] **hoist-core >= 45.0.** No new minimum. `GridExportService.exportWorkbookAsync()`, new in
  v93, needs hoist-core 45.2. See [Version Compatibility](../version-compatibility.md).

## Upgrade Steps

### 1. Update `package.json`

**File:** `client-app/package.json`

Before:

```json
"dependencies": {
    "@xh/hoist": "^92.0.0",
    "ag-grid-community": "~36.3.0",
    "ag-grid-enterprise": "~36.3.0",
    "ag-grid-react": "~36.3.0"
},
"devDependencies": {
    "@xh/hoist-dev-utils": "^17.0.0"
}
```

After:

```json
"dependencies": {
    "@xh/hoist": "^93.0.0",
    "ag-grid-community": "~37.0.0",
    "ag-grid-enterprise": "~37.0.0",
    "ag-grid-react": "~37.0.0"
},
"devDependencies": {
    "@xh/hoist-dev-utils": "^17.0.0"
}
```

Apps without AG Grid Enterprise omit `ag-grid-enterprise`. An app that also installs
`ag-charts-community` or `ag-charts-enterprise` should move it to `~15.0.0`, the version that AG
Grid 37 pairs with.

Then run `pnpm install`, `yarn install`, or `npm install`.

`installAgGrid()` checks the version at startup. With any version other than 37, it logs an error
and grids do not render.

AG Grid 37 removes several deprecated APIs and changes some defaults. If your app calls AG Grid
APIs directly, such as filter instance methods or `agOptions` that AG Grid deprecated, read
AG Grid's
[Upgrading to AG Grid 37](https://www.ag-grid.com/react-data-grid/upgrading-to-ag-grid-37/) guide.
A clean type check covers most of these.

### 2. Register `ScrollGestureModule`

Hoist's `AgGrid` now sets AG Grid's `scrollGestureMode: 'axisLocked'`, so each wheel, trackpad or
touch scroll moves along one axis. This needs AG Grid's `ScrollGestureModule`.

`AllCommunityModule` and `AllEnterpriseModule` include it. An app that registers one of those needs
no change. An app that registers an explicit list must add it:

**File:** `client-app/src/Bootstrap.ts`

Before:

```typescript
import {
    ClientSideRowModelModule,
    ...
    ScrollApiModule,
    TextEditorModule,
    TooltipModule
} from 'ag-grid-community';

ModuleRegistry.registerModules([
    ClientSideRowModelModule,
    ...
    ScrollApiModule,
    TextEditorModule,
    TooltipModule
]);
```

After:

```typescript
import {
    ClientSideRowModelModule,
    ...
    ScrollApiModule,
    ScrollGestureModule,
    TextEditorModule,
    TooltipModule
} from 'ag-grid-community';

ModuleRegistry.registerModules([
    ClientSideRowModelModule,
    ...
    ScrollApiModule,
    ScrollGestureModule,
    TextEditorModule,
    TooltipModule
]);
```

**Find affected files:**

```bash
grep -rn "registerModules" client-app/src/
```

### 3. Rename Tint Variables

The translucent tints of each color are now named for what they are:

| Was | Now |
|---|---|
| `--xh-intent-{intent}-trans1` | `--xh-intent-{intent}-tint` |
| `--xh-intent-{intent}-trans2` | `--xh-intent-{intent}-tint-strong` |
| `--xh-intent-a1` | `--xh-tint-alpha` |
| `--xh-intent-a2` | `--xh-tint-strong-alpha` |

This covers every intent, `neutral` included. Every named color, such as `--xh-blue`, also has the
new `-tint` and `-tint-strong` members.

Run the codemod from `client-app`:

```bash
node node_modules/@xh/hoist/docs/codemod/v93/codemod-color-tints.mjs src
```

It rewrites `.scss`, `.css`, `.ts`, `.tsx` and other code files, including a name with an
interpolated intent, such as `--xh-intent-#{$intent}-trans1`. It reports Markdown files that name
an old variable, without changing them. Pass `--dry` to see the report without writing, and
`--exclude <path>` to skip a file or folder.

Before:

```scss
.my-app-highlight {
  background-color: var(--xh-intent-primary-trans1);

  &:hover {
    background-color: var(--xh-intent-primary-trans2);
  }
}
```

After:

```scss
.my-app-highlight {
  background-color: var(--xh-intent-primary-tint);

  &:hover {
    background-color: var(--xh-intent-primary-tint-strong);
  }
}
```

**Verify:**

```bash
grep -rnE "\-trans[12]\b|--xh-intent-a[12]\b" client-app/src/
```

This also matches any app-owned name that ends in `-trans1` or `-trans2`. Leave those as they are.

### 4. Update Colored `Chip`, `Badge` and `IntentInput` Selectors

A colored `Chip` or `Badge` now takes one class, plus private `--_color-*` vars for the colors of
its color family. Per-intent classes are gone.

| Component | Was | Now |
|---|---|---|
| `Chip` | `xh-chip--custom`, `xh-chip--intent-{intent}` | `xh-chip--colored` |
| `Badge` | `xh-bg-intent-{intent}` on the badge | `xh-badge--colored` |
| `IntentInput` | `xh-intent-input__swatch`, `__swatch__fill`, `__swatch__check`, `__swatch__name` | `xh-swatch`, `xh-swatch__fill`, `xh-swatch__check`, `xh-swatch__name` |

Style a selected `IntentInput` swatch with `xh-swatch--selected`. A filled chip's hover no longer
reads `--xh-intent-{intent}-darker`.

**Find affected files:**

```bash
grep -rnE "xh-chip--(custom|intent-)|xh-intent-input__swatch" client-app/src/
grep -rn "xh-bg-intent-" client-app/src/
```

The `xh-bg-intent-*` utility classes still exist. Change only selectors that relied on a `Badge`
carrying one.

To restyle chips of one intent, give them a `className` and target that. To give a chip or badge a
different color, set its `color` prop to a registered color name or any CSS color:

Before:

```scss
.xh-chip--intent-warning {
  background-color: var(--xh-orange);
}
```

After:

```typescript
chip({color: 'orange', children: 'Pending'})
```

### 5. Update Removed and Renamed Types and Options

Run the type check after Step 1. It reports each use of a removed name.

#### `ContextMenuOffset`

`showContextMenu()` now takes a `Point`, the shared type for a position in pixels.

Before:

```typescript
import {showContextMenu, type ContextMenuOffset} from '@xh/hoist/desktop/cmp/contextmenu';

const offset: ContextMenuOffset = {left: e.clientX, top: e.clientY};
showContextMenu(menu, offset);
```

After:

```typescript
import type {Point} from '@xh/hoist/core';
import {showContextMenu} from '@xh/hoist/desktop/cmp/contextmenu';

const offset: Point = {left: e.clientX, top: e.clientY};
showContextMenu(menu, offset);
```

#### `DateRangeAnchorDay`

Renamed to `AnchorDay` and moved to `@xh/hoist/utils/datetime`, as `DateInput` now takes it too.

Before:

```typescript
import type {DateRangeAnchorDay} from '@xh/hoist/cmp/daterange';
```

After:

```typescript
import type {AnchorDay} from '@xh/hoist/utils/datetime';
```

#### `Menu.defaults`

Removed, with its `submenuHoverCloseDelay` and the `MenuDefaults` type. Submenus now stay open
while the pointer heads toward them, and close at once when it turns away. Delete any line that
sets the delay:

```typescript
// Delete
Menu.defaults.submenuHoverCloseDelay = 500;
```

#### `GridAutosizeOptions.fillMode`

Removed. It has had no effect since v41. Delete it, and set `flex` on the columns that should grow
to fill the grid.

Before:

```typescript
autosizeOptions: {mode: 'managed', fillMode: 'right'},
columns: [{field: 'name'}, {field: 'comments'}]
```

After:

```typescript
autosizeOptions: {mode: 'managed'},
columns: [{field: 'name'}, {field: 'comments', flex: true}]
```

**Find affected files:**

```bash
grep -rnE "ContextMenuOffset|DateRangeAnchorDay|submenuHoverCloseDelay|MenuDefaults|Menu\.defaults|fillMode" client-app/src/
```

### 6. Review `fmtQuantity` Precision

`fmtQuantity`, the `quantity` named format, `quantityRenderer` and `quantityTextRenderer` now split
precision in two:

- `precision` sets the decimal places of a value shown in a unit, such as `2.50m`. Default 2.
- `unscaledPrecision`, new, sets those of an unscaled value, shown without a unit, such as
  `1,234.5`. Default 0.

Before, a `precision` set by the caller applied to every value. Calls without `precision` render
as before. A call that passes `precision` changes output for its unscaled values:

- They no longer pad to `precision`. `500,000.000` becomes `500,000`.
- Fractional values round to 0 places and lose their decimals.
- With `lossless`, they show all their digits.

Before:

```typescript
fmtQuantity(500000, {precision: 3});                       // '500,000.000'
fmtQuantity(12345.67, {precision: 1});                     // '12,345.7'
fmtQuantity(1234.5678, {lossless: true, precision: 2});    // '1,234.57'
```

After:

```typescript
fmtQuantity(500000, {precision: 3});                            // '500,000'
fmtQuantity(12345.67, {precision: 1});                          // '12,346'
fmtQuantity(12345.67, {precision: 1, unscaledPrecision: 1});    // '12,345.7'
fmtQuantity(1234.5678, {lossless: true, precision: 2});         // '1,234.5678'
fmtQuantity(1234.5678, {lossless: true, unscaledPrecision: 2}); // '1,234.57'
```

`lossless` still shows a value in a unit only if it fits at `precision`.

A string `label` now follows the unit in place of replacing it, as in `1.20b USD` for
`label: ' USD'`. A value that rounds up to 1,000 of one unit now takes the next unit, as in `1.00b`
in place of `1,000.00m`.

**Find affected files:**

```bash
grep -rnE "fmtQuantity|quantityRenderer|quantityTextRenderer|'quantity'" client-app/src/
```

Add `unscaledPrecision` where a call passes `precision` and formats fractional values below its
smallest enabled unit: one million by default, or one thousand with `useThousands`.

### 7. Check the UI

Load the app in the light and dark themes, on each platform it supports, and check the following.
None of them needs a code change unless the app's look depends on the old behavior.

#### Headings and Text

- Plain `h1` to `h6` tags now take a size and weight per level, from `--xh-heading-*` vars.
  Desktop runs from 24px for `h1` to 12px for `h6`. Mobile runs from 28px to 14px. `h1` to `h3`
  are weight 600, and `h4` to `h6` are 500. Browser defaults were larger and bold. The rule has tag
  specificity, so any app rule on a heading still wins. Set the `--xh-heading-*` vars to change the
  scale app-wide.
- `FormField` messages are now 11px on desktop and 13px on mobile, down from 12px and 14px.
- Tooltips, grid tooltips included, now use body text size: 13px on desktop and 16px on mobile,
  up from 12px and 14px.
- `Badge` text is now medium weight (500), not bold.
- Muted text is darker in the light theme, to meet 4.5:1 contrast.
- A filled `Chip` with a light color, such as orange or yellow, now has a black label.
- Mobile compact chips are now 12px text and 20px high, down from 13px and 22px.

The new `text` and `heading` components in `@xh/hoist/cmp/text` render the same types. Consider
them for new code, or where an app styles labels, captions and headings by hand. See
[`cmp/text/README.md`](../../cmp/text/README.md).

#### Tooltips

- `Tooltip` now opens below its target, and above when there is no room. Set `position` to choose
  another side.
- A tooltip now stays open while the pointer moves onto it, so its content can be clicked. Set
  `interactionKind: 'hover-target'` for the old behavior, which also lets the pointer pass through.
- A tooltip now scrolls past `--xh-tooltip-max-height`, and never grows past the space between its
  target and the window edge.
- Tooltips on icon-only buttons and `SegmentedControl` options open after 200ms, down from 500ms.
- Grid tooltips open below the pointer after about 200ms. AG Grid 37 would open them above the
  cell by default. To change the delay, set AG Grid's `tooltipShowDelay` and
  `tooltipSwitchShowDelay` in `agOptions`. To change the placement, set `tooltipAnchor`,
  `tooltipPosition` and `tooltipOffset`.

#### Chips in a Row

A `Chip` now keeps its full width in a flex row. Before, every chip in a crowded row shrank until
none could be read. Now the container clips the chips that do not fit, as in a grid cell rendered
by `tagsRenderer`. Set `flexShrink: 1` on a chip that should truncate to make room for its
siblings.

#### Grids and Menus

- Grids now lock each scroll gesture to one axis, on touch devices as well as with a wheel or
  trackpad. Hoist's own wheel-only workaround is gone.
- Submenus stay open while the pointer heads toward them, and close at once when it turns away.
- A menu from a button near the window edge now lines up with the button.

## Verification Checklist

After completing all steps:

- [ ] `pnpm install` / `yarn install` / `npm install` completes without errors
- [ ] `pnpm lint` / `yarn lint` / `npm run lint` passes
- [ ] `npx tsc --noEmit` passes
- [ ] Application loads without console errors, and without an AG Grid version or module error
- [ ] Grids render, sort, filter and group, and scroll along one axis at a time
- [ ] Tooltips, menus and submenus open and close as expected
- [ ] Headings, form fields and chips look right in the light and dark themes
- [ ] No old names remain:
  `grep -rnE "\-trans[12]\b|--xh-intent-a[12]\b|xh-chip--(custom|intent-)|xh-intent-input__swatch|ContextMenuOffset|DateRangeAnchorDay|submenuHoverCloseDelay|MenuDefaults|Menu\.defaults|fillMode" client-app/src/`
- [ ] Each `fmtQuantity` or `quantity` format call found in Step 6 shows the expected decimal places

## Reference

- [Upgrading to AG Grid 37](https://www.ag-grid.com/react-data-grid/upgrading-to-ag-grid-37/)
- [dev-utils v17 upgrade notes](https://github.com/xh/hoist-dev-utils/blob/develop/docs/upgrade-notes/v17-upgrade-notes.md)
- [Theming](../theming.md) - color families and the `Colors` registry
- [Version Compatibility](../version-compatibility.md)
- [Toolbox on GitHub](https://github.com/xh/toolbox) - canonical example of a Hoist app
