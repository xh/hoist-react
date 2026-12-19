---
name: xh-curate-changelog
description: Consolidate and curate the unreleased fragments in `changelog.d/` into one short, ordered release entry. Why this matters: each pull request writes its own fragment while the change is fresh in its author's mind, so a release assembles many entries that over-explain, repeat each other, and log trivial fixes. Readers then skim past the changes they must act on. TRIGGER when the user asks to curate, consolidate, trim, tighten or clean up the changelog or release notes, says the changelog is too long or bloated, or prepares a release. The `xh-upgrade-notes` skill runs this one. SKIP when adding one entry during development - use `pnpm changelog add`.
---

# Changelog Curation

Turn the fragments in `changelog.d/` into one curated fragment that reads as the release entry.

The readers are app developers and their agents, upgrading an app. They scan the entry to learn
three things: what they must change, what is new, and what now behaves differently. An agent also
searches it for a name that no longer resolves. Everything else, such as how a feature works,
why a fix was needed, and exact values, belongs in the upgrade notes, the package READMEs and the
doc comments. A short entry is not a goal in itself. It is what you get when each bullet carries
only what these readers need.

Read [`docs/changelog-format.md`](../../../docs/changelog-format.md) and load `xh:clear-writing`
first. Their rules for sections, voice, links and line length still apply.

## Steps

1. Back up the fragments and the assembled preview to the scratchpad, and note its word count.
   ```bash
   cp -R changelog.d <scratchpad>/changelog.d-before-curation
   pnpm -s changelog preview > <scratchpad>/preview-before.md
   ```
2. Read every entry. When a fact looks doubtful, such as an identifier, a default or a version,
   check it against the source or its commit, and fix it.
3. Write the curated entry to `changelog.d/00-curated.md`, using the rules below. The tool reads
   fragments in name order, so this file stays first. Fragments merged after curation append
   below it, which shows what still needs to be folded in.
4. Delete every other fragment except `README.md`. One file gives you control of the order of
   every bullet. The originals stay in git history and in the backup.
5. Account for every original entry. Each one is kept, merged into another bullet, or cut on
   purpose. Check above all that every action under Breaking Changes survives: you can cut its
   explanation, but never the action, the old and new names, or the codemod path.
6. Run `pnpm changelog check` and `pnpm changelog preview`, and lint the fragment with the
   `xh:clear-writing` linter.
7. Present the preview. Report the word count before and after, and list what you cut, by
   category, so the user can restore anything. Do not commit. The user reviews first.

If `00-curated.md` already exists from an earlier pass, fold the newer fragments into it the same
way.

The upgrade notes need the detail that curation cuts. Write them from the original fragments, in
the backup or in git history, not from the curated entry.

## What to keep

- **Every action an app must take**, under Breaking Changes. Name the old and new identifiers,
  the required version, and any codemod. Agents search for the old names, so keep them exact.
- **The opt-out for a changed default.** If a component now behaves differently, name the prop
  or setting that restores the prior behavior.
- **Headline features.** Name the class, prop or method a reader would search for, and say in one
  clause what it does. Link its README for detail.
- **Visible behavior changes**, such as a new default, a new delay, or a component that now sizes
  differently. Apps may need to check their UI.
- **Fixes a user or developer could notice.** Name the component and the symptom.

## What to cut

- **Exact values.** Pixel sizes, font weights and delays, with their before and after. "Changed
  headings to smaller sizes" is enough. The upgrade notes give values when an app must act on
  them.
- **Rationale and history.** Why the old behavior existed, what workaround a change replaces, and
  phrases such as "as before" or "from bold".
- **Mechanism.** How a fix works, which internal option it sets, which DOM it renders.
- **API inventories.** A list of every method or option of a new class. Name the class and its
  main use, and let the README and doc comments cover the rest.
- **Things that did not change**, and restated defaults that match the prior behavior.
- **Minor CSS vars and classes** that apps are unlikely to set or target, such as new BEM element
  classes or a var for one small detail.
- **Internal visual changes**, such as a restyled Admin Console tab. Keep admin features that
  admins use.
- **Internal changes and polish** that apps never see, such as code reorganization, refactors
  and minor tweaks.
- **Fixes to features that are new in this release.** The released feature never had the bug.
- **Fixes nobody would notice**, such as a missing class on an internal element.
- **Duplicates.** A fix that restates a breaking change, or a style entry that repeats a feature.

When in doubt, ask: would an app developer or an agent act on this, or miss it if it were gone?
If not, cut it.

## How to consolidate

- **Merge entries about one feature.** Fragments for a large feature often arrive as several
  bullets across sections: the feature, its props, its CSS vars, and fixes to it. Write one or two
  bullets: what it is, and what an app does with it.
- **Merge fixes in one area** into one bullet when each fix fits in a clause, such as several
  fixes to one component or several mobile fixes.
- **Group single-prop additions** in one bullet: "Added `Foo.bar`, `Baz.qux` and `Quux.corge`."
- **Group type renames and removals** in one breaking bullet when none needs its own instruction.
- **Keep each bullet to one or two lines**, three at most. Use sub-bullets only for one breaking
  change that needs several distinct actions.

For example, these fragment bullets:

```markdown
* Added `Widget.collapsible`, which shows a toggle in the header. Default false, as before.
* Added `--xh-widget-toggle-size`, default 16px, and the `xh-widget__toggle` class.
* Added `Widget.onToggle`, `Widget.toggleIcon` and `Widget.toggleTooltip`.
* Fixed the new `Widget` toggle not turning in the dark theme.
```

become one:

```markdown
* Added `Widget.collapsible`, which shows a toggle that collapses the widget to its header.
```

## Order

Use the section order in `changelog.d/config.json`. Within a section:

1. **Breaking Changes:** library and tool requirements first, then renames that have a codemod,
   then behavior changes, then removed and renamed APIs.
2. **New Features and Bug Fixes:** the largest or most visible items first. Then group the rest by
   area: grids, charts, Cube, forms and inputs, menus, popovers and tooltips, tabs, other
   components, mobile, Admin Console, then routing and infrastructure.
3. **Styles:** changes that alter an app's look first, then new vars and classes.
4. **Libraries:** major and minor version bumps only, as `docs/changelog-format.md` describes.

## Release-level content

Leave the difficulty rating, the upgrade-notes sentence and `####` topic groups out of the
fragment, because `pnpm changelog check` fails on them. Add them after `pnpm changelog release`,
as the `xh-upgrade-notes` skill describes.
