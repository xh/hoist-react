/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

import type {GridSorterLike} from '@xh/hoist/cmp/grid/GridSorter';
import {GridSorter} from '@xh/hoist/cmp/grid/GridSorter';
import type {Some} from '@xh/hoist/core';
import type {
    BucketSpecFn,
    Filter,
    FilterLike,
    FilterTestFn,
    LockFn,
    OmitFn,
    StoreRecord
} from '@xh/hoist/data';
import {appendFilter, parseFilter} from '@xh/hoist/data';
import {throwIf} from '@xh/hoist/utils/js';
import {castArray, compact, find, isEmpty, isEqual, sortBy, uniq} from 'lodash';
import type {Cube} from './Cube';
import {CubeField} from './CubeField';
import type {ViewRowData} from './ViewRowData';

/**
 * Queries determine what data is extracted, grouped, and aggregated from a {@link Cube}.
 * Passed via the `query` property of {@link ViewConfig} when creating a View.
 *
 * Key options beyond `dimensions` and `filter`: `includeRoot` adds a grand-total row,
 * `includeLeaves` exposes source records as tree children, and `provideLeaves` makes them
 * accessible programmatically without rendering in the tree. `pivot` additionally slices the
 * aggregates across a second axis of dimensions - see {@link PivotSpec}.
 *
 * See the Cube package README (`data/cube/README.md#querying-with-views`) for query patterns.
 *
 * @see Cube
 * @see View
 */
export interface QueryConfig {
    /**
     * The Cube to query. Required, but note that the preferred {@link Cube.executeQuery} API will
     * install a reference to itself on the query config (automatically).
     */
    cube?: Cube;

    /**
     * Fields or field names. If unspecified will include all available {@link Cube.fields}.
     * Specify a subset to optimize aggregation performance. `dimensions` and any `pivot` fields
     * are always included.
     */
    fields?: string[] | CubeField[];

    /**
     * Fields or field names on which data should be grouped and aggregated. These are the ordered
     * grouping levels in the resulting hierarchy - e.g. ['Country', 'State', 'City'].
     *
     * If not provided or empty, the resulting data will not be grouped. Specify 'includeRoot' or
     * 'includeLeaves' in that case, otherwise no data will be returned.
     */
    dimensions?: string[] | CubeField[];

    /**
     * Filters to apply to leaf data, or configs to create. Note that leaf data will be filtered
     * and then aggregated - i.e. the filters provided here will filter in/out the lowest level
     * facts and _won't_ operate directly on any aggregates.
     *
     * Arrays will be combined into a single 'AND' CompoundFilter.
     */
    filter?: FilterLike;

    /**
     * True to include a synthetic root node in the return with grand totals (aggregations across
     * all data returned by the query). Pairs well with {@link StoreConfig.loadRootAsSummary} and
     * {@link GridConfig.showSummary} to display a docked grand total row for grids rendering
     * Cube results.
     */
    includeRoot?: boolean;

    /**
     * True to include leaf nodes (the "flat" facts originally loaded into the Cube) as the
     * {@link ViewRowData.children} of the lowest level of aggregated `dimensions`.
     *
     * False (the default) to only return aggregate rows based on requested `dimensions`.
     *
     * Useful when you wish to e.g. load Cube results into a tree grid and allow users to expand
     * aggregated groups all the way out to see the source data. See also `provideLeaves`, which
     * will provide access to these nodes without exposing as `children`.
     */
    includeLeaves?: boolean;

    /**
     * True to provide access to leaf nodes via the {@link getCubeLeaves} helper on the
     * lowest level of aggregated `dimensions`. This will allow programmatic access to the leaves
     * used to produce a given aggregation, without exposing them as `children` in a way that would
     * cause them to be rendered in a tree grid.
     *
     * Useful when e.g. a full leaf-level drill-down is not desired, but the app still needs
     * access to those leaves to display in a separate view or for further processing.
     *
     * See also the more common `includeLeaves`.
     */
    provideLeaves?: boolean;

    /**
     * True (default) to recursively omit single-child parents in the hierarchy.
     * Apps can implement further omit logic using `omitFn`.
     */
    omitRedundantNodes?: boolean;

    /**
     * Optional function to be called for each aggregate node to determine if it should be "locked",
     * preventing drill-down into its children.
     *
     * Defaults to {@link Cube.lockFn}.
     */
    lockFn?: LockFn;

    /**
     * Optional function to be called for each dimension during row generation to determine if the
     * children of that dimension should be bucketed into additional dynamic dimensions.
     *
     * This can be used to break selected aggregations into sub-groups dynamically, without having
     * to define another dimension in the Cube and have it apply to all aggregations. See the
     * {@link BucketSpecFn} type and {@link BucketSpec} interface for additional information.
     *
     * Defaults to {@link Cube.bucketSpecFn}.
     */
    bucketSpecFn?: BucketSpecFn;

    /**
     * Optional function to be called on all single child rows during view processing.
     * Return true to omit the row. Defaults to Cube.omitFn.
     */
    omitFn?: OmitFn;

    /**
     * Pivot additional dimensions into *columns* rather than rows, aggregating measures at each
     * intersection. Omit for an ordinary view - see {@link PivotSpec}.
     */
    pivot?: PivotSpec;

    /**
     * Order of the rows under each parent, and of the top-level rows, in the same form as
     * {@link GridModel.sortBy} - e.g. `'qty|desc'`, `'pnl|desc|abs'`, or an array to break ties.
     * Each sorter names a field of the rows: a measure sorts by its aggregate, a dimension by its
     * value, and `cubeLabelValue` by the label behind each row. Pivot cell fields are not
     * supported. Rows with a null value go last in either direction, unlike in a grid. The sort is
     * stable, so rows tied on every sorter keep their grouping order.
     *
     * A grid bound to the View still sorts its own rows - see {@link limit} for how they combine.
     */
    sortBy?: Some<GridSorterLike>;

    /**
     * Maximum number of rows to keep under each parent, by dimension - e.g. `{sector: 5}` keeps
     * the first 5 sector rows under each parent, in `sortBy` order. Requires `sortBy`.
     *
     * Cut rows still count toward the aggregates of their parents, so totals do not change. The
     * query ignores a key for a dimension it does not group by, and never limits leaves.
     *
     * The query decides which rows to keep. A grid bound to the View then orders those rows by its
     * own `sortBy`, without changing the cut.
     */
    limit?: Record<string, number>;
}

/**
 * Pivot axis of a {@link QueryConfig} - extra dimensions sliced into columns rather than rows, and
 * the measures aggregated at each intersection. `QueryConfig.dimensions` keeps its meaning as the
 * row hierarchy; the two axes are orthogonal. Results carry the structure as
 * {@link ViewResult.paths} and {@link ViewResult.cellFields}, with each cell value published as a
 * synthetic field on its group row - see `CubeGridModel` for rendering.
 */
export interface PivotSpec {
    /**
     * Pivot dimensions, outermost first. 1 is typical, 3 the practical ceiling. Empty to degenerate
     * to plain View behavior, so apps can toggle pivoting without swapping view objects.
     */
    dimensions: string[] | CubeField[];

    /**
     * Measures to aggregate per cell - fields with an aggregator, and not `isDimension`. Added to
     * the query's `fields` along with any {@link Aggregator.dependsOn}. Empty degenerates to plain
     * View behavior, as for `dimensions`.
     */
    measures: string[] | CubeField[];

    /**
     * True to exclude records with a null / blank pivot dimension value entirely, via an implicit
     * filter, so they leave the group aggregates too and a row's summary covers the same records
     * as its cells. Default false, which gives such records their own empty path.
     */
    excludeEmptyPivotValues?: boolean;

    /**
     * Decline the result if the discovered pivot path count exceeds this - see
     * {@link ViewResult.exception}. Default 100; null to disable.
     */
    maxPivotPaths?: number;
}

/** Resolved form of a {@link PivotSpec}, as held by a {@link Query}. */
export interface Pivot {
    dimensions: CubeField[];
    dimensionNames: string[];
    measures: CubeField[];
    excludeEmptyPivotValues: boolean;
    maxPivotPaths: number;
}

/**
 * {@inheritDoc QueryConfig}
 *
 * @mcpHint query spec against a Cube, produced by executeQuery / createView
 */
export class Query {
    /**
     * Queried fields, sorted by name. Includes `dimensions` and pivot fields, added here if not
     * already present.
     */
    readonly fields: CubeField[];
    readonly dimensions: CubeField[];
    readonly filter: Filter;
    readonly hasFilter: boolean;
    readonly includeRoot: boolean;
    readonly includeLeaves: boolean;
    readonly provideLeaves: boolean;
    readonly omitRedundantNodes: boolean;
    readonly cube: Cube;
    readonly lockFn: LockFn;
    readonly bucketSpecFn: BucketSpecFn;
    readonly omitFn: OmitFn;
    /** Resolved pivot spec, or null for an ordinary query. */
    readonly pivot: Pivot;
    /** Parsed sorters - empty if the query does not sort. */
    readonly sortBy: GridSorter[];
    /** Row limits by dimension name, or null for none. */
    readonly limit: Record<string, number>;

    // Pre-derivation inputs, so `clone` re-derives from these rather than compounding.
    private readonly _rawFields: string[] | CubeField[];
    private readonly _rawFilter: Filter;
    private readonly _testFn: FilterTestFn;

    constructor({
        cube,
        fields,
        dimensions,
        filter = null,
        includeRoot = false,
        includeLeaves = false,
        provideLeaves = false,
        omitRedundantNodes = true,
        lockFn = cube.lockFn,
        bucketSpecFn = cube.bucketSpecFn,
        omitFn = cube.omitFn,
        pivot = null,
        sortBy: sorters = [],
        limit = null
    }: QueryConfig) {
        this.cube = cube;
        this._rawFields = fields?.slice();
        this._rawFilter = parseFilter(filter);
        this.dimensions = this.parseDimensions(dimensions);
        this.pivot = this.parsePivot(pivot);
        // Ensure canonical field order so equivalent queries compare equal
        this.fields = sortBy(
            uniq([...this.parseFields(fields), ...(this.dimensions ?? []), ...this.pivotFields()]),
            'name'
        );
        this.includeRoot = includeRoot;
        this.includeLeaves = includeLeaves;
        this.provideLeaves = provideLeaves;
        this.omitRedundantNodes = omitRedundantNodes;
        this.filter = this.applyPivotFilter(this._rawFilter);
        this.lockFn = lockFn;
        this.bucketSpecFn = bucketSpecFn;
        this.omitFn = omitFn;
        this.sortBy = compact(castArray(sorters).map(it => GridSorter.parse(it)));
        this.limit = isEmpty(limit) ? null : limit;
        throwIf(this.limit && isEmpty(this.sortBy), 'Query `limit` requires a `sortBy`.');

        this._testFn = this.filter?.getTestFn(this.cube.store) ?? null;
        this.hasFilter = this._testFn != null;

        this.validatePivot();
    }

    clone(overrides: Partial<QueryConfig>): Query {
        return new Query({
            dimensions: this.dimensions,
            fields: this._rawFields, // NOT this.fields - would retain stale dimensions
            filter: this._rawFilter, // NOT this.filter - would re-append any pivot exclusion
            includeRoot: this.includeRoot,
            includeLeaves: this.includeLeaves,
            provideLeaves: this.provideLeaves,
            omitRedundantNodes: this.omitRedundantNodes,
            lockFn: this.lockFn,
            bucketSpecFn: this.bucketSpecFn,
            omitFn: this.omitFn,
            pivot: this.pivot,
            sortBy: this.sortBy,
            limit: this.limit,
            cube: this.cube,
            ...overrides
        });
    }

    test(record: StoreRecord): boolean {
        return this._testFn ? this._testFn(record) : true;
    }

    /**
     * True if the provided other Query is equivalent to this instance.
     */
    equals(other: Query): boolean {
        if (other === this) return true;
        return (
            this.equalsExcludingFilter(other) &&
            ((!this.filter && !other.filter) || this.filter?.equals(other.filter))
        );
    }

    /**
     * True if the provided other Query is equivalent to this instance, not considering the filter.
     */
    equalsExcludingFilter(other: Query): boolean {
        return (
            isEqual(this.fields, other.fields) &&
            isEqual(this.dimensions, other.dimensions) &&
            isEqual(this.pivot, other.pivot) &&
            isEqual(this.sortBy, other.sortBy) &&
            isEqual(this.limit, other.limit) &&
            this.cube === other.cube &&
            this.includeRoot === other.includeRoot &&
            this.includeLeaves === other.includeLeaves &&
            this.provideLeaves === other.provideLeaves &&
            this.omitRedundantNodes === other.omitRedundantNodes &&
            this.bucketSpecFn == other.bucketSpecFn &&
            this.omitFn == other.omitFn &&
            this.lockFn == other.lockFn
        );
    }

    /**
     * Apply `sortBy` and `limit` to the rows under one parent, or to the top-level rows.
     * @internal
     */
    sortAndLimit(rows: ViewRowData[]): ViewRowData[] {
        if (isEmpty(this.sortBy)) return rows;

        const ret = rows.slice().sort((a, b) => this.compareRows(a, b)),
            {limit} = this;
        if (!limit) return ret;

        const counts: Record<string, number> = {};
        return ret.filter(({cubeDimension: dim}) => {
            const max = limit[dim];
            if (max == null) return true;
            counts[dim] = (counts[dim] ?? 0) + 1;
            return counts[dim] <= max;
        });
    }

    /**
     * Fields whose changes can reorder or re-cut rows - those sorted on, and their inputs.
     * @internal
     */
    get sortFieldNames(): string[] {
        return uniq(
            this.sortBy.flatMap(({colId}) => [
                colId,
                ...(find(this.fields, {name: colId})?.aggregator?.dependsOn ?? [])
            ])
        );
    }

    //------------------------
    // Implementation
    //------------------------
    private compareRows(a: ViewRowData, b: ViewRowData): number {
        for (const sorter of this.sortBy) {
            const {colId} = sorter,
                v1 = a[colId],
                v2 = b[colId];
            if (v1 == null || v2 == null) {
                if (v1 != v2) return v1 == null ? 1 : -1;
                continue;
            }
            const ret = sorter.comparator(v1, v2);
            if (ret) return sorter.sort === 'desc' ? -ret : ret;
        }
        return 0;
    }

    private parseFields(raw: CubeField[] | string[]): CubeField[] {
        const {fields} = this.cube;
        if (!raw) return fields;
        if (raw[0] instanceof CubeField) return raw as CubeField[];
        const names = raw as String[];
        return fields.filter(f => names.includes(f.name));
    }

    private parseDimensions(raw: CubeField[] | string[]): CubeField[] {
        if (!raw) return null;
        const {fields} = this.cube;
        return (raw as Array<CubeField | string>).map(it => {
            const name = it instanceof CubeField ? it.name : it,
                field = it instanceof CubeField ? it : find(fields, {name});
            throwIf(
                !field?.isDimension,
                `Dimension '${name}' is not a Field on this Cube, or is not specified with isDimension:true.`
            );
            return field;
        });
    }

    //------------------------
    // Pivot
    //------------------------
    /** True if this query pivots on at least one dimension and measure. */
    get isPivoted(): boolean {
        return !isEmpty(this.pivot?.dimensions) && !isEmpty(this.pivot.measures);
    }

    private parsePivot(spec: PivotSpec): Pivot {
        if (!spec) return null;

        const {dimensions, measures, excludeEmptyPivotValues = false, maxPivotPaths = 100} = spec,
            dims = this.parseDimensions(dimensions) ?? [];

        return {
            dimensions: dims,
            dimensionNames: dims.map(it => it.name),
            measures: this.parseMeasures(measures),
            excludeEmptyPivotValues,
            maxPivotPaths
        };
    }

    private parseMeasures(raw: CubeField[] | string[]): CubeField[] {
        if (!raw) return [];
        const {fields} = this.cube;
        return (raw as Array<CubeField | string>).map(it => {
            const name = it instanceof CubeField ? it.name : it,
                field = it instanceof CubeField ? it : find(fields, {name});
            throwIf(!field, `Measure '${name}' is not a Field on this Cube.`);
            return field;
        });
    }

    /** The pivot's own fields plus anything their aggregators read - always queried. */
    private pivotFields(): CubeField[] {
        const {pivot, cube} = this;
        if (!pivot) return [];

        const deps = pivot.measures.flatMap(f => f.aggregator?.dependsOn ?? []);
        return [
            ...pivot.dimensions,
            ...pivot.measures,
            ...compact(deps.map(n => cube.getField(n)))
        ];
    }

    /**
     * Fold `excludeEmptyPivotValues` into the query filter as FieldFilters - a `FunctionFilter`
     * compares its `testFn` by reference, which would defeat `View.updateQuery`'s equality check.
     */
    private applyPivotFilter(filter: Filter): Filter {
        const {pivot} = this;
        if (!pivot?.excludeEmptyPivotValues || !this.isPivoted) return filter;

        const excludes = pivot.dimensionNames.map(field => ({
            field,
            op: '!=' as const,
            value: [null]
        }));
        return appendFilter(filter, ...excludes);
    }

    private validatePivot() {
        const {pivot} = this;
        if (!pivot) return;

        const dimNames = (this.dimensions ?? []).map(it => it.name);

        // A measure is never a dimension, so its bare name - the root path's cell field - is never
        // also written by a grouping dimension.
        pivot.measures.forEach(({name, aggregator, isDimension}) => {
            throwIf(!aggregator, `Pivot measure '${name}' must specify an aggregator.`);
            throwIf(isDimension, `Pivot measure '${name}' must not be a dimension.`);
        });

        const overlap = pivot.dimensionNames.filter(it => dimNames.includes(it));
        throwIf(
            !isEmpty(overlap),
            `Field(s) '${overlap}' cannot be both a grouping and a pivot dimension.`
        );

        // A group node must decompose on one axis - bucketing leaves would double count on the
        // pivot axis. See `PivotStructure`.
        throwIf(
            this.isPivoted && this.bucketSpecFn && this.includeLeaves,
            'Pivoting is not supported alongside `bucketSpecFn` with `includeLeaves` - bucketing ' +
                'leaves would give a pivot cell two update routes into the same parent.'
        );
    }
}
