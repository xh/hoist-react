# Cube Package

| Section | Description |
|---------|-------------|
| [Overview](#overview) | Architecture, dimensions vs. measures, CubeField configuration |
| [Creating a Cube](#creating-a-cube) | Field definitions, data loading |
| [Built-in Aggregators](#built-in-aggregators) | SUM, AVG, MIN, MAX, and counting aggregators |
| [Derived Fields](#derived-fields) | Products and ratios computed from other fields |
| [Custom Aggregators](#custom-aggregators) | Extending `Aggregator`, weighted averages via aggregator state |
| [Querying with Views](#querying-with-views) | Grouped queries, grand totals, leaf drill-down, dynamic updates |
| [Accessing View Data](#accessing-view-data) | Connected stores vs. direct result access |

## Overview

The `/data/cube/` package provides a client-side OLAP-style aggregation engine. A `Cube` wraps
a flat collection of leaf-level records and supports creating `View`s via structured `Query`
objects that filter, group, and aggregate the source data into hierarchical results.

| Class | Purpose |
|-------|---------|
| **Cube** | Aggregation engine holding source data and creating Views |
| **CubeField** | Field metadata extending `Field` with dimension/aggregator config |
| **Query** | Immutable specification of dimensions, filters, and output options |
| **View** | Observable query result, optionally auto-updating connected Stores |

Fields are defined as `CubeField`s — each marked as either a **dimension** (groupable category)
or a **measure** with an `Aggregator` (e.g. SUM, AVG). Views produce hierarchical results ready
for use in tree grids, treemaps, and other visualizations.

For the core data layer (Store, Field, Filter, Validation), see the
[data package README](../README.md).

## Creating a Cube

```typescript
import {Cube} from '@xh/hoist/data';

const cube = new Cube({
    fields: [
        // Dimensions - can be grouped on
        {name: 'region', isDimension: true},
        {name: 'product', isDimension: true},
        {name: 'year', isDimension: true},

        // Measures - aggregated values
        {name: 'revenue', type: 'number', aggregator: 'SUM'},
        {name: 'quantity', type: 'int', aggregator: 'SUM'},
        {name: 'avgPrice', type: 'number', aggregator: 'AVG'}
    ]
});

await cube.loadDataAsync(salesData);
```

A Cube maintains an internal `Store` of the leaf-level records loaded into it. Tune that Store via
`CubeConfig.store` - notably with `digestSpec`, recommended whenever the source can supply a cheap
per-row digest, as it preserves record identity for unchanged rows across loads and updates and so
allows connected Views to reuse their generated rows:

```typescript
const cube = new Cube({
    fields: [...],
    idSpec: 'orderId',
    store: {digestSpec: 'rev'}
});
```

## Built-in Aggregators

| Aggregator | Description |
|------------|-------------|
| `'SUM'` | Total of non-null values |
| `'SUM_STRICT'` | Total only if all non-null |
| `'AVG'` | Average of non-null values |
| `'AVG_STRICT'` | Average only if all non-null |
| `'MIN'` | Minimum value |
| `'MAX'` | Maximum value |
| `'MEDIAN'` | Median of non-null values over all leaves |
| `'UNIQUE'` | The value shared by all children, or null if they differ |
| `'SINGLE'` | The value of the only child, or null if there is more than one |
| `'NULL'` | No aggregation, the same as leaving `aggregator` unset |
| `'DERIVED'` | The field's `derivedFn`, run on the row's own aggregates - see [Derived Fields](#derived-fields) |
| `'LEAF_COUNT'` | Count of leaf records |
| `'CHILD_COUNT'` | Count of immediate children |
| `'EXTERNAL'` | The value passed to the Cube for the group - see [External Aggregates](#external-aggregates) |
| `WeightedAverageAggregator` | Average weighted by a second field, e.g. price by quantity |
| `SumIfSameAggregator` | Total only if all leaves with a value share a second field, such as a currency |
| `MaxByAggregator` | The value of the leaf with the greatest value of a second field, such as the latest price by date |
| `MinByAggregator` | The value of the leaf with the least value of a second field |
| `KeyedUniqueAggregator` | A value that belongs to a coarser key than its leaves, such as a fund's NAV on each position - see [Keyed Values](#keyed-values) |

Leave `aggregator` unset for a field that should not be aggregated - its value is null on parent
rows. Use `'NULL'` where a value is needed to say so, e.g. to override a shared field spec that
falls back to a default aggregator when none is set.

`WeightedAverageAggregator` takes the name of its weight field, so is instantiated per field rather
than aliased by token: `{name: 'price', aggregator: new WeightedAverageAggregator('qty')}`. It
reads the weight from each leaf's source record, so the weight field need not be queried, unless a
View groups by the averaged field. Then query the weight field too, with `SUM`. The weight field
must still be a Cube field. The aggregator updates incrementally on a change to either field. The
average is null if the total weight is within a tolerance of zero. The default is that of
[`snapToZero()`](#derived-fields). To suit the units of the weight, pass
`new WeightedAverageAggregator('qty', {weightTolerance: 0.01})`.

`SumIfSameAggregator` takes the name of the field its leaves must share in the same way:
`new SumIfSameAggregator('currency')`.

`MaxByAggregator` and `MinByAggregator` give the value of the leaf with the greatest or least value
of a second field, read from each leaf's source record: `new MaxByAggregator('date')` gives the
latest price, and `new MaxByAggregator(['date', 'time'])` orders by several fields in turn. Leaves
tied for the winning sort value give their value if they agree, and null if they disagree.

A field is never aggregated at or below the level at which it is applied as a dimension - rows
there publish the dimension value, and rows above aggregate over those values, one per grouped row.
`MIN`, `MAX` and `UNIQUE` remain meaningful for such a field; `SUM` and `AVG` do not. To average a
field you also group by, add a second measure field over the same value.

## Derived Fields

A field with a `derivedFn` computes its value from the fields named in its `dependsOn`. See
[Derived Fields](../README.md#derived-fields) in the data README for the basics. In a Cube, the
`aggregator` decides what happens above the leaves:

| `aggregator` | Leaf rows | Group rows and pivot cells | Use for |
|--------------|-----------|----------------------------|---------|
| Any aggregator | Derived | Aggregated from the leaf values | Products: market value, notional |
| `'DERIVED'` | Derived | Derived from the row's own aggregates | Ratios: P&L in bps, margin, VWAP |
| Unset or `'NULL'` | Derived | Null | Labels that apply to a leaf only |

```typescript
import {snapToZero} from '@xh/hoist/utils/js';

{name: 'pnl', aggregator: 'SUM'},
{name: 'mktVal', aggregator: 'SUM', dependsOn: ['qty', 'price'], derivedFn: d => d.qty * d.price},
{
    name: 'pnlBps',
    type: 'number',
    aggregator: 'DERIVED',
    dependsOn: ['pnl', 'mktVal'],
    derivedFn: d => (d.pnl / snapToZero(d.mktVal, 0.01)) * 10000
}
```

**Use `snapToZero()` on a denominator that can net to zero.** Rounding can leave a sum slightly off
zero, both when long and short values offset and after updates that close every position in a group.
A ratio over that remainder is huge. `snapToZero()` returns 0 for a value within a tolerance of
zero. The division then gives `NaN` or `Infinity`, which a field with `type: 'number'` reads as null.
The default tolerance of `1e-6` catches typical rounding remainders. Pass a larger one to suit the
units of the field, such as a cent for the market value above, or if the totals are very large. Pass
a smaller one if real values can be below the default, such as amounts held in billions. Use
`snapToZero()` also before you test a sum for zero or for its sign.

**A product needs `aggregator: 'SUM'`.** Take two positions, 2 at $10 and 3 at $20, with `qty` and
`price` both summed. Their market value is 20 + 60 = 80. With `'DERIVED'`, the group row runs the
function on its own totals and shows 5 * 30 = 150:

```typescript
// ✅ Do: derive at the leaves, then sum - the group shows 80
{name: 'mktVal', aggregator: 'SUM', dependsOn: ['qty', 'price'], derivedFn: d => d.qty * d.price}

// ❌ Don't: derive from the group's totals - the group shows 150
{name: 'mktVal', aggregator: 'DERIVED', dependsOn: ['qty', 'price'], derivedFn: d => d.qty * d.price}
```

A ratio over a value that belongs to a coarser key divides by a `KeyedUniqueAggregator` field, which
counts each key once. With the `nav` field from [Keyed Values](#keyed-values), this gives P&L in bps
of NAV on every row that has a NAV:

```typescript
{
    name: 'pnlNavBps',
    aggregator: 'DERIVED',
    dependsOn: ['pnl', 'nav'],
    derivedFn: d => (d.nav ? (d.pnl / d.nav) * 10000 : null)
}
```

Many calculations across several fields need no custom aggregator. Sum the parts at the leaves, then
derive the result from those sums on every row. A volume-weighted average price (VWAP) takes two
sums and a ratio:

```typescript
{name: 'qty', aggregator: 'SUM'},
{name: 'priceQty', aggregator: 'SUM', dependsOn: ['price', 'qty'], derivedFn: d => d.price * d.qty},
{
    name: 'vwap',
    type: 'number',
    aggregator: 'DERIVED',
    dependsOn: ['priceQty', 'qty'],
    derivedFn: d => d.priceQty / snapToZero(d.qty)
}
```

Conditional sums and variance work the same way. Every part uses a built-in aggregator, so the View
stays on its incremental update path.

* A Query that includes a `'DERIVED'` field also includes the fields it reads, because its group rows
  need them. Other derived fields add nothing to the Query, because the Cube computes their leaf
  values.
* Derived fields update incrementally. A change to an input alone updates the fields derived from
  it, and the View reports them as changed to connected stores.
* A wrong `dependsOn` gives wrong values with no error. If the function reads a field that
  `dependsOn` does not name, an update to that field can leave totals and grid cells stale. A Query
  that does not include that field reads it as undefined on group rows.
* A field derived on group rows sees only that row's values. An input with no aggregator is null
  there, and a dimension has a value only where the row is grouped by it.
* An aggregator can read a derived field as its second field, such as
  `new WeightedAverageAggregator('absQty')` with an `absQty` derived from `qty`.
* Set `type: 'number'` on a derived field that aggregates, so that a `NaN` or `Infinity` result reads
  as null. Without the type, a total that takes in a `NaN` can stay `NaN` after the leaf is
  corrected.
* A connected store that declares a field with a `derivedFn`, as when it shares field specs with the
  Cube, must set `projectionOnly: true`. It then adopts the View's values. Without the flag it would
  run the function again on group rows and show wrong values, so the View throws on connection.
* An explicit `'DERIVED'` overrides any default aggregator from `Cube.fieldDefaults`.
* A derived field cannot be a dimension. A field derived on group rows cannot set `canAggregateFn`,
  which applies only to aggregation.

## Keyed Values

A value copied onto leaves from a coarser key - a fund's NAV on each of its positions, as a join
writes it - must not be summed, or each fund counts once per position. Give the field a
`KeyedUniqueAggregator` with the fields that identify its key:

```typescript
{
    name: 'nav',
    aggregator: new KeyedUniqueAggregator({keyFields: ['fund'], acrossKeys: 'SUM'})
}
```

Each key takes the unique value of its leaves, or null if they disagree. Every group row, the root
included, then follows one rule:

* A row with a structural key shows the key's value. A key is structural where the View's shape
  fixes it: on a row grouped by the key or under such a row - a fund row, or a sector row under a
  fund - and on any row of a View whose filter pins the key, such as `fund = 'A'`. With
  `useNonStructuralKey: true`, so does any row whose leaves happen to share one key - a sector that
  holds a single fund.
* Any other row combines its keys' values once each with `acrossKeys` - `SUM` or `AVG` for the
  NAV of the funds it holds, `MIN` or `MAX` for a limit or a date. Without one, the row is null.

A filter pins a key field with an `=` clause on a single value, alone or joined to other clauses by
AND. Only the query's filter counts, not a filter on a Store the View loads. Sibling rows need not
sum to their parent: each fund row under a trader shows the whole fund's NAV.

`useNonStructuralKey` matters only without `acrossKeys`, which gives a single key's value
either way. It tests the key and not the value, so two funds with the same NAV still count as two -
where `UNIQUE` would show the value they share. If the data source sends the value apart from the
leaves, copy it onto them before loading the Cube.

## External Aggregates

Some measures only the data source can roll up, such as VaR, or a return over a window. Give such a
field the `'EXTERNAL'` aggregator, and pass its group values to the Cube as `ExternalAggregate`s:
each one a `dims` object of the dimension values that define a group, and the `values` for that
group by field name. `{dims: {}}` is the grand total.

```typescript
await cube.loadExternalAggregatesAsync(
    [
        {dims: {}, values: {var95: 1.4e6}},
        {dims: {fund: 'Alpha'}, values: {var95: 9.1e5}},
        {dims: {fund: 'Alpha', strategy: 'Macro'}, values: {var95: 4.2e5}}
    ],
    {riskAsOf: Date.now()}
);
```

* A group row reads the entry for the dimensions applied at its level, in any order - the
  `{fund, strategy}` entry above serves a View grouped by strategy, then fund, too. Leaf rows keep
  their own values. A row with no entry shows null.
* External values come from their own source, apart from the data. `loadExternalAggregatesAsync()`
  replaces them all, and `updateExternalAggregatesAsync()` merges into existing entries field by
  field. An update with a null value removes it. Loading or updating the data leaves them as they
  are.
* When both arrive together, load them in one update with
  `cube.loadAsync({data, info, externalAggregates, externalInfo})`.
* Each source keeps its own keys in `Cube.info`. A load of the data replaces only the info given
  with the data, and a load of external aggregates only theirs. Give the two distinct keys, such
  as `asOf` and `riskAsOf`.
* `View.groupShape` describes what a View reads: the dimensions of each grouping level, and the
  `filterDims` its filter fixes for every group row. Each value it reads is keyed by `filterDims`
  plus the row's own dimension values - use it to ask the data source for what the View needs.
  A filter that is not all single-value `=` clauses on dimensions gives null `filterDims`, and
  leaves the group rows null.
* In a pivoted View, a pivot cell reads the entry for its group row's dimensions plus the pivot
  dimensions down to the cell, for example `{fund: 'Alpha', region: 'US'}` for the US cell of the
  Alpha row. `View.groupShape.cellGroupings` lists these. A cell for an empty pivot value reads the
  entry with null for that dimension.

## Custom Aggregators

Before you write an aggregator, check whether the value is a ratio of values that already aggregate.
If so, use a [derived field](#derived-fields) and no aggregator code.

Extend `Aggregator` and implement `aggregate()` to add application-specific aggregations. Values
arrive as the row's direct children - a mix of leaf rows and already-aggregated parent rows, typed
as `ViewRow` - so most aggregations compose naturally from `row.data[fieldName]`.

Aggregations that cannot be derived from their children's published values alone (an average, a
standard deviation) can keep the extra terms they need as **aggregator state**, via
`AggregationContext.setAggState()` / `getAggState()`. This keeps each row's work proportional to
its child count rather than to its entire subtree of leaves. See `AverageAggregator` and
`WeightedAverageAggregator` for compact examples - the latter also reads a second field from each
leaf's `cubeRecord`.

The rows handed to an aggregator are typed as `ViewRow` - the row-level API shared by aggregators
and the `lockFn` / `omitFn` / `bucketSpecFn` hooks. Leaf rows additionally carry their source
`cubeRecord`, typed as `ViewLeafRow` - the type passed to the `forEachLeaf()` callback, and the one
to narrow to when a row's `isLeaf` is true. Note the distinction from `ViewRowData`, which is a
row's *data* as published to a View's result and its connected stores.

Rules to observe:

* **Write state on every `aggregate()` call.** Rows are recomputed in place when reused across
  query results, so a state value left over from a prior result would be read as current.
* **Expect non-leaf children without state.** `getAggState()` returns null for a child that did not
  aggregate the field - because its `canAggregateFn` returned false, or because the field is a
  dimension at that child's level and so is never aggregated there. Such a child publishes a value
  to read instead - null in the first case, the dimension value in the second - so treat it
  exactly like a leaf.
* **Override `replace()` for fields that update often, if you can keep state consistent** with the
  value you return. The inherited implementation re-aggregates all of a row's direct children for
  every changed leaf. That is cheap for a row with few children, but can be slow for a lowest-level
  group with many leaves. See `AverageAggregator` for an override that adjusts state from the
  changed leaf alone. The `RowUpdate` it receives carries the leaf's full source data before and
  after the change.
* **Use `snapToZero()` on a total before you divide by it or test it for zero.** Deltas applied in
  `replace()` can leave a rounding remainder where the true total is zero. Snap only the number used
  in the calculation, and keep the unsnapped total in state, so that small changes still add up.
  Let apps set the tolerance if the units of the total vary, as the `weightTolerance` option of
  `WeightedAverageAggregator` does.
* **Override `dependsOn` to name any other leaf fields the aggregate reads**, as
  `WeightedAverageAggregator` names its weight field. A View applies a record update incrementally,
  re-aggregating a field up the ancestor chain only when that field's own leaf value changed - so
  without the declaration, a change to the weight alone would leave the average stale until the
  next full rebuild. Note that a `replace()` triggered this way may see the field's own leaf value
  unchanged.
* **Override `dependsOnChildrenOnly` to return false if the aggregate depends on values beyond its
  own children** (e.g. percent-of-total). This routes every update through a full rebuild, on which
  reused rows recompute the aggregate afresh, and gives the aggregator access to
  `AggregationContext.filteredRecords`.
* **Do not read a `'DERIVED'` field from child group rows in an incremental aggregator.** An update
  aggregates every row first, then recomputes the `'DERIVED'` fields. An aggregator such as the
  maximum of its children's `pnlBps` therefore reads the values from before the update. If you need
  one, return false from `dependsOnChildrenOnly`. Each child row then derives before its parent
  aggregates. Leaf values are always current.
* **Override `dependsOnFilter` to return true if the aggregate reads the fields the query's
  filter pins**, as `KeyedUniqueAggregator` and `EXTERNAL` do. Rows a View reuses then re-aggregate
  when the pins change. Other filter changes leave them as they are.

## Querying with Views

Views are the primary interface for consuming Cube data. Create them via `Cube.createView()`
with a `QueryConfig` specifying dimensions, filters, and output options.

**Basic grouped query:**

```typescript
const view = cube.createView({
    query: {
        dimensions: ['region', 'product'],
        filter: {field: 'year', op: '=', value: 2024}
    },
    stores: store,
    connect: true  // Auto-update when cube data changes
});
```

This produces a hierarchy of aggregated rows: Region → Product, with measures (revenue,
quantity) summed at each level. Only aggregate rows are returned — leaf-level source records
are excluded by default.

**Grand totals with `includeRoot`:**

```typescript
// Include a synthetic root node with grand totals across all data.
// Pairs with GridConfig.showSummary and StoreConfig.loadRootAsSummary
// to display a docked total row in grids.
const store = new Store({
    fields: [...],
    loadRootAsSummary: true,
    projectionOnly: true
});

const view = cube.createView({
    query: {
        dimensions: ['region', 'product'],
        includeRoot: true
    },
    stores: store,
    connect: true
});

// The connected GridModel can then show the root as a summary row:
const gridModel = new GridModel({store, showSummary: true, ...});
```

**Leaf-level drill-down with `includeLeaves`:**

```typescript
// Include the original source records as children of the lowest
// aggregation level — users can expand groups to see underlying facts.
const view = cube.createView({
    query: {
        dimensions: ['region'],
        includeLeaves: true
    },
    stores: store,
    connect: true
});
// In a tree grid, expanding "North America" shows its aggregated children,
// and expanding those shows the individual source records.
```

**Programmatic leaf access with `provideLeaves`:**

```typescript
// Like includeLeaves, but leaves are accessible programmatically via
// the getCubeLeaves() helper rather than rendered as tree children.
// Useful for showing detail in a separate panel on selection.
const view = cube.createView({
    query: {
        dimensions: ['region', 'product'],
        provideLeaves: true
    },
    stores: store,
    connect: true
});
```

**Flat aggregation (no dimensions):**

```typescript
// No dimensions — just filter and aggregate. Must specify includeRoot
// or includeLeaves, otherwise no data will be returned.
const view = cube.createView({
    query: {
        includeRoot: true,   // Single row with grand totals
        filter: {field: 'region', op: '=', value: 'EMEA'}
    },
    stores: store,
    connect: true
});
```

**Updating queries dynamically:**

```typescript
// Change dimensions, filters, or options on an existing View.
// Connected stores are automatically refreshed.
view.updateQuery({
    dimensions: ['product', 'region'],  // Swap grouping order
    filter: {field: 'year', op: '=', value: 2025}
});

// Shorthand for filter-only updates:
view.setFilter({field: 'year', op: '=', value: 2025});
```

Query updates are highly incremental - the View caches its generated rows and republishes
unchanged rows (and their record-reuse digests) across regrouping, refiltering and dropped
fields, so connected stores and grids only process rows that actually changed. Adding query
fields, or changing `bucketSpecFn` or pivot measures, rebuilds the aggregate rows.

**One-shot queries with `executeQuery`:**

For cases where you need aggregated data once without retaining a View — e.g. computing a
summary for a tooltip or populating a one-time report — use `Cube.executeQuery()` directly.
This creates a transient View internally, extracts the results, and destroys it immediately:

```typescript
// Returns ViewRowData[] directly — no View to manage or destroy.
const rows = cube.executeQuery({
    dimensions: ['region'],
    includeRoot: true,
    filter: {field: 'year', op: '=', value: 2024}
});

// Use the rows directly, e.g. extract the root for a grand total. With `includeRoot`,
// the root is the only top-level row.
const [grandTotal] = rows;
```

Use `createView()` when you need connected auto-updates or store integration;
use `executeQuery()` for lightweight, fire-and-forget queries.

## Pivoting with `pivot`

A query can slice its aggregates across a second axis of dimensions, so a measure appears once per
value of a *pivot* dimension - the classic region-by-sector table. Set `QueryConfig.pivot`:

```typescript
const view = cube.createView({
    query: {
        dimensions: ['fund', 'trader'],              // Row hierarchy, as usual
        includeRoot: true,
        pivot: {
            dimensions: ['region'],                  // Columns - 1 is typical, 3 the ceiling
            measures: ['mktVal', 'pnl']              // Measures aggregated per cell
        }
    },
    connect: true
});
```

`dimensions` keeps its meaning as the row hierarchy; the two axes are orthogonal. Pivot dimensions
are fields with `isDimension: true`. Measures are the other fields that have a value on group rows,
either from an aggregator or [derived there](#derived-fields). `Cube.dimensions` and `Cube.measures`
list them. See `PivotSpec` for the remaining options -
excluding records with a blank pivot value entirely, and a cap on the number of paths.

**What the result carries.** Every group row still holds its normal aggregates. In addition, each
cell is written onto the row as a synthetic field named `{path}>>{measure}`:

```typescript
view.result.rows[0].children[0];
// {cubeLabel: 'Fund A', mktVal: 42, pnl: 7,          <- the row summaries, as without a pivot
//  'US>>mktVal': 30, 'US>>pnl': 5,                     <- cells for the US path
//  'EU>>mktVal': 12, 'EU>>pnl': 2}                     <- cells for the EU path

view.result.paths;       // PivotPath tree - US, EU, each with `children` for deeper dimensions
view.result.cellFields;  // One {name, path, measure} per cell field, including the row summaries
```

A row's summary aggregates the same records as its top-level cells, so for an additive measure it
equals their sum. Cells are sparse: a (row, path) pair with no records beneath it has no field at
all, and a blank pivot value forms its own path, with `isEmpty` set and a null `value`, unless
`excludeEmptyPivotValues` drops those records - from the row summaries too. `paths` and
`cellFields` keep their identity while the pivot structure is unchanged, so a consumer can track
them to decide when to rebuild columns, which is what `CubeGridModel` does.

A dimension can be on both axes. A row grouped on it fills only the cell for its own value, while
the rows above it break down across all the values. For example, group by `fund` and `region` and
pivot on `region` to show each fund's regions as columns, with one row for each region below it.

**Loading a store.** Cell fields are discovered from the data. The View declares them on every
connected Store itself, adding and removing them as paths come and go. A pivoted View can feed any
connected Store, with or without a grid.

**Updates.** A pivoted View ticks like any other: a value change adjusts the affected cells and
totals in place, while a record moving between pivot paths rebuilds, the same as a change to a row
dimension. `updateQuery` with a different `pivot.dimensions` or `measures` reshapes the columns;
an empty `pivot.dimensions` or `measures` degenerates to an ordinary View so an app can toggle
pivoting without swapping objects.

**How it works, briefly.** Each group row carries a hidden subtree of cell rows, one per populated
pivot path. They are real rows in the aggregation network, so every aggregator - built-in or
custom - works on them unchanged, and a leaf propagates each tick up both its group parent and its
cell. Cost scales with populated cells, not rows times paths. The planner behind this is
`PivotStructure` in `data/cube/pivot/impl`, with its correctness properties pinned by its spec.

**Limits.** Pivoting is not supported when a query sets both `bucketSpecFn` and `includeLeaves`.
Either one alone works. `maxPivotPaths` (default 100, null to disable) declines the result when the
total number of pivot paths, summed over all pivot dimensions, exceeds it: the View publishes the
reason as `ViewResult.exception` and empties its rows and stores, and a `CubeGrid` renders an
`ErrorMessage` in its place. Pick a lower-cardinality dimension or raise the cap deliberately. Any
routine `HoistException` thrown in the View's pipeline, such as from an app aggregator, is handled
the same way.

To render a View, pivoted or not, see [`/cmp/cubegrid/`](../../cmp/cubegrid/README.md).

## Accessing View Data

There are two ways to consume View results:

**Option 1: Connected stores (recommended for grids)**

Provide one or more stores via `ViewConfig.stores`. The View auto-loads hierarchical data
into them whenever the query results change. Configure connected stores with
`projectionOnly: true` (adopt View rows as record data without re-parsing). Record reuse is
automatic - the View installs its own row-based digest on each connected store, so rows
republished without change skip record rebuilds:

```typescript
const store = new Store({
    fields: [...],
    projectionOnly: true
});

const view = cube.createView({
    query: {dimensions: ['region', 'product']},
    stores: store,
    connect: true
});

// Use the store with a GridModel
const gridModel = new GridModel({store, treeMode: true, columns: [...]});
```

**Option 2: Read `view.result` directly**

The observable `ViewResult` contains hierarchical `ViewRowData` objects. This sample runs inside a
model or other `HoistBase` subclass:

```typescript
this.addReaction({
    track: () => view.result,
    run: (result) => {
        const {rows, leafMap} = result;
        // rows: ViewRowData[] - hierarchical aggregated data
        // leafMap: Map<id, LeafRow> - direct access to leaf-level rows
    }
});
```

Note that `leafMap` is populated only when the query sets `includeLeaves` or `provideLeaves`. Views
that expose no leaves hold them as zero-copy references to the source `Cube` record data - a
significant memory and build-time win on large datasets, but not safe to publish. Read source
records from `cube.store` directly if you need them.

**Update triggers:** View data updates when either:
- The underlying Cube data changes (requires `connect: true`)
- The `view.query` is modified via `view.updateQuery()`

## Related Packages

- [`/data/`](../README.md) - Store, Field, Filter, Validation - the core data layer
- [`/cmp/grid/`](../../cmp/grid/README.md) - GridModel consumes Store for data display
- [`/cmp/cubegrid/`](../../cmp/cubegrid/README.md) - CubeGrid renders a View as a grid, pivoted or not
- `/cmp/grouping/` - GroupingChooser for specifying multi-level dimension groupings
