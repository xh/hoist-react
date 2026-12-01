# Input Layout Plan

The plan for the v92 rework of Hoist's inputs. The work lands as a stack of seven draft PRs, each
mergeable and releasable on its own. This file is the current plan of record. The last PR deletes
it.

## Goal

One input box and one input layout, shared by desktop and mobile. The platforms differ only in
token values and a few `XH.isMobileApp` defaults, as the shared `Button` does. Each step leaves
less CSS than before, not more.

## Status

| PR | Branch | Scope | State |
|---|---|---|---|
| 1 [#5076](https://github.com/xh/hoist-react/pull/5076) | `input-layout` | Shared input box and "as input" triggers | Draft, measured |
| 2 [#5077](https://github.com/xh/hoist-react/pull/5077) | `input-layout-2` | Desktop InputGroup on the shared box | Draft, measured |
| 3 [#5078](https://github.com/xh/hoist-react/pull/5078) | `input-layout-3` | Shared text inputs, mobile on the shared box | Draft, measured |
| 4 [#5082](https://github.com/xh/hoist-react/pull/5082) | `input-layout-4` | Shared checkbox, switch and radio, forced colors | Draft, measured |
| 5 [#5084](https://github.com/xh/hoist-react/pull/5084) | `input-layout-5` | Input width and FormField layout | Draft, measured |
| 6 [#5087](https://github.com/xh/hoist-react/pull/5087) | `input-layout-6` | Validation and disabled states | Draft, measured |
| 7 [#5092](https://github.com/xh/hoist-react/pull/5092) | `input-layout-7` | Input size for buttons and inputs, with row context | Draft, measured |

Each PR branches from the one before it. Toolbox branch `input-layout`
([toolbox#984](https://github.com/xh/toolbox/pull/984)) carries the demo options, the Input Lab
and Hosts pages, and the measurement runner. Develop is merged into the stack as it moves.

## Done in PRs 1 to 4

- **One input box.** The `input-box` mixin (`cmp/input/impl/InputBox.scss`) draws the fill,
  radius, edge, hover, focus and disabled state, plus the forced-colors border and outline.
  InputGroup, TextArea and Select use it on both platforms.
- **One InputGroup** (`cmp/input/impl/InputGroup.ts`). The box is the container, with the left
  element, native input and right element in a flex row. No JS measuring. A press anywhere in the
  box focuses the input, except on interactive edge content.
- **One "as input" trigger style.** `.xh-button--as-input` in `Button.scss` serves Picker,
  IconPicker, DateRangePicker and GroupingChooser.
- **Shared components** in `@xh/hoist/cmp/input`: TextInput, NumberInput, TextArea, SearchInput,
  Checkbox, SwitchInput and RadioInput. Mobile DateInput and Select draw the shared box but stay
  platform components.
- **Edge tokens:** `--xh-input-height`, `--xh-input-padding-x`, `--xh-input-icon-inset` and
  `--xh-icon-gap`. Control tokens: `--xh-control-*`, `--xh-checkbox-*` and `--xh-switch-*`.
  Mobile values sit under `.xh-mobile`.
- **Forced colors** (OS contrast themes) work in light and dark for every input, with system
  colors only.
- **Mobile input styles** left `mobile/appcontainer/AppContainer.scss`, except one border rule
  (see Follow-ups).
- SCSS is about 760 lines shorter than `develop`.

## PR 5: input width and FormField layout

Today Hoist runs three width models, and several inputs ignore layout props. The fix, from the
approved width proposal (`input-width-proposal.md` in the harness reports):

- An input's root is its one sized element, and every inner layer fills it.
- The default width moves from JS (`withDefault(width, 200)`) to CSS, as `--xh-input-width` on the
  root. An explicit `width` or `flex` still wins.
- `--xh-input-width` is `auto` by default, on both platforms. An input fills a parent that stacks
  it, such as a block, a vbox or a FormField. Margins work as on any block.
- Each root has a natural width through CSS containment, `--xh-input-natural-width` (200px). In a
  row, such as an `hbox`, a toolbar or a panel header, or in a parent that sizes to its content,
  the input takes that width, as a native input takes its own. A Select or Picker does not shrink
  to its value. No floor overrides a set width. `flex: 1` fills a row.
- A FormField slot and a grid editor cell set `--xh-input-width: 100%`, so an input fills them
  even where they lay it out in a row.
- DateInput keeps its format-based width in a row. Pickers in a row size to their content, and the
  Picker menu is at least as wide as its trigger.
- Every root takes `style` and its layout props through `getLayoutStyle`, and layout props win.
- FormField becomes plain layout whose input slot fills. `width` on a FormField sizes the field,
  and `width` on the input sizes the input. This removes FormField's JS prop rewrite and its
  reach-in CSS. An inline field stays a flex row. The two-column grid in the width proposal is
  deferred, as the flex row gives the same layout.

It also fixes these Hosts findings:

- `flex` and `minWidth` do nothing on Picker and DateInput.
- DateInput does not fill a FormField, and TextArea drops from 100px to 49px in one.
- Inputs use three display types, so they sit differently in running text and follow a parent's
  `text-align`.
- A stretching `vbox` cannot stretch any input.

## PR 6: validation and disabled states

- One rule set on the box for disabled, read-only, invalid, warning, info and intent. Validation
  and intent edges take the rest edge's single 1px shadow shape, so no state shifts the layout,
  and a danger intent matches an invalid field.
- Picker and the other triggers gain the invalid, warning and info states they lack today.
- Simplify FormField's and `HoistInput.scss`'s validation rules.
- **Disabled look, decided:** the desktop look on both platforms, a disabled fill and muted text.
  Mobile drops its faded value, and a disabled Picker gains the fill it lacks today.

## PR 7: input size and row context

- **One size class.** In-scope desktop inputs take `size: ComponentSize`. `useInputSize` resolves
  the prop, else the row's size, else standard, and puts `xh-input--compact` or `xh-input--large`
  on the root. The class sets the input and control tokens from `--xh-input-{size}-*` and
  `--xh-control-{size}-*`, and the font. Standard has no class, except an explicit standard input
  in a compact row. Mobile inputs ignore `size`.
- **Row context.** A compact toolbar and a compact header provide `'compact'` through
  `ComponentSizeContext`, in `core/impl`. Popover and dialog content reset it. An input that wraps
  another passes its resolved size on, as DateInput, SearchInput and GridFindField do.
- **Buttons read the row too.** A Button takes its group's size, else its own, else the row's,
  else `Button.defaults.size`. ButtonGroupInput and CheckboxButton size through their Buttons.
- **SegmentedControl and IntentInput** take `size` and the row size. Their `compact` flag is
  deprecated.
- **One compact spec.** Compact buttons and inputs are 24px, with the compact button padding, a
  4px icon gap, a 6px icon inset and one fixed compact font, 0.9 x the base font (11.7px).
  Compact toolbars and panel, Dock and DashCanvas headers are 28px. All of it derives from
  `--xh-button-compact-height` and `--xh-font-size-compact-mult`. The large button font is fixed
  too.
- **Triggers** size from the input tokens, and their font follows the parent. They pass their
  resolved size to their Button. Their size types widen to `ComponentSize`.
- **Select** fits the input height at every size, through one shared rule.
- **Grid editors:** the editing cell sets the input tokens from the grid mode's cell padding,
  font and height. This replaces the per-mode rules in `Editors.scss`.
- **Natural width:** 160px standard, 140px compact and 190px large on desktop. Mobile keeps 200px.
- **Removed:** the compact toolbar's input and button rules, the compact header's button height,
  the compact trigger, step-button and banner button rules, the grid editor mode blocks and
  LoginPanel's 36px overrides. LoginPanel takes `size: 'large'`.
- **Input box vars:** the vars that draw the input's edge move from `--xh-form-field-*` to
  `--xh-input-*`, named for the color and width an app sets. The FormField label, message and
  layout vars keep their names.
- **Fixed:** the compact header inputs that stuck out of the bar, triggers that kept 13px in
  another font, Escape with the grid date editor's calendar open, which also cancelled the edit,
  and the FilterChooser popover's fixed 30px offset.

## Decisions

- **Delivery:** a stack of draft PRs, each with its own specs, docs, changelog fragment and
  upgrade notes. The changelog is a short overview, and details go in the v92 upgrade notes. The
  whole stack merges together, after sample upgrades of real apps. A layer need not be
  releasable alone. Add no temporary code to a layer when a later layer would remove it.
- **Imports:** shared inputs import only from `@xh/hoist/cmp/input`, as shared buttons do from
  `cmp/button`. The platform barrels keep interim re-exports (see Follow-ups).
- **Size model:** `size: ComponentSize`, not `compact` flags. `Picker.compact` is deprecated, and
  `IconPicker.compact` is removed.
- **Mobile sizes:** inputs stay 36px tall. The touch guidance of 44px or more goes to the density
  audit. Mobile insets are 10px, and the icon gap is the shared 6px. Mobile keeps its round
  checkbox and larger switch through tokens.
- **Triggers:** they take the input hover edge, keep their fill while open, and show intent.
- **Width:** see PR 5. An input fills a parent that stacks it, and takes its natural width in any
  row, including a bare `hbox`. PR 7 sets that width by size.
- **DateInput width:** a desktop DateInput keeps its format width in any parent, a FormField
  included, as a stretched date field reads poorly. `width` or `flex` makes it fill. Mobile
  DateInput fills, for full-width form rows.
- **NumberInput:** the shared `parseNumber` on both platforms. Its root takes all its layout props,
  as every input's does.
- **TextArea** commits on Enter on both platforms, without blocking the newline. Its class is
  `xh-text-area` everywhere.
- **Platform needs stay as props or defaults:** `autoCapitalize`, `inputMode`, the mobile search
  key, and the 16px mobile font.
- **No `createElement` aliases.** Components render with element factories.
- **Grid inline editing:** before PR 6, a dedicated harness covers every editor in every grid
  sizing mode: the Select and Date popovers, entry and exit paths, focus, states, clipping, and
  editor text and height against the cell. PRs 6 and 7 are gated on it.
- **Realistic forms:** a sizing page of designed forms, such as a trade ticket, built with plain
  code and no width overrides, shows that the defaults yield intended proportions.
- **Forced colors:** support OS contrast themes properly, in light and dark, with system colors
  only. A separate high-contrast app theme is its own project.

## How each PR is checked

- **Visual:** the Playwright runner in Toolbox (`client-app/e2e/input-layout/`,
  `pnpm test:input-layout`) measures every input, state, density, theme and zoom level on desktop
  and mobile. It covers the Input Lab, the Hosts page of unusual parents, the demo pages, grid
  editors and login. A full pass takes about 9 minutes. A PR is done when its compare against
  the previous PR's run shows only the changes that PR lists.
- **Keyboard:** tab order and focus indicators, Enter, Escape, arrow and Space behavior for
  every input, popover focus in and out, and grid inline editing. No regressions.
- **Forced colors:** a capture of edges, focus and checked states under emulated forced colors.
- **Review:** an independent code review of each PR. The PR fixes its findings before it opens.
- **Checks:** `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm changelog check`.

## Follow-ups, outside this stack

- **Interim re-exports.** The desktop and mobile input barrels re-export the shared inputs until
  @xh/hoist-chat-kit imports them from `cmp/input`. Its `input-layout` branch has the change. Then
  remove the re-exports, before v92 ships.
- **Mobile input border.** `AppContainer.scss` still draws a 1px border for SegmentedControl,
  CheckboxButton and ButtonGroupInput. It goes when they move onto the shared box.
- **Select merge:** about 560 copied lines, a fullscreen switch and a portal z-index conflict.
  Select also grows with a larger parent font, because its height comes from its content.
- **DateInput merge:** needs `TimePicker` in `cmp/` and a popover or dialog switch.
- **CheckboxButton, ButtonGroupInput and SegmentedControl** onto the shared box. Also `size` for
  Slider.
- **CodeInput box:** decide whether CodeMirror takes the input box or a lighter frame.
- **Comma-decimal keypads:** NumberInput's key filter blocks `,` on a keypad that types it as the
  decimal mark.
- **FormField:** a `minimal` field's validation tooltip covers the field below it on hover, and
  a read-only multi-value Select shows raw JSON.
- **Grid editors:** the Select, Number and Date editors' text sits 1 to 4px off the cell text.
- **JsonEditor:** a popup grid editor for JSON fields, deferred from PR 5. It needs the inline
  editor to focus inputs that have no native field, such as CodeInput, and a fix for a click
  inside it closing the popup. Veracity builds its own, on the same focus path.

## For the density audit (#5075)

- Side padding differs across controls: inputs 8px, standard buttons 10px, minimal and outlined
  buttons 5px plus a 1px border, compact buttons 8px or 4px, and large buttons 16px or 10px.
- Compact inputs inset icons 6px but text 8px.
- Mobile inputs at 36px fall short of the 44px touch target in Apple's and Material's guidance.
