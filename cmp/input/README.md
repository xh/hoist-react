# Input Package

## Overview

The `/cmp/input/` package provides the base classes and interfaces for Hoist input components.
These abstractions define the common behavior for all form inputs across platforms, including
value binding, change/commit lifecycle, focus management, and validation display.

It also holds the inputs that both platforms share: the text inputs `TextInput`, `TextArea`,
`NumberInput` and `SearchInput`, `Select`, and the controls `Checkbox`, `SwitchInput` and
`RadioInput`. Platform-specific inputs in `/desktop/cmp/input/` and `/mobile/cmp/input/` extend the
same base classes to provide components like DateInput and Picker. Import the shared inputs from
`@xh/hoist/cmp/input`. The platform packages do not export them.

## Architecture

```
HoistInputProps (interface)
├── bind: string          # Property name on model to bind to
├── value: any            # Direct value (alternative to binding)
├── disabled: boolean     # Disable user interaction
├── onChange: callback    # Called on every value change
├── onCommit: callback    # Called when value is committed
└── tabIndex: number      # Focus order

HoistInputModel (class)
├── hasFocus: boolean     # Is input focused?
├── renderValue: any      # Value to render (computed)
├── externalValue: any    # Value from bound model or props
├── internalValue: any    # Cached internal representation
├── commitOnChange: bool  # Commit immediately on change?
├── trimWhitespace: bool  # Trim leading/trailing whitespace?
├── Methods:
│   ├── focus(), blur(), select()
│   ├── noteValueChange(), doCommit()
│   ├── toExternal(), toInternal()
│   └── noteBlurred(), noteFocused()
└── DOM access:
    ├── domEl: HTMLElement
    └── inputEl: HTMLInputElement
```

## HoistInputModel

The local model powering input components. Manages value conversion, commit lifecycle, and
focus state.

### Key Concepts

**Bound vs Controlled Mode:**
- **Bound mode**: Input reads/writes to a model property via `model` and `bind` props
- **Controlled mode**: Input uses `value` prop directly

```typescript
// Bound mode - connects to FieldModel via FormField
formField({field: 'email', children: textInput()})

// Also bound mode - direct binding to any HoistModel
textInput({model: myModel, bind: 'searchQuery'})

// Controlled mode - explicit value management
textInput({
    value: model.query,
    onChange: (v) => model.setQuery(v)
})
```

**Change vs Commit:**
- `onChange` fires on every value change (typing, selection)
- `onCommit` fires when user completes a discrete edit (blur, enter, selection)
- For model binding, values are written on commit, not on every change
- Some inputs (checkbox, switch, select) inherently commit on every change - there's no way to
  change without committing

```typescript
// For text inputs, commit happens on blur or Enter
textInput({
    bind: 'name',
    model: myModel,
    onChange: (v) => console.log('typing:', v),   // Fires on each keystroke
    onCommit: (v) => console.log('committed:', v) // Fires on blur/Enter
})

// This can be controlled via commitOnChange prop where supported
textInput({
    commitOnChange: true  // Commit immediately on change
})
```

### Value Conversion

Inputs can convert between internal and external representations:

```typescript
// A custom input that edits a number as text
class QuantityInputModel extends HoistInputModel {
    override toExternal(internal: string): number {
        const val = parseFloat(internal);
        return isNaN(val) ? null : val;
    }

    override toInternal(external: number): string {
        return external?.toString() ?? '';
    }
}
```

### Whitespace Trimming

Single-line text inputs - `TextInput` and `SearchInput` - trim leading and trailing whitespace
from their value by default. Leading/trailing whitespace is essentially always unintentional in a
single-line field, and it is invisible in the UI, so it tends to surface only as a confusing
validation failure - e.g. a pasted email address that fails the anchored `validEmail` rule for no
apparent reason.

Trimming happens as the internal value is converted to its external form, so it applies to the
value flushed to any bound model and to the values passed to `onChange` / `onCommit`. It catches
whitespace from typing, pasting, autofill, and IME input alike. The user sees exactly what they
type while the control has focus; any stray whitespace drops from the display when the value is
committed on blur or <enter>. A `TextInput` whose value trims away to nothing commits `null`, the
same as one the user has cleared.

```typescript
// Commits 'user@example.com' - the pasted padding never reaches the model.
textInput({bind: 'email'})

// Set false to preserve whitespace exactly as entered.
textInput({bind: 'rawToken', trimWhitespace: false})
```

`TextInput` does *not* trim by default when `type: 'password'`, as passwords can legitimately
carry leading or trailing whitespace. Pass `trimWhitespace: true` to opt such a field in.

Multi-line and free-text controls - `TextArea`, `CodeInput`, `JsonInput` - never trim and do not
accept the prop, since whitespace can be meaningful there. Custom inputs can opt in by overriding
the `HoistInputModel.trimWhitespace` getter.

### Focus Management

```typescript
// Access from component ref
const inputRef = useRef<HoistInputModel>();

// Later...
inputRef.current.focus();
inputRef.current.blur();
inputRef.current.select();  // For text inputs

// Check focus state
inputRef.current.hasFocus;
```

### DOM Access

```typescript
// Get the root DOM element
const domElement = inputModel.domEl;

// Get the actual <input> or <textarea> element
const inputElement = inputModel.inputEl;
```

## HoistInputProps

The common props interface extended by all input components.

| Prop | Type | Description |
|------|------|-------------|
| `bind` | `string` | Model property name to bind to |
| `value` | `any` | Direct value (alternative to binding) |
| `disabled` | `boolean` | Disable user interaction |
| `onChange` | `(value, oldValue) => void` | Called on value changes |
| `onCommit` | `(value, oldValue) => void` | Called when value is committed |
| `tabIndex` | `number` | Tab order for focus (-1 to skip) |
| `id` | `string` | DOM ID for the input element |
| `testId` | `string` | Emits `data-testid` on the input's primary DOM element |
| `domAttrs` | `data-*` / `aria-*` / `role` keys | Extra HTML attributes for that same element |

### Extra DOM Attributes with `domAttrs`

Input components pass an explicit, named set of props to the element they render, so any other
attribute is dropped. Use `domAttrs` to apply `data-*` or `aria-*` attributes that Hoist does not
model with a dedicated prop.

```typescript
textInput({
    bind: 'email',
    domAttrs: {'data-analytics-id': 'signup-email', 'aria-describedby': 'email-help'}
});
```

Keys are constrained by type to `data-*` and `aria-*` attributes, plus `role`, so the prop cannot
reach attributes the component manages itself.

Mobile inputs render native `<input>` and `<textarea>` elements, so `domAttrs` reach the element
the user types into, as on desktop.

### Accessible Names

Use `domAttrs` to set `aria-label` or `aria-labelledby` on the primary element of an input.

A desktop `Slider` puts these two attributes on its handles instead, because the handles hold the
`slider` role. A range slider gives both handles the same name.

```typescript
slider({bind: 'risk', min: 0, max: 10, domAttrs: {'aria-label': 'Risk level'}})
```

In a `FormField`, a `Slider` with neither attribute takes the label of the field as the name of
each handle.

### Password Managers

Password manager extensions flag any field that *looks* like a username, email, or password and
offer a saved-login prompt, whether or not the field has anything to do with signing in. Note that
`autocomplete="off"` does not stop them - they have ignored it on login-like fields for years.

`TextInput`, `TextArea`, and `NumberInput` therefore opt out by default, applying the vendor
attributes for 1Password, LastPass, and Bitwarden. Set `enablePasswordManagers: true` on genuine
credential fields, as Hoist's own `LoginPanel` does. Also give each field a fixed `id`, and
put the fields in a `form` with a submit button:

```typescript
textInput({bind: 'password', id: 'login-password', type: 'password',
           autoComplete: 'current-password', enablePasswordManagers: true});
```

The attributes are applied during render, never in an effect - 1Password caches its assessment of
a field on first focus, so they must already be present.

## Shared Text Inputs

`TextInput`, `TextArea`, `NumberInput` and `SearchInput` render the same component on both
platforms. Each draws the shared input box: a flex row with an optional left element, the native
input and an optional right element. `TextArea`'s root holds a `<textarea>`, which draws the box. Mobile
apps size the box with larger values of the input tokens, such as `--xh-input-height`.

The edge of the box is an inset box-shadow, so a state change never moves the content. Restyle it
with the color and width vars. The `-box-shadow` vars compose the shadows from them:

| State | Color | Width |
|-------|-------|-------|
| Rest | `--xh-input-border-color` | `--xh-input-border-width` |
| Hover | `--xh-input-hover-border-color` | `--xh-input-border-width` |
| Focused | `--xh-input-focused-border-color` | `--xh-input-focused-border-width` |
| Invalid | `--xh-input-invalid-border-color` | `--xh-input-invalid-border-width` |
| Warning | `--xh-input-warning-border-color` | `--xh-input-warning-border-width` |
| Info | `--xh-input-info-border-color` | `--xh-input-info-border-width` |

A focused input with a validation state rings in the state color, at the focused width. Set these
vars on `body.xh-app`. The shadows resolve on `body`, so a color set on a descendant does not reach
them. To restyle one input, set its `-box-shadow` var.

The platforms differ in a few defaults. On mobile, `NumberInput` sets `inputMode` to `decimal`,
or to `text` with `enableShorthandUnits`. Mobile inputs also have one size. `SearchInput` differs
by platform too, as described below.

`SearchInput` is a `TextInput` preset with a search icon and a clear button. Set `leftIcon` or
`enableClear` to change either. On mobile it is a native `search` input, which gives the keyboard
a search key. Like `TextInput`, it commits a cleared
value as `null`.

`TextArea` commits its value on Enter, and the new line still goes into the text. Shift + Enter
adds a new line only.

```typescript
import {numberInput, searchInput} from '@xh/hoist/cmp/input';

searchInput({bind: 'query', placeholder: 'Search...'});
numberInput({bind: 'qty', enableShorthandUnits: true});
```

## Input Width and Layout

Each input has one root element that takes its layout props and `style`. Layout props win over
`style`. The box and every other inner layer fill the root. Text inputs, `NumberInput`, `TextArea`,
`Select`, `DateInput`, `Picker`, `IconPicker`, `ColorInput`, `Slider` and `CodeInput` follow this
rule.

The root's width is `--xh-input-width`, `auto` by default. Each root also has a natural width,
`--xh-input-natural-width`, through CSS containment, as a native input has one. It is 160px on
desktop and 200px on mobile. A desktop input's size sets its own natural width. See
[Input Size](#input-size).

| Parent | Default width |
|--------|---------------|
| A block, a vbox or a `FormField`, which stack the input | Fills the parent |
| An hbox, a toolbar, an app bar or a panel header, which lay it out in a row | Its natural width |
| A parent that sizes to its content | Its natural width |
| Any parent, for a desktop `DateInput` | Its natural width, which fits its date format |
| A block, a vbox or a `FormField`, for an `IconPicker` | Its natural width |
| A row, for a `Picker` or `IconPicker` with `styleButtonAsInput: false` | Its content, as for a button |

An explicit `width` or `flex` prop wins over the default. Use `flex: 1` to fill a row. Use
`width: 'fit-content'` to keep an input at its natural width where it would fill. A desktop
`DateInput` keeps its natural width in any parent, as a stretched date field reads poorly. Set
`width: '100%'` or `flex` to make it fill. A mobile `DateInput` fills, as mobile forms use
full-width rows. Nothing sets a minimum width, so a `width` prop, a definite parent and a narrow
row all still size the input. Margins work as on any block, so an
input with a margin still fits its parent.

```typescript
toolbar(
    select({bind: 'region', options}), // 160px, its natural width on desktop
    textInput({bind: 'query', flex: 1}) // takes the rest of the row
);

// Grows with the space in the bar, within limits. Its width does not change with its value.
toolbar(
    picker({
        bind: 'states',
        options: usStates,
        enableMulti: true,
        multiSelectButtonStyle: 'values',
        flex: 1,
        minWidth: 160,
        maxWidth: 400
    })
);

formField({field: 'notes', children: textArea()}); // fills the field
formField({field: 'tradeDate', children: dateInput()}); // its format width, on desktop
```

An input shrinks in a narrow row only when it is the row's flex item. A plain `div` or `span`
around it is the flex item instead, and cannot shrink below the input's natural width. Content
beside it, such as a button or icon, is then pushed out of the row. Make the input the flex item,
or give the wrapper `minWidth: 0`. A Hoist `box`, `hbox` or `vbox` wrapper is safe, as it hides
its overflow, which lets it shrink. Removing `width: '100%'` from an input inside a plain flex
wrapper causes this.

## Input Size

Desktop inputs come in three sizes, set with `size: 'compact' | 'standard' | 'large'`. These
inputs take `size`: `TextInput`, `NumberInput`, `SearchInput`, `TextArea`, `Checkbox`,
`SwitchInput`, `RadioInput`, `Select`, `DateInput`, `Picker`, `IconPicker`, `DateRangePicker`,
`GroupingChooser`, `GridFindField`, `SegmentedControl`, `IntentInput` and `ColorInput`.
`ButtonGroupInput` and `CheckboxButton` draw Buttons, which size the same way. `Slider` and
`CodeInput` have one size.

An input with no `size` takes the size of the row that holds it. A compact `Toolbar` and the
header of a `Panel` with `compactHeader` make their inputs and buttons compact. An explicit `size`
wins over the row. Popover and dialog content keep their own size, so a dialog opened from a
compact toolbar shows standard inputs.

The size is a class on the input's root, such as `xh-input--compact`. It sets the input tokens and
the font from the size tokens below. A standard input has no class and takes its parent's font.
Every part of the input reads the tokens, including the trigger buttons of `Picker` and the other
trigger inputs.

Each size sets these tokens. See `styles/vars.scss` for the values.

- `--xh-input-height`
- `--xh-input-padding-x`
- `--xh-input-icon-inset`
- `--xh-icon-gap`
- `--xh-input-natural-width`
- `--xh-control-label-gap`
- `--xh-control-indicator-size`

A compact input takes its font size from `--xh-font-size-compact`, and a large input from
`--xh-input-large-font-size`.

A compact input takes its height and icon gap from the compact button tokens, so compact buttons
and inputs match. Change a size with its `--xh-input-compact-*`, `--xh-input-large-*`,
`--xh-control-compact-*` or `--xh-control-large-*` token. Mobile inputs have one size and ignore
`size`.

```typescript
toolbar({compact: true, children: [select({bind: 'region', options})]}); // compact
textInput({bind: 'username', size: 'large'}); // large, anywhere
```

### Tuning compact density

Compact buttons, inputs, toolbars and panel headers derive their sizes from two tokens: the
compact item height and the compact font size. Compact bars are the item height plus 4px. Set
both on `body.xh-app` to tune them together. The derived tokens resolve on `body`, so an override
on a lower element reaches only the buttons.

```scss
body.xh-app {
  --xh-button-compact-height: 22px;
  --xh-font-size-compact: 10px;
}
```

This tunes the compact components within a standard app. It does not change the app-wide density,
which `--xh-font-size` and the standard tokens set.

## Shared Controls

`Checkbox`, `SwitchInput` and `RadioInput` render the same markup on both platforms: a `<label>`
with a hidden native input, a drawn indicator and an optional label. A click on the label toggles
the control. The native input keeps the browser's keyboard behavior: Space toggles a checkbox or
switch, and the arrow keys move between the options of a `RadioInput`.

| Prop | Components | Description |
|------|------------|-------------|
| `label` | All | Text or element beside the indicator. `RadioInput` takes one per option. |
| `labelSide` | All | Side of the indicator for the label, `'right'` by default |
| `inline` | All | Lay out inline. Default true for `Checkbox` and `SwitchInput`. |
| `displayUnsetState` | `Checkbox` | Show null as an indeterminate [-] state, not unchecked |
| `autoFocus` | `Checkbox` | Focus the control on render |

These vars set the size and shape. Mobile apps draw a larger, round checkbox and a larger
switch with no edge on the track or knob. See `styles/vars.scss` for the desktop and mobile values.

- `--xh-control-indicator-size`
- `--xh-control-indicator-margin-top`
- `--xh-control-label-gap`
- `--xh-checkbox-border-radius`
- `--xh-switch-track-width`
- `--xh-switch-track-height`
- `--xh-switch-knob-size`
- `--xh-switch-track-box-shadow`
- `--xh-switch-knob-box-shadow`

`--xh-checkbox-border-color` sets the edge of an unchecked checkbox or radio, and
`--xh-switch-track-bg` the track of an unchecked switch. A checked control takes the primary
fill.

A field with a validation result rings the indicator with the matching
`--xh-input-*-box-shadow`, such as `--xh-input-invalid-box-shadow`, which takes no space. On desktop, a focused control rings its
indicator only after the user presses Tab. On mobile, only keyboard focus shows the ring, so a
tap shows none.

```typescript
import {checkbox, radioInput, switchInput} from '@xh/hoist/cmp/input';

checkbox({bind: 'active', label: 'Active'});
switchInput({bind: 'notify', label: 'Notify me', labelSide: 'left'});
radioInput({bind: 'size', options: ['S', 'M', 'L'], inline: true});
```

## Integration with Forms

HoistInputModel integrates with the form system:

```typescript
// When used inside FormField, inputs automatically:
// 1. Read/write from the associated FieldModel
// 2. Trigger display of validation errors (by wrapping FormField) on blur
// 3. Inherit disabled state from the form. A readonly field shows a read-only display
//    in place of the input.

form({
    model: formModel,
    children: [
        formField({
            field: 'email',          // Connects to formModel.fields.email
            children: textInput()        // textInput gets model/bind props automatically
        })
    ]
})
```

### Validation Display

When bound to a FieldModel, inputs display validation states:

```typescript
// CSS classes applied based on validation:
// - xh-input--error: Field has error severity
// - xh-input--warning: Field has warning severity
// - xh-input--info: Field has info severity
// - xh-input--invalid: Alias for error (backwards compat)
// - xh-input-disabled: Input is disabled
```

Validation is displayed after:
- Field is blurred (via `noteBlurred()`)
- Form validation is triggered with `display: true`
- Field value becomes dirty

This deferred display prevents forms with e.g. many required fields from rendering initially with
numerous red invalid indicators before the user has had a chance to interact.

## Building Custom Inputs

To create a custom input component:

```typescript
import {hoistCmp} from '@xh/hoist/core';
import {HoistInputModel, useHoistInputModel} from '@xh/hoist/cmp/input';
import {div, input} from '@xh/hoist/cmp/layout';

// 1. Extend HoistInputModel - can be minimal if no custom behavior needed
class MyInputModel extends HoistInputModel {
    // The base class commits on every change. Override to commit on blur instead.
    override get commitOnChange(): boolean {
        return false;
    }

    // Optional: convert between internal (UI) and external (model) representations
    // override toExternal(internal: string): MyType { return parseMyType(internal); }
    // override toInternal(external: MyType): string { return formatMyType(external); }
}

// 2. Create the public component with hoistCmp.withFactory
export const [MyInput, myInput] = hoistCmp.withFactory({
    displayName: 'MyInput',
    className: 'xh-my-input',

    render(props, ref) {
        return useHoistInputModel(cmp, props, ref, MyInputModel);
    }
});

// 3. Internal implementation component
const cmp = hoistCmp.factory<MyInputModel>(({model, className, ...props}, ref) => {
    return div({
        className,
        ref,                                      // Outer ref on wrapper
        onFocus: model.onFocus,
        onBlur: model.onBlur,
        children: input({
            ref: model.inputRef,                  // inputRef on actual <input>
            value: model.renderValue ?? '',
            onChange: e => model.noteValueChange(e.target.value),
            disabled: props.disabled
        })
    });
});
```

### Key Implementation Points

1. **Use `useHoistInputModel` hook** - Handles model creation, ref forwarding, and CSS class composition
2. **Pass `className` to wrapper** - `useHoistInputModel` composes validation/disabled classes into this
3. **Place `ref` on outer element** - The component ref goes on the wrapper div
4. **Place `model.inputRef` on `<input>`** - For focus/select support on the actual input element
5. **Wire `model.onFocus` and `model.onBlur`** - Required for commit-on-blur and validation display
6. **Call `model.noteValueChange()`** - On user input, triggers onChange and potential commit
7. **Use `model.renderValue`** - Returns appropriate value for display

## Related Packages

- [`/cmp/form/`](../form/README.md) - Form and FieldModel that inputs bind to
- `/desktop/cmp/input/` - Desktop input implementations
- `/mobile/cmp/input/` - Mobile input implementations
- `/desktop/cmp/form/` - Desktop FormField component
- `/mobile/cmp/form/` - Mobile FormField component
