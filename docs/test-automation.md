# Test Automation Support

Hoist provides built-in support for automated end-to-end testing via the `testId` prop and
`TestSupportProps` interface. These features allow test automation tools (Playwright, Cypress,
Selenium, etc.) to reliably locate and interact with components using stable `data-testid` HTML
attributes, rather than fragile selectors based on CSS classes, DOM structure, or display text that
can change across releases.

This document covers how `testId` is defined, how it propagates through the component tree, how
forms and inputs automatically generate testable selectors, and how to use `getTestId()` and
`XH.getModelByTestId()` to support testing workflows.

## TestSupportProps and the `testId` Prop

The foundation of Hoist's test support is the `TestSupportProps` interface, defined in
`core/HoistProps.ts`:

```typescript
export interface TestSupportProps {
    testId?: string;
}
```

This interface adds a single optional `testId` prop to any component that includes it. When
provided, the component renders a `data-testid` attribute on an appropriate DOM element -- typically
(but not always) the outermost tag in the component's rendered markup.

`TestSupportProps` is mixed into:

| Interface / Base | Effect |
|---|---|
| `BoxProps` | All layout components (`Box`, `VBox`, `HBox`, `Frame`, etc.) accept `testId` |
| `HoistInputProps` | All input components (`TextInput`, `Select`, `Checkbox`, etc.) accept `testId` |
| `RecordActionSpec` | Record actions (`RecordAction`) accept `testId` for action buttons and grid context menu items |
| `MenuItem` | Config-driven menu items accept `testId` for their rendered element |
| Component-specific props | `ButtonProps`, `PanelProps`, `GridProps`, `AppBarProps`, `TabSwitcherProps`, `FormProps`, `ChartProps`, `DataViewProps`, `BadgeProps`, `FormFieldSetProps`, and many others |

Because `BoxProps` extends `TestSupportProps`, and nearly every Hoist layout component is built on
`Box`, the vast majority of the component tree supports `testId` out of the box.

## How `testId` Becomes `data-testid`

Components translate `testId` into a `data-testid` HTML attribute using one of two patterns,
depending on the component's structure.

### Pattern 1: Via Box Layout (most components)

Components that render through `Box` (or `VBox`, `HBox`, `Frame`) have their `testId` handled
automatically. `Box` extracts `testId` from its props and applies `[TEST_ID]: testId` to the
underlying `div`:

```typescript
// From cmp/layout/Box.ts
let [layoutProps, {children, model, testId, domAttrs, ...restProps}] = splitLayoutProps(props);

restProps = mergeDeep(
    {style: {display: 'flex', overflow: 'hidden', position: 'relative'}},
    {style: layoutProps},
    {[TEST_ID]: testId, ...domAttrs},   // TEST_ID = 'data-testid'
    restProps
);
```

Components like `Panel`, `Grid`, `Chart`, `DataView`, `TabContainer`, `Clock`, and `Toolbar` all
pass their `testId` through to a layout container, which handles the attribute insertion.

### Pattern 2: Direct Attribute on Wrapped Element

Components that render a single native element, or delegate to a third-party widget, apply the
`data-testid` directly to that element:

```typescript
// From cmp/button/Button.ts
const elProps = {
    [TEST_ID]: testId,
    // ...other props
};

return htmlButton({...elProps, className: classes, children: content});
```

This pattern is used by `Button`, `ButtonGroup`, `AppBar`, `Badge`, `Checkbox`, `SwitchInput`,
`NumberInput`, `TextArea`, and other components that render a single element.

### The TEST_ID Constant

Both patterns use the `TEST_ID` constant (exported from `@xh/hoist/utils/js`) as a computed
property key:

```typescript
import {TEST_ID} from '@xh/hoist/utils/js';
// TEST_ID = 'data-testid'
```

This ensures consistency across the codebase and makes it easy to search for all places where
test attributes are applied.

## The `getTestId()` Utility

Hoist provides a `getTestId()` helper function (from `utils/js/TestUtils.ts`) for generating
derived testIds for child elements within composite components:

```typescript
function getTestId(propsOrTestId: HoistProps | string, suffix?: string): string
```

This function accepts either a props object (from which it reads the `testId` property) or a
testId string directly. When a `suffix` is provided, it returns `${testId}-${suffix}`. If no
testId is present, it returns `undefined`, so the child element simply has no test attribute.

### Usage Examples

```typescript
import {getTestId} from '@xh/hoist/utils/js';

// From a component's props object
getTestId(props, 'clear-btn')   // "my-input-clear-btn"  (if props.testId = "my-input")
getTestId(props, 'menu')        // "my-select-menu"      (if props.testId = "my-select")

// From a testId string directly
getTestId('settings-tabs', 'switcher')  // "settings-tabs-switcher"
getTestId('settings-tabs', 'general')   // "settings-tabs-general"
```

## Composite Components and Sub-TestIds

Several Hoist components automatically generate `testId` values for their internal elements when a
parent `testId` is set. This is a key feature: it means setting a single `testId` on a high-level
container can make an entire subtree of elements testable without any additional configuration.

### TabContainer

When a `TabContainer` receives a `testId`, it generates sub-testIds for:

- Each tab's content area: `${testId}-${tabId}`
- The tab switcher: `${testId}-switcher`
- Individual switcher tabs: `${testId}-switcher-${tabId}`
- Tab remove buttons: `${testId}-switcher-${tabId}-remove-btn`

```typescript
tabContainer({
    testId: 'settings',
    model: tabContainerModel,
    // Generates:
    //   data-testid="settings"               on the container
    //   data-testid="settings-general"        on the "general" tab content
    //   data-testid="settings-switcher"       on the tab switcher
    //   data-testid="settings-switcher-general" on the "general" switcher tab
});
```

`TabContainer` registers its `TabContainerModel` under its own testId, and each `TabModel` under
its tab's testId, for `XH.getModelByTestId()`. In the example above, `'settings'` returns the
`TabContainerModel` and `'settings-general'` returns the "general" `TabModel`. The switcher also
registers the `TabContainerModel`, under `${testId}-switcher`.

### Form and FormField

The `Form` component accepts a `testId` and propagates it to all child `FormField` components by
deriving a testId from the field name. This is one of the most powerful test automation features
in Hoist -- a single `testId` on a `Form` makes every field in it addressable.

When a `Form` has `testId = "order-form"` and contains a `FormField` bound to a field named
`"quantity"`, the FormField automatically receives `testId = "order-form-quantity"`. The FormField
then further generates sub-testIds for its child input and readonly display:

- The FormField wrapper: `${formTestId}-${fieldName}`
- The input within the field: `${formTestId}-${fieldName}-input`
- The readonly display (if in readonly mode): `${formTestId}-${fieldName}-readonly-display`
- The info message (if the field has `info`): `${formTestId}-${fieldName}-info-msg`
- The validation message (while one shows): `${formTestId}-${fieldName}-validation-msg`
- The validation tooltip (while open): `${formTestId}-${fieldName}-validation-tooltip`

The validation message shows the first message, and adds "(...)" when there are more. A tooltip on
it lists them all. A `minimal` field shows no message below the input. Its messages show only in a
tooltip, which opens while the pointer rests on the input or the input has focus. Mobile has no
validation tooltip and no "(...)", so it shows only the first message. A mobile `minimal` field
shows no messages.

```typescript
form({
    model: formModel,
    testId: 'order-form',
    children: [
        formField({field: 'customer'}),
        // Generates:
        //   data-testid="order-form-customer"           on the FormField wrapper
        //   data-testid="order-form-customer-input"     on the input element
        //   data-testid="order-form-customer-readonly-display"  (if readonly)

        formField({field: 'quantity'}),
        // Generates:
        //   data-testid="order-form-quantity"
        //   data-testid="order-form-quantity-input"
    ]
});
```

This automatic generation means QA engineers can write selectors like
`[data-testid="order-form-customer-input"]` without the application developer needing to manually
configure testIds on every field and input.

Note that the `testId` on the `Form` component does **not** render into the DOM directly -- `Form`
is a context provider, not a concrete visual component. The testId is stored in `FormContext` and
consumed by child `FormField` components.

Individual `FormField` components can also specify their own `testId` prop directly, which
overrides any auto-generated value from the parent `Form`.

### Checkbox, SwitchInput and RadioInput (Native Input)

`Checkbox` and `SwitchInput` put their testId on the native `<input>`, which is invisible. It
covers the drawn indicator, so a pointer press there lands on the input itself. Playwright's
`check()`, `uncheck()` and `click()` work on the testId element, and `toBeChecked()` reads its
state.

`RadioInput` puts its own testId on the `radiogroup` div that wraps the options. Use each option's
testId with `check()` and `toBeChecked()`, as described below.

### TextInput (Clear Button)

When `TextInput` has `enableClear` and a `testId`, the clear button receives
`${testId}-clear-btn`.

### DateInput (Sub-Elements)

`DateInput` generates testIds for its internal elements:

- The text input: the `testId` itself
- The clear button: `${testId}-clear`
- The calendar picker button: `${testId}-picker`

### Select (Menu)

`Select` generates a testId for its dropdown menu: `${testId}-menu`. It also generates
`${testId}-clear-btn` for the clear indicator button (when the select is clearable). Both apply on
desktop and mobile.

### RadioInput (Options)

`RadioInput` puts a testId on the native input of each option: `${testId}-${value}`, using the
option's stringified `value`, not its label. An option with `value: 'highRisk'` gets
`data-testid="my-radio-highRisk"`. The value is used as-is, so a value with spaces or special
characters keeps them.

### RadioCardInput (Cards)

`RadioCardInput` generates testIds for each card: `${testId}-${value}`, using the option's
stringified `value` (not its label). A "None" option with `value: null` gets `${testId}-null`.

### GroupingChooser (Popover)

`GroupingChooser` generates testIds for its editor panel (`${testId}-editor`), favorites panel
(`${testId}-favorites`), and add-favorite button (`${testId}-favorites-add-btn`).

Within the editor, each level row derives its testIds from the dimension it shows:

- The level's select: `${testId}-editor-level-${dimension}-select`
- The level's remove button: `${testId}-editor-level-${dimension}-remove-btn`
- The select that adds a level: `${testId}-editor-add-select`

For example, a chooser with `testId: 'group-by'` that groups by `region` renders
`group-by-editor-level-region-select`. Each select also derives its own `-menu` testId.

### RecordAction (Per-Record Buttons)

When a `RecordAction` has a `testId` and is rendered as an action column button, each row's button
gets `${testId}-${recordId}`. In a grid context menu, the item gets the `testId` as given.

### Grid Context Menus

ag-Grid renders a grid's context menus outside the grid, in a popup. A desktop `Grid` with a
`testId` marks the open menu with:

- The cell context menu: `${testId}-context-menu`
- The column header context menu: `${testId}-header-context-menu`

A heading in a grid context menu takes a `testId`, as an action does, and renders it on the
heading's element.

```typescript
gridModel = new GridModel({
    contextMenu: [
        {heading: 'Trade', testId: 'trade-heading'},
        {text: 'Approve', testId: 'approve-action', actionFn: approve}
    ],
    // ...
});
// With grid({testId: 'trades'}), a right-click on a row opens:
//   data-testid="trades-context-menu"    on the menu
//   data-testid="trade-heading"          on the heading
//   data-testid="approve-action"         on the item
```

### Menu and MenuButton

Each `MenuItem` with a `testId` renders it on its element, as given. This applies to the desktop
`Menu` and context menus, and to `MenuButton` on both platforms. A `MenuButton` puts its own
`testId` on the button and generates `${testId}-menu` for the open menu.

```typescript
menuButton({
    testId: 'group-by',
    menuItems: [
        {heading: 'Group By'},
        {text: 'Region', testId: 'group-by-region', actionFn: () => model.groupBy('region')}
    ]
});
```

### Panel (Title and Error)

A `Panel` with a `testId` generates `${testId}-title` for its header title. A desktop panel with an
error boundary shows any error in its content as an `ErrorMessage` with `${testId}-error`.

### ErrorBoundary and ErrorMessage

`ErrorMessage` renders its `testId` on its outer element. It generates `${testId}-action-btn` for
its action button, labeled "Retry" by default, and `${testId}-details-btn` for its details button.

An `ErrorBoundary` passes its `testId` to the `ErrorMessage` it shows in place of failed content.
Hoist's own boundaries derive that testId from their container:

- A tab: `${tabTestId}-error`, from the tab's content testId. For a `TabContainer` with
  `testId: 'main-tabs'`, a failed "summary" tab shows `main-tabs-summary-error`, with
  `main-tabs-summary-error-action-btn` to retry.
- A desktop panel with an error boundary: `${panelTestId}-error`.

A test can fail fast when one of these appears.

### Toasts and Message Dialogs (Fixed testIds)

Toasts and message dialogs are app-wide, so their testIds are fixed rather than derived:

| Element | testId |
|---|---|
| Each toast, from `XH.toast()` and its variants | `xh-toast` |
| A toast's dismiss button | `xh-toast-dismiss-btn` |
| The dialog from `XH.message()`, `alert()`, `confirm()` or `prompt()` | `xh-message` |
| Its confirm and cancel buttons | `xh-message-confirm-btn`, `xh-message-cancel-btn` |
| The input of a `prompt()` | `xh-message-value-input` |
| The confirmation input, with `extraConfirmText` | `xh-message-extra-confirm-input` |
| The "don't show again" checkbox, with `suppress` | `xh-message-suppress-input` |

More than one toast can be open, so narrow a toast by its text:

```typescript
const toast = page.getByTestId('xh-toast').filter({hasText: 'Saved'});
await toast.getByTestId('xh-toast-dismiss-btn').click();
```

A prompt with a custom `input.item` keeps the testId that item sets, if any.

### RestGrid (Built-in Actions)

`RestGrid` generates `${testId}-grid` for its inner `Grid` and `${testId}-form` for its inner
`RestForm`. It also pre-defines testIds on its built-in CRUD actions: `add-action-button`,
`edit-action-button`, `view-action-button`, `clone-action-button`, and `delete-action-button`.
The `RestForm` also passes its `testId` to the internal `Form`, enabling automatic field-level
testIds.

### ViewManager (Menu and Dialogs)

Desktop `ViewManager` renders its `testId` on its outer element. It also generates testIds for:

- The menu button: `${testId}-menu-btn`
- The inline save and revert buttons: `${testId}-save-btn` and `${testId}-revert-btn`
- The view menu: `${testId}-menu`
- Each view in the menu: `${testId}-menu-view-${token}`, using the view's token. The default view
  gets `${testId}-menu-view-default`.
- The menu actions: `${testId}-menu-save`, `${testId}-menu-save-as`, `${testId}-menu-revert`,
  `${testId}-menu-show-changes`, and `${testId}-menu-manage`. The Auto Save switch gets
  `${testId}-menu-auto-save`.
- The Save As dialog: `${testId}-save-as-dialog`, with `${testId}-save-as-dialog-save-btn` and
  `${testId}-save-as-dialog-cancel-btn`. Its fields derive their testIds from the dialog's, for
  example `${testId}-save-as-dialog-name-input`.
- The Manage dialog: `${testId}-manage-dialog`, with `${testId}-manage-dialog-close-btn` and
  `${testId}-manage-dialog-activate-btn`.
- The Show Changes dialog: `${testId}-changes-dialog`, with `${testId}-changes-dialog-close-btn`.

The menu and dialogs render in portals, outside the outer element.

View tokens are random 8-character ids that the server assigns. They differ across environments
and databases, and a test cannot know the token of a view it just saved. To pick a view by name,
query the menu by role. For a `ViewManager` with `testId: 'vm'`:

```typescript
await page.getByTestId('vm-menu').getByRole('menuitem', {name: 'My Positions'}).click();
```

Group and shared-owner submenus get no testId, because their names are user-entered text. A test
opens such a submenu by hovering its text, then picks the view inside. Views rendered by a custom
`viewMenuItemFn` get no testId.

`ViewManager` registers its `ViewManagerModel` for `XH.getModelByTestId()`. Test code can read view
tokens from `ViewManagerModel.views` and switch views with `selectViewAsync()`. The Save As form
registers its `FormModel` under the dialog's testId, `${testId}-save-as-dialog`.

## XH.getModelByTestId()

For advanced testing scenarios, `XH.getModelByTestId()` provides programmatic access to model
instances from the browser console or test automation scripts:

```typescript
XH.getModelByTestId<GridModel>('positions-grid');  // returns the GridModel instance
```

This method queries the `InstanceManager`, which automatically registers models for a small set
of supported model types when their component receives a `testId`. Registration matches the exact
class name, so an app subclass of a listed model, such as a `TradeGridModel` that extends
`GridModel`, is not registered:

| Supported Model Type |
|---|
| `GridModel` |
| `DataViewModel` |
| `FormModel` |
| `TabModel` |
| `TabContainerModel` |
| `ViewManagerModel` |

Registration happens when the component mounts and is cleaned up on unmount.

This is a powerful tool for test automation. Rather than simulating dozens of individual UI
interactions to get a view into a particular state, test code can use `getModelByTestId()` to
access model APIs directly and set up preconditions programmatically. For example, a test that
needs to verify behavior after a complex form is filled out can call `FormModel.init()` to
bulk-load field values in a single step, then use interactive selectors only for the specific
action it actually wants to test. Similarly, test code can call `GridModel.selectAsync()` to
select a record, read `GridModel.selectedRecord` to assert on selection state, or use
`TabContainerModel.setActiveTabId()` to navigate — all without clicking through the UI.

This "model as test API" pattern lets tests skip expensive setup interactions and focus on the
behavior under test, making test suites both faster to execute and easier to maintain.

## Applying testId in Application Code

### Basic Usage

```typescript
import {panel} from '@xh/hoist/desktop/cmp/panel';
import {grid} from '@xh/hoist/cmp/grid';
import {button} from '@xh/hoist/cmp/button';
import {Icon} from '@xh/hoist/icon';

panel({
    testId: 'positions-panel',
    title: 'Positions',
    tbar: [
        button({testId: 'refresh-btn', icon: Icon.refresh(), onClick: onRefresh}),
        button({testId: 'export-btn', text: 'Export', onClick: onExport})
    ],
    children: grid({
        testId: 'positions-grid',
        model: gridModel
    })
});
```

### Forms with Automatic TestIds

```typescript
import {form} from '@xh/hoist/cmp/form';
import {formField} from '@xh/hoist/desktop/cmp/form';
import {numberInput, select, textArea} from '@xh/hoist/cmp/input';

form({
    model: formModel,
    testId: 'trade-form',
    children: [
        formField({field: 'counterparty', children: select({options: counterparties})}),
        formField({field: 'amount', children: numberInput()}),
        formField({field: 'notes', children: textArea()})
    ]
});
// QA can now select:
//   [data-testid="trade-form-counterparty-input"]
//   [data-testid="trade-form-amount-input"]
//   [data-testid="trade-form-notes-input"]
```

### TabContainers

```typescript
import {tabContainer} from '@xh/hoist/cmp/tab';

tabContainer({
    testId: 'main-tabs',
    model: tabContainerModel
    // Tabs with ids "summary", "details", "history" auto-generate:
    //   [data-testid="main-tabs-summary"]
    //   [data-testid="main-tabs-details"]
    //   [data-testid="main-tabs-history"]
    //   [data-testid="main-tabs-switcher"]
});
```

### Direct testId on Inputs (Outside Forms)

When inputs are used outside a `Form`/`FormField` structure, testId can be applied directly:

```typescript
textInput({
    testId: 'search-input',
    value: searchQuery,
    onChange: v => setSearchQuery(v)
});
// Renders data-testid="search-input" on the input element
// Clear button (if enabled) gets data-testid="search-input-clear-btn"
```

## Best Practices

### Tag Major Landmarks, Not Every Component

Focus `testId` on the components that test automation actually needs to find and interact with:

- **Grids, forms, and data views** — primary data containers that tests will query and assert against
- **Buttons and actions** — interactive elements that tests need to click
- **Tab containers** — navigation targets for switching views
- **Panels and key layout sections** — top-level landmarks that define the page structure
- **Standalone inputs** — search fields, filters, and other inputs outside of forms

There is no need to add `testId` to every `Box`, `HBox`, or layout wrapper — these are structural
and rarely targeted by tests. Similarly, inputs inside a `Form` with a `testId` get their own
selectors automatically via `FormField`, so there is no need to tag them individually.

### Use Descriptive, Stable Identifiers

Choose `testId` values that describe the component's role in the application, not its type or
position. Good testIds remain meaningful even if the UI is rearranged:

```typescript
// ✅ Do: Describe the component's purpose
grid({testId: 'open-orders-grid', model: gridModel})
button({testId: 'submit-trade-btn', text: 'Submit'})
form({testId: 'trade-entry-form', model: formModel})

// ❌ Don't: Use generic or positional names
grid({testId: 'grid1', model: gridModel})
button({testId: 'top-right-button', text: 'Submit'})
form({testId: 'form', model: formModel})
```

### Let Composite Components Do the Work

Take advantage of Hoist's automatic sub-testId generation. A single `testId` on a `Form` or
`TabContainer` makes its entire subtree addressable — there is no need to manually tag each
child. See [Composite Components and Sub-TestIds](#composite-components-and-sub-testids) for the
full list of components that support this.

## Cross-Platform Support

The `testId` infrastructure described in this document applies to **both desktop and mobile
toolkits**. Mobile `FormField`, `TabContainer`, and input components support `testId`
propagation at the primary element level.

**What's supported:**

-   **Mobile FormField** — Auto-generates testIds from form context and field names, passes
    sub-testIds to input/readonly children, and registers models with `InstanceManager`.
-   **Mobile TabContainer** — Applies testIds to the container, each tab's content
    (`${testId}-${tabId}`), the switcher (`${testId}-switcher`) and each switcher button
    (`${testId}-switcher-${tabId}`), as on desktop.
-   **Mobile Inputs** — All mobile input components (`TextInput`, `TextArea`, `NumberInput`,
    `Select`, `Checkbox`, `SwitchInput`, `DateInput`, `SearchInput`, `ButtonGroupInput`) propagate
    `testId` to their primary rendered element. Components with sub-elements (e.g., `TextInput`
    clear button) generate appropriate sub-testIds where the internal elements are directly
    controlled by Hoist.

**Platform-specific differences:**

-   **DateInput sub-testIds** — Desktop generates `${testId}-clear` and `${testId}-picker` for
    clear/picker buttons. Mobile generates `${testId}-clear-btn` for the clear button. The mobile
    DateInput opens a Hoist day-picker dialog, and its picker button gets no testId.
-   **Tab remove buttons** — Desktop tabs can have remove buttons (`${testId}-switcher-${tabId}-remove-btn`).
    Mobile tabs do not have this feature.

## Writing Test Selectors

With `testId` attributes in place, test automation code can use straightforward CSS attribute
selectors:

```typescript
// Playwright example
await page.locator('[data-testid="trade-form-amount-input"]').fill('1000000');
await page.locator('[data-testid="refresh-btn"]').click();
await page.locator('[data-testid="main-tabs-switcher-details"]').click();

// Cypress example
cy.get('[data-testid="positions-grid"]').should('be.visible');
cy.get('[data-testid="trade-form-counterparty-input"]').type('Acme Corp');
```

These selectors are stable across UI refactors (CSS class changes, layout restructuring, text
changes) as long as the `testId` values remain the same.

A `Button` with `active` set renders `aria-pressed`, so a test can read a toggle's state without
its CSS class. A popover trigger is the exception: it reports whether its popover is open with
`aria-expanded`.

```typescript
await expect(page.getByTestId('show-inactive-btn')).toHaveAttribute('aria-pressed', 'true');
```

## Common Pitfalls

### Not Setting testId on the Form

The automatic `FormField` testId generation only works when the parent `Form` component has a
`testId` set. Without it, individual `FormField` components will not have test attributes unless
they specify their own `testId` prop explicitly. Always set a `testId` on the `Form` if you want
field-level test selectors for free.

### Expecting testId on Every DOM Element

`testId` is applied to one "primary" DOM element per component -- typically the outermost
container. It is not applied to every internal element. If you need to target a specific internal
element (e.g. a label, an error message), use the component's auto-generated sub-testIds where
available, or fall back to CSS selectors scoped within the `data-testid` container:
`[data-testid="my-field"] .xh-form-field__label`.

### Confusing `testId` with the `[TEST_ID]` Constant

Application code should use the `testId` prop on Hoist components. The `[TEST_ID]` constant
(`'data-testid'`) is an internal implementation detail used to apply the HTML attribute to raw
DOM elements or third-party widgets. You should not typically need to use `TEST_ID` directly in
application code -- if you do, it means you are applying test attributes to a non-Hoist element
(e.g. a plain `div` factory), which is fine but uncommon.

### Duplicate testIds

`testId` values should be unique within the rendered component tree. Hoist does not enforce
uniqueness -- it is the application developer's responsibility. Duplicate testIds will cause
ambiguous selectors and unreliable test results.

### getModelByTestId Only Works for Certain Model Types

`XH.getModelByTestId()` only finds models of types registered with `InstanceManager`:
`GridModel`, `DataViewModel`, `FormModel`, `TabModel`, `TabContainerModel`, and
`ViewManagerModel`. The match is on the exact class name, so a subclass of one of these does not
register. Calling it with a `testId` assigned to a `Button` or `Panel` will return `undefined`,
because those components do not register their models (or have no models at all).

## Key Source Files

| File | Purpose |
|---|---|
| [`core/HoistProps.ts`](../core/HoistProps.ts) | Defines `TestSupportProps` interface and `BoxProps` (which extends it) |
| [`utils/js/TestUtils.ts`](../utils/js/TestUtils.ts) | `TEST_ID` constant and `getTestId()` utility function |
| [`cmp/layout/Box.ts`](../cmp/layout/Box.ts) | Shows how `testId` is applied to layout containers |
| [`cmp/form/Form.ts`](../cmp/form/Form.ts) | `Form` component storing `testId` in context for child `FormField` components |
| [`desktop/cmp/form/FormField.ts`](../desktop/cmp/form/FormField.ts) | Desktop `FormField` with automatic testId generation from field names |
| [`cmp/button/Button.ts`](../cmp/button/Button.ts) | Example of `[TEST_ID]` applied directly to a native element |
| [`cmp/input/TextInput.ts`](../cmp/input/TextInput.ts) | Input with sub-testId on clear button |
| [`cmp/input/Select.ts`](../cmp/input/Select.ts) | Input with sub-testId on dropdown menu and clear button |
| [`cmp/input/RadioInput.ts`](../cmp/input/RadioInput.ts) | Input with sub-testIds derived from option values |
| [`desktop/cmp/input/RadioCardInput.ts`](../desktop/cmp/input/RadioCardInput.ts) | Input with sub-testIds derived from option values |
| [`desktop/cmp/tab/impl/TabContainer.ts`](../desktop/cmp/tab/impl/TabContainer.ts) | TabContainer with sub-testIds for tabs and switcher |
| [`desktop/cmp/rest/RestGrid.ts`](../desktop/cmp/rest/RestGrid.ts) | RestGrid with sub-testIds for inner grid and form |
| [`desktop/cmp/grouping/GroupingChooser.ts`](../desktop/cmp/grouping/GroupingChooser.ts) | GroupingChooser with sub-testIds for editor and favorites |
| [`desktop/cmp/viewmanager/ViewManager.ts`](../desktop/cmp/viewmanager/ViewManager.ts) | ViewManager with sub-testIds for its buttons, menu, views, and dialogs |
| [`cmp/grid/impl/MenuSupport.ts`](../cmp/grid/impl/MenuSupport.ts) | Grid context menu items, headings, and the testIds of the menus themselves |
| [`cmp/error/ErrorMessage.ts`](../cmp/error/ErrorMessage.ts) | ErrorMessage with sub-testIds for its buttons |
| [`desktop/appcontainer/Toast.ts`](../desktop/appcontainer/Toast.ts) | Toast with fixed testIds |
| [`desktop/appcontainer/Message.ts`](../desktop/appcontainer/Message.ts) | Message dialog with fixed testIds |
| [`core/impl/InstanceManager.ts`](../core/impl/InstanceManager.ts) | Registers models by testId for `XH.getModelByTestId()` |
| [`core/XH.ts`](../core/XH.ts) | `getModelByTestId()` API on the `XH` singleton |
| [`desktop/cmp/rest/Actions.ts`](../desktop/cmp/rest/Actions.ts) | RestGrid built-in actions with pre-defined testIds |

## See Also

- [`/cmp/`](../cmp/README.md) -- Overview of Hoist's cross-platform component architecture
- [`/cmp/form/`](../cmp/form/README.md) -- Form infrastructure, FormModel, and FieldModel
- [`/cmp/input/`](../cmp/input/README.md) -- Input base classes and the change/commit lifecycle
- [`/utils/`](../utils/README.md) -- General-purpose utilities including `TestUtils`
