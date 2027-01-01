# JsonDiff Package

## Overview

`JsonDiff` compares two or more JSON values and shows where they differ. Use it to show what
changed between a saved value and the current one, or how one setting differs across several
sources.

The comparison is structural. Two values that hold the same data are equal, whatever the order of
their keys or the formatting of their source text. An element inserted into an array is reported
as one added element, not as a change to every element after it.

Hoist uses it in two places. The desktop ViewManager menu shows the unsaved changes to the current
view. The Admin Console compares a config, preference or JSON blob across environments.

## Architecture

- **`diffJson`** and the other functions in `JsonDiffUtils.ts` do the comparison. They take
  parsed values and return a tree of `JsonDiffNode` objects. They have no dependency on a
  component or a model.
- **`JsonDiffModel`** holds the values to compare as `sources`, and exposes the comparison as
  `diff` and `changes`.
- **`JsonDiff`** is the desktop component. It renders a `JsonDiffModel` in one of two modes.

The model and the functions are in `@xh/hoist/cmp/jsondiff`. The component is desktop-only, in
`@xh/hoist/desktop/cmp/jsondiff`.

## Usage

### Show the changes between two values

Create a `JsonDiffModel` with two sources. The first is the base, and the component shows the
second as a change from it: each difference is labelled Added, Removed, Changed or Re-ordered.

```typescript
import {JsonDiffModel} from '@xh/hoist/cmp/jsondiff';
import {jsonDiff} from '@xh/hoist/desktop/cmp/jsondiff';

class OrderRulesModel extends HoistModel {
    @managed jsonDiffModel = new JsonDiffModel({
        sources: [
            {label: 'Saved', value: this.savedRules},
            {label: 'Draft', value: this.draftRules}
        ]
    });
}

const orderRulesDiff = hoistCmp.factory({
    model: uses(OrderRulesModel),
    render({model}) {
        return jsonDiff({model: model.jsonDiffModel});
    }
});
```

Leave `value` undefined for a source that does not exist. The component then reports the whole
value as one difference.

A value that changes type, such as `null` to an object, is also one difference. Its row is
labelled Changed, and expands to show the contents of the object or array.

### Compare more than two values

Pass one source for each value. The component adds a column for each, and labels a difference
as Differs or Missing, because the change has no direction.

```typescript
jsonDiffModel.sources = [
    {label: 'Development', value: devLimits},
    {label: 'UAT', value: uatLimits},
    {label: 'Production', value: prodLimits}
];
```

`sources` is observable. Assign a new array at any time and the component updates.

### Choose a display mode

| `mode` | Shows | Use for |
|--------|-------|---------|
| `tree` | A tree grid with a row for each property and a column for each source | Any number of sources. The comparison is structural. |
| `text` | The sources side by side as formatted JSON | Reading a change in context. Past two sources, each one shows its changes from the first. |

Text mode compares lines of text. It reports a re-ordered array as changed lines, where tree mode
reports one re-ordered array.

The toolbar of the component lets the user switch the mode and show the unchanged properties.
Pass `showToolbar: false` to hide it, and bind your own controls to `mode` and `changesOnly`.

### Match the elements of an array of objects

`diffJson` matches the elements of an array of objects by an identifying property, where every
element holds one with a distinct value. It then reports an inserted, removed or moved element as
such. `DEFAULT_JSON_DIFF_ARRAY_KEYS` lists the properties it tries. Set `arrayKeys` to match on
the properties of your own data.

```typescript
new JsonDiffModel({arrayKeys: ['ticker', 'id']});
```

An array with no such property is matched by position.

### Report on differences without the component

Call `diffJson` directly, or read `diff` and `changes` from a model.

```typescript
import {diffJson, listJsonDiffChanges} from '@xh/hoist/cmp/jsondiff';

const diff = diffJson([savedLayout, currentLayout]),
    changedPaths = listJsonDiffChanges(diff).map(it => it.path);
```

## Common Pitfalls

### Passing JSON text in place of a parsed value

`diffJson` compares two strings as two primitive values. Two strings that differ only in their
formatting are then reported as changed. Parse the text first.

```typescript
// ❌ Don't: compares the text
diffJson([savedJson, currentJson]);

// ✅ Do: compares the data
diffJson([JSON.parse(savedJson), JSON.parse(currentJson)]);
```

## Related Packages

- [`/cmp/viewmanager/`](../viewmanager/README.md) - saved views, whose unsaved changes it shows.
- [`/cmp/grid/`](../grid/README.md) - the tree grid behind tree mode.
