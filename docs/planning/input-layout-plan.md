# Input Layout Plan (branch `input-layout`)

Working plan for a v92 rework of Hoist's text-like inputs, delivered as phased PRs. The last PR
deletes this file.

## Goal

One input box and one input layout, shared by desktop and mobile. The platforms differ only in
token values and a few `XH.isMobileApp` defaults, as the shared `Button` does.

## Why

- Desktop draws the input box on the native `<input>` and lays icons and buttons over it. JS then
  measures those elements to pad the text (`InputGroup.ts`). This is a Blueprint-era design.
- Mobile already draws the box on a container, with the edge elements side by side and no
  measuring. Its four text inputs copy the same SCSS.
- Desktop has three box implementations: InputGroup, Select's control, and four copies of a
  "button styled as input" block (GroupingChooser, Picker, IconPicker, DateRangePicker).
- Validation mixes 1px borders (which shift layout) and box-shadows across inputs.
- Most desktop/mobile component pairs are copy-paste drift, not platform design. Mobile copies
  miss props (`id`, `inputRef`, `autoFocus`) and carry bugs (a hand-rolled number parser,
  SearchInput committing `''`).

## Target

- **Box.** The container draws the box: background, radius, height, and the edge as an inset
  box-shadow in every state. Focus uses `:focus-within`. Disabled, read-only, invalid, warning,
  info and intent are classes on the box. No state uses a border.
- **InputGroup** moves to `cmp/input/impl/`. It renders a flex container with an optional left
  element, the `<input>` (or custom content), and an optional right element, all in normal flow.
  No JS measuring. A mousedown on the box outside the input focuses it, except on edge buttons.
- **Edge layout.** Edge content sits `--xh-input-icon-inset` from the edge, with `--xh-icon-gap`
  between items and before the text. Icons are as wide as their glyph (`--fa-width: auto`). Icon
  buttons get a larger click area from padding offset by an equal negative margin.
- **Tokens** (both platforms, mobile values under `.xh-mobile`): `--xh-input-height`,
  `--xh-input-font-size`, `--xh-input-padding-x`, `--xh-input-icon-inset`, `--xh-icon-gap`.
  Values stay as they are today. Choosing new values belongs to the density audit.

## Scope

**In this branch**

1. Shared box styles and tokens.
2. Shared InputGroup.
3. Merged into `cmp/input`, re-exported from the desktop and mobile barrels:
   - TextInput, with SearchInput kept as a thin preset (`type: 'search'`, search icon, clear
     button).
   - NumberInput, on desktop's model and the shared `parseNumber`.
   - TextArea.
   - Checkbox, SwitchInput and RadioInput, by moving `Control.ts` and its styles out of
     `desktop/styles/Inputs.scss`.
4. DateInput: desktop picks up the merged TextInput. Mobile DateInput moves onto the shared
   InputGroup and box, but stays a separate component.
5. Select (both platforms): shared box styles on its control. Structure unchanged.
6. The four input-style triggers use the shared box. The copied blocks go.
7. Input size. Inputs take `size: ComponentSize`, and Toolbar provides a size through context, as
   `ButtonGroupContext` does for Button. This replaces the `.xh-toolbar--compact` input overrides
   and the per-component `compact` flags.

**Follow-up branches**

- Select merge (about 560 copied lines, a fullscreen switch, a portal z-index conflict).
- DateInput merge (needs `TimePicker` in `cmp/` and a popover/dialog switch).
- CheckboxButton (trivial), ButtonGroupInput (mobile bugs), SegmentedControl (CSS work).
- Density and typography audit (see TODOs below).
- Comma-decimal keypads. On a mobile keypad that types `,` as the decimal mark, NumberInput's
  key filter blocks the comma, so a user there cannot enter a decimal. Hoist's number parsing
  assumes `.` today.
- Label gap on a control with no label. A checkbox, switch or radio pads past its indicator by
  `--xh-control-label-gap` even with no label, so it sits off center in a centered cell, such as
  mobile ZoneMapper's checkbox columns. Pad only when a label is present.
- Interim re-exports. The desktop and mobile input barrels re-export the shared inputs only
  until @xh/hoist-chat-kit imports them from `@xh/hoist/cmp/input` (its `shared-input-imports`
  branch). Remove them before v92 ships.
- Mobile input border. `mobile/appcontainer/AppContainer.scss` still draws the 1px border of
  inputs that do not use the shared box: SegmentedControl, CheckboxButton and ButtonGroupInput.
  It goes when they move onto the box.
- CodeInput box. The CodeMirror editor draws no edge, so it can look unfinished beside other
  inputs. Decide whether it takes the input box, or a lighter frame, since it is a different
  kind of input. It may have reasons to stay frameless, for example when it fills a panel.
- `size` for the controls outside this branch: IntentInput, SegmentedControl, Slider and the
  other inputs listed above, as each one is reworked.

## Resolved decisions

- NumberInput uses desktop's model and the shared `parseNumber` on both platforms.
- TextArea commits on Enter on both platforms. The handler does not block the newline.
- Default widths: see PR 5. Inputs fill by default on both platforms, and rows set a finite width.
- TextArea uses the class `xh-text-area` on both platforms. Mobile `xh-textarea` is a breaking
  change.
- Mobile inputs change from a 1px border to an inset box-shadow edge.
- Real platform needs stay as props or defaults: `autoCapitalize`, `inputMode`, `type=search`,
  the 16px mobile input font, default widths.
- Size follows the `ComponentSize` model, not `compact` flags. An input's compact size reads
  input tokens, not Button's compact values. A shipped `compact` flag (Picker, IconPicker) is a
  breaking change, softened by a deprecation that converts `compact: true` to `size: 'compact'`.
  No new `compact` flags.

## Phases

Each phase ends with a scripted measurement and screenshot pass against the phase 0 baseline.
A phase is done when the pass shows only the changes that phase intends.

Each phase also runs a keyboard pass against a reference taken on the PR 1 tree: tab order and
focus indicators, Enter, Escape, arrow and Space behavior for every input, popover focus in and
out, and grid inline editing. Keyboard handling and tab navigation must not regress.

0. **Baseline.** Script measurements and screenshots in Toolbox for every affected page, light
   and dark, default and compact, every state:
   - Desktop: input demos, forms, grid toolbars, login, inline grid editors, DateRangePicker,
     GroupingChooser, Picker, IconPicker.
   - Mobile: input demos and forms.
1. **Shared box.**
   - 1a. One box stylesheet, `cmp/input/impl/InputBox.scss`, for rest, hover, focus and
     disabled. It reads the `--xh-input-*` and `--xh-form-field-*` vars. Add desktop
     `--xh-input-height` (30px). Put the hover edge under `@media (hover: hover)`. Apply to Select
     and TextArea. Expect no desktop change.
   - 1b. Shared "as input" trigger rules. One `.xh-button--as-input` class in the box stylesheet
     replaces the four copies in Picker, IconPicker, DateRangePicker and GroupingChooser. Add
     `--xh-input-hover-bg` and `--xh-input-active-bg`, with today's color-mix values. Pad with
     `--xh-input-padding-x` and `--xh-input-icon-inset`. Win on specificity, not `!important`.
     Each component keeps its own class only for layout. All four take `size`, which maps to a
     compact variant of the shared class at today's compact values. Picker and IconPicker
     deprecate `compact` and convert it to `size: 'compact'`. Intended changes: triggers take the input hover edge as well as the hover fill. All four
     get intent styling: edge, icon color and tinted hover and active fills, as Picker has today
     from `--xh-input-intent-<name>-box-shadow`.
     Verify every state, compact, each intent, light and dark, and a re-tint on Toolbox
     System > Theme.
2. **Shared InputGroup on desktop.** Move it to `cmp/`, drop the measuring, move the box to the
   container. Switch TextInput and NumericInput. Delete the replaced Blueprint CSS in
   `Inputs.scss`. Expect no desktop change.
   Gate: before this phase, add a "Hosts" section to the Toolbox lab and measure it on the
   phase 1 tree. It hosts inputs in reasonable but unusual parents: flex rows that fill or
   shrink, stretch and start alignment, grid and table cells, FormField variants, dialogs and
   headers, inherited font size, line height, alignment and `nowrap`, inline text beside a
   label, `overflow: hidden`, a scaled parent, and crowded edges. Also measure the lab at 90%,
   110% and 125% browser zoom. Phase 2 and every later phase must match it, or show only listed
   changes. Fix a failure in the shared code, not with a special case for one parent.
3. **Merge TextInput, NumberInput, TextArea, SearchInput.** Mobile switches to the shared
   components. Expect only the border-to-shadow change on mobile.
4. **Control family.** Move `Control.ts` and its styles to `cmp/input`. Merge Checkbox,
   SwitchInput and RadioInput, with mobile sizes under `.xh-mobile`.
5. **Mobile DateInput** onto the shared InputGroup and box.
6. **States.** One rule set for disabled, read-only, invalid, warning, info and intent on the box.
   Simplify FormField and `HoistInput.scss`. This fixes the 1px validation shift. Validation and
   intent edges take the rest edge's single 1px shape, so a danger intent matches an invalid
   field. Disabled differs by platform today: desktop uses a disabled fill and muted text, and
   mobile fades the value and keeps the well and edge. Choose one from the baseline screenshots
   with the owner before this phase.
7. **Input size.** The box takes a size class, with compact and large input tokens set to
   today's values. All inputs in scope take `size: ComponentSize`. Toolbar provides a size
   through context, as `ButtonGroupContext` does for Button. A compact toolbar provides
   `'compact'`, and an explicit `size` prop wins. A panel header provides a size too: a compact
   header (`compactHeader`) provides `'compact'`. Today a compact header shrinks only its own
   height, title and icon, and its items keep the standard size. Check that standard inputs fit
   a standard panel, dock and dialog header.
   LoginPanel's 36px inputs (`--xh-input-height` in LoginPanel.scss) become `size: 'large'`. Expect no change: a compact toolbar must
   measure as it does in the baseline.
8. **Cleanup.** Remove overrides now covered by the system: compact toolbar (now replaced by the
   size context), grid editors, GridFindField, LoginPanel, control groups, `DateInput.scss`.
9. **Tests and docs.**
   - Point existing specs at the shared components and run them on both platforms
     (`initTestAppAsync({isMobileApp: true})`). Add a spec that the input has no inline padding.
   - Update the input READMEs.
   - Changelog fragments: Styles, Breaking Changes.
   - v92 upgrade notes: app CSS that styles `.xh-input-group__input` (border, background, focus)
     moves to the box; mobile `xh-textarea` becomes `xh-text-area`; mobile inputs use a shadow
     edge; Picker and IconPicker `compact` becomes `size: 'compact'`; inputs in a compact
     toolbar size from its context.
   - Specs: the toolbar size context, an explicit `size` winning over it, and the deprecated
     `compact` conversion.

## Work already on the branch (WIP checkpoint a7d22a7ee)

- `--xh-icon-gap` replaces `--xh-button-gap` and the input icon gap. Button icons size to their
  glyph.
- Input tokens `--xh-input-padding-x` and `--xh-input-icon-inset`. Icons are 1em, left and right
  edges are symmetric.
- Select, GroupingChooser and DateInput follow the edge layout. DateInput's default width uses
  the tokens.
- Old Blueprint icon rules and their font properties removed. Compact toolbar and LoginPanel
  overrides removed.
- Toolbox (separate repo, uncommitted): `Demo.scss` drops the affix padding the old layout needed.

Phase 2 replaces some of this, notably the absolute left icon and the edge padding math.

## Host findings (hosts-ref, on the phase 1 tree)

The Hosts lab found these on today's code. They are not regressions. Each goes to a phase:

- Phase 2: Select grows with the parent's line height (38px at line-height 2), and its value
  follows the parent's `text-align`. Its control sets its own line height and alignment.
- Select merge follow-up: Select grows with a larger parent font (35px at 18px), because its
  height comes from its content. A fixed height needs care for multi-select tags.
- Phase 6: Picker shows no invalid, warning or info state.
- Phase 7: a compact panel header is 28px tall, and the 30px inputs and buttons in it stick out
  1px above and below.
- Phase 7: Picker keeps a 13px font in an 18px or 11px parent, while the other inputs take the
  parent's size. The size tokens set the font, so both follow one rule.
- PR 5 (width): `flex` and `minWidth` do nothing on NumberInput, Picker and DateInput. DateInput does
  not fill a FormField. TextArea drops from 100px to 49px in a FormField. Inputs are inline-block,
  flex or inline, so they sit differently in running text and follow the parent's `text-align`.
  A stretching vbox stretches nothing, because every input has a fixed default width.
- Follow-up, not this work: a `minimal` FormField's validation tooltip covers the field below it
  on hover.

## TODOs for the density audit

- Side padding differs across controls: inputs 8px; standard buttons 10px; minimal and outlined
  buttons 5px (plus 1px border); compact-size buttons 8px or 4px; large buttons 16px or 10px;
  compact toolbar buttons 5px.
- Compact inputs inset icons 4px but text 8px.
- GroupingChooser shifts 2px between its input and button modes because of the above.
- Right-edge right-alignment drifts up to 0.4px (`clientWidth` rounding). Phase 2 removes the
  measuring, which fixes this.
- Autofill tint: with the box on the container, it covers only the text area. Check its shape.
- Two compact heights: `Button` `size: 'compact'` is 24px, while compact toolbar items and the
  compact "as input" triggers are 20px. DateRangePicker's compact step buttons patch over this.

## After the theme refresh

The theme refresh (#5056) merged before phase 0. What it changed for this plan:

- The edge is one 1px inset `--xh-form-field-box-shadow`. Hover has its own stronger edge,
  `--xh-form-field-hover-box-shadow`. Focus is a 2px inset ring. The box has a hover state.
- `Inputs.scss` has a Blueprint layer (`--xh-base-*`, fixed 4px, 14px and 30px) under a Hoist
  layer (`--xh-input-*`, `--xh-form-field-*`). Phase 2 folds them into one rule set.
- Mobile draws a 1px border in the outline color. Focus recolors it. Merging onto the box gives
  mobile the 2px focus ring, as well as the shadow edge.
- Control styles now use the primary fill when checked, have forced-colors rules, and read
  `--xh-checkbox-border-color` and `--xh-switch-track-bg`. Phase 4 moves them as they are.
- Follow-up, out of scope: the `--xh-form-field-*-box-shadow` vars style the input box, not
  FormField. Rename them in a later branch.

## Delivery in phased PRs

Land the work as a series of PRs. Each one is mergeable and releasable on its own, adds value,
and carries its own specs, README updates, changelog fragments and upgrade notes. Phase 9 applies
to every PR, not only the last. No big-bang branch.

1. **PR 1 - shared box and triggers.** The WIP edge layout plus phase 1: the box mixin, the shared
   "as input" trigger rules, and `size` on the four triggers with `compact` deprecated.
2. **PR 2 - desktop InputGroup.** Phase 2.
3. **PR 3 - mobile text inputs.** Phases 3 and 5: the merged TextInput, NumberInput, TextArea and
   SearchInput, and mobile DateInput on the shared box.
4. **PR 4 - controls.** Phase 4.
5. **PR 5 - input width and FormField layout.** The approved width proposal
   (`input-width-proposal.md` in the harness reports):
   - An input's root is its one sized element. Every inner layer fills it.
   - The default width moves from JS to CSS, as `--xh-input-width` on the root. An explicit
     `width` or `flex` still wins.
   - Inputs fill their parent by default, on both platforms. This replaces the resolved decision
     to keep platform-dependent default widths.
   - A toolbar and a panel header's items set `--xh-input-width` to a finite token, so an input
     there does not take the whole row. The token stays 200px. The density audit may change it.
   - A bare `hbox` sets nothing. An input there with no width fills, and the upgrade notes name
     that pattern.
   - DateInput keeps its format-based width in a row. FormField becomes plain layout.
6. **PR 6 - states.** Phase 6, on the simpler FormField.
7. **PR 7 - input size.** Phases 7 and 8: `size` on all inputs, the toolbar and panel header size
   context, and the cleanup it allows. It shares the row-context mechanism with PR 5.

Width comes after PRs 3 and 4, so it changes one shared copy of each input, not a desktop and a
mobile copy. It comes before states and size, which then build on the simpler FormField and the
row context.

The PRs stack: each branches from the one before it and opens as a draft. Its first step is a
fresh baseline. This plan stays in `docs/planning/` until the last PR, which deletes it.

## Sequencing

- Hold until the theme-refresh branch merges to `develop`. It changes the shared stylesheets
  heavily (mostly color).
- Then merge `develop` into `input-layout` and resolve conflicts in `styles/vars.scss`,
  `desktop/styles/Inputs.scss` and the input SCSS.
- Re-take the phase 0 baseline after that merge, not before.
