/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

import type {GridFilterBindTarget} from '@xh/hoist/cmp/grid';
import type {PlainObject, Some} from '@xh/hoist/core';
import {HoistBase} from '@xh/hoist/core';
import type {HoistException} from '@xh/hoist/exception';
import {isHoistException} from '@xh/hoist/exception';
import {instanceManager} from '@xh/hoist/core/impl/InstanceManager';
import type {
    CubeField,
    Filter,
    FilterBindTarget,
    FilterLike,
    FilterValueSource,
    Query,
    QueryConfig,
    StoreConfig,
    StoreRecord,
    StoreRecordId
} from '@xh/hoist/data';
import {CompoundFilter, Cube, FieldFilter, Store} from '@xh/hoist/data';
import type {ViewRowData} from '@xh/hoist/data/cube/ViewRowData';
import {VIEW_ROW_DATA_FIELDS} from '@xh/hoist/data/cube/ViewRowData';
import {ViewDiagnostics} from './impl/ViewDiagnostics';
import {action, observable, observableRef} from '@xh/hoist/mobx';
import {throwIf} from '@xh/hoist/utils/js';
import {
    castArray,
    compact,
    forEach,
    groupBy,
    isEmpty,
    isEqual,
    isNil,
    map,
    uniq,
    uniqWith
} from 'lodash';
import {AggregationContext} from './aggregate/AggregationContext';
import {ExternalAggregator} from './aggregate/ExternalAggregator';
import {PivotCells} from './pivot/impl/PivotCells';
import {PivotCellRow} from './pivot/PivotCellRow';
import {RowCache} from './impl/RowCache';
import {RowDataGenerator} from './impl/RowDataGenerator';
import type {PivotCellField, PivotPath} from './pivot/PivotPath';
import {BaseRow} from './row/BaseRow';
import type {LeafRow, LeafUpdateChanges} from './row/LeafRow';
import {ExposedLeafRow, HiddenLeafRow} from './row/LeafRow';
import type {ParentRow} from './row/ParentRow';
import {AggregateRow, BucketRow} from './row/ParentRow';
import {orderDerivedFields, withDerivedDependents, withInputFields} from '../impl/DerivedFields';
import type {RecordSet, RecordSetDelta} from '../impl/RecordSet';

/**
 * Configuration for a {@link View} - a query result from a {@link Cube} that can optionally
 * stay connected for live updates. Create via {@link Cube.createView}.
 *
 * See the Cube package README (`data/cube/README.md`) for query patterns.
 *
 * @see View
 * @see QueryConfig
 */
export interface ViewConfig {
    /** Query to be used to construct this view. */
    query: Query;

    /**
     * Store(s) to be automatically (re)loaded with data from this view.
     * Optional - read {@link View.result} directly to use without a Store.
     *
     * Connected stores should generally set {@link StoreConfig.projectionOnly} - view rows are
     * already parsed and owned by this View, so adopting them directly improves performance
     * when no additional record parsing or local data modification is required. A connected store
     * that declares a derived field must set it - see {@link FieldSpec.derivedFn}.
     */
    stores?: Store[] | Store;

    /**
     * True to reactively update the View's {@link View.result} and any connected store(s) when data
     * in the underlying Cube changes. False (default) to have this view run its query once to
     * capture a snapshot without further (automatic) updates.
     */
    connect?: boolean;

    /** See {@link HoistBase.xhName}. */
    xhName?: string;
}

export interface ViewResult {
    rows: ViewRowData[];

    /**
     * Leaf-level rows, keyed by the id of their source Cube record.
     *
     * Null unless the Query sets {@link Query.includeLeaves} or {@link Query.provideLeaves} - views
     * that expose no leaves keep them as zero-copy references to Cube record data, which is not
     * safe to publish. Use {@link Cube.store} to read source records directly in that case.
     */
    leafMap: Map<StoreRecordId, ExposedLeafRow>;

    /**
     * Pivot path tree, top-level paths first with nested `children`. Empty unless the query sets
     * {@link QueryConfig.pivot}. Identity-stable while the pivot structure is unchanged - track it
     * to decide whether to rebuild columns.
     */
    paths: PivotPath[];

    /**
     * One entry per (pivot path, measure), including the root-path row summaries. Identity-stable
     * with `paths` - track it to decide whether to re-declare Store fields. Note both move on a
     * `measures`-only change, even though the path tree itself is structurally unchanged.
     */
    cellFields: PivotCellField[];

    /**
     * Set when the View declined to produce a result from this data: a step in its pipeline threw
     * a routine `HoistException`, such as the pivot cap in {@link PivotSpec.maxPivotPaths} or an
     * app aggregator rejecting the values it was given. The query is valid and the code is
     * correct, but this data does not fit it, so the message is addressed to the user. `rows`,
     * `paths` and `cellFields` are empty and connected stores are cleared while set. Null
     * otherwise.
     *
     * Any other exception is a bug and propagates from the update that hit it. Mark an exception
     * routine only when the user, not the developer, can clear it.
     */
    exception: HoistException;
}

/**
 * Configuration for {@link View.createStore}. Accepts the full {@link StoreConfig} surface,
 * defaulting `loadTreeData` and `projectionOnly` to true.
 * @internal
 */
export interface ViewStoreConfig extends StoreConfig {
    /**
     * True to register the new Store for live updates from this view. The *caller* owns the store
     * and must call {@link View.disconnectStore} when done with it. False (default) to declare
     * fields and load once from the current result, then never again.
     */
    connect?: boolean;
}

export interface DimensionValue {
    /** Dimension field. */
    field: CubeField;

    /** Unique non-null values for the dimension */
    values: Set<any>;
}

/** The shape of a View's group rows - see {@link View.groupShape}. */
export interface GroupShape {
    /**
     * The dimensions that define a group row at each level, in query order - starting with the
     * grand total (`[]`) if the query includes the root.
     */
    groupings: string[][];

    /**
     * The dimensions that define a pivot cell in a pivoted View - each grouping above, plus each
     * leading run of the pivot dimensions. A dimension on both axes appears once in a grouping,
     * and each grouping appears once. Empty for a View that is not pivoted.
     */
    cellGroupings: string[][];

    /**
     * The dimension values the query's filter fixes for every group row - from its single-value
     * `=` clauses on dimensions, alone or joined by AND. Empty with no filter, and null if the
     * filter holds anything else.
     */
    filterDims: PlainObject;
}

/**
 * Primary interface for consuming grouped and aggregated data from a {@link Cube}.
 * Created via {@link Cube.createView} with a {@link QueryConfig} and optional connected
 * stores. Views can be transient (run once) or connected for auto-updating results.
 *
 * Use `updateQuery()` to change dimensions, filters, or options dynamically.
 *
 * A query with {@link QueryConfig.pivot} additionally slices its aggregates across a pivot axis,
 * publishing each cell as a synthetic field on its group row - see {@link ViewResult.cellFields}
 * and `PivotCells`.
 *
 * See the Cube package README (`data/cube/README.md`) for query patterns and examples
 * of grand totals, leaf drill-down, and store integration.
 *
 * @see ViewConfig
 * @see QueryConfig
 * @see Cube
 *
 * @mcpHint live or snapshot view of aggregated Cube data
 */
export class View
    extends HoistBase
    implements FilterBindTarget, FilterValueSource, GridFilterBindTarget
{
    static isView(obj: unknown): obj is View {
        return obj instanceof View;
    }

    readonly isFilterValueSource = true;

    /** Query defining this View. Update via {@link updateQuery}. */
    @observableRef accessor query: Query = null;

    /**
     * Results of this view, an observable object with a `rows` property containing an array of
     * hierarchical {@link ViewRowData} objects.
     */
    @observableRef accessor result: ViewResult = null;

    /** Stores to which results of this view should be (re)loaded. */
    stores: Store[] = null;

    /** The source {@link Cube.info} as of the last time the view was updated. */
    @observableRef accessor info: PlainObject = null;

    /** The source {@link Cube.lastUpdated} as of the last time the view was updated. */
    @observable accessor cubeUpdated: number;

    /** Timestamp (ms) when the view was last updated. */
    @observable accessor lastUpdated: number;

    /** @internal */
    readonly diagnostics: ViewDiagnostics;

    _created = Date.now();

    // Implementation
    private _rowDatas: ViewRowData[] = null;
    _rootRows: BaseRow[] = null; // generated root rows, the top of the aggregation network
    _leafMap: Map<StoreRecordId, LeafRow> = null;
    _records: RecordSet = null; // cube records passing this view's filter
    private _bucketDependentFields = new Set<string>();

    private _fieldsByName: Map<string, CubeField> = null;
    // Fields whose values place a record in the row hierarchy - query and pivot dimensions. Bucket
    // dependencies are tracked separately, as they are known only once rows generate.
    private _structuralDimNames: string[] = null;
    _rowDataGenerator: RowDataGenerator = null;
    // Pivot cells - null until the query first pivots, retained thereafter. See PivotCells.
    _pivot: PivotCells = null;
    // Stores minted by `createStore`, whose summary-row flag follows the query's `includeRoot`.
    private _ownStores = new WeakSet<Store>();
    // Fields eligible for aggregation at each level of the query - i.e. those with an aggregator
    // that are not themselves an applied dimension there - and useful subsets of same. Indexed by
    // row depth, with entry 0 (no dimensions applied) holding the superset for the whole query.
    _aggFieldsByDepth: CubeField[][] = null;
    _aggFieldNamesByDepth: Set<string>[] = null;
    _appliedDimNamesByDepth: Set<string>[] = null;
    // The values the query filter pins, and whether it holds nothing else - see `readFilterPins()`.
    _filterPins: {values: PlainObject; pinsOnly: boolean} = null;
    _canAggregateFnFieldsByDepth: CubeField[][] = null;
    _complexAggFieldsByDepth: CubeField[][] = null;
    _aggContext: AggregationContext = null;
    _rowCache: RowCache = null;

    // Fields computed on group rows, in the order to compute them - see `CubeField.derivesOnGroups`.
    _groupDerivedFields: CubeField[] = null;

    // Fields with a ExternalAggregator.
    private _externalFields: CubeField[] = null;

    // Dimension values the query filter fixes for every group - null if it cannot be read that way.
    private _filterDims: PlainObject = null;

    // The external values last read, and what they were read for - a row computing several
    // external fields finds its entry once.
    private _lastExternal: {
        row: ParentRow;
        filterDims: PlainObject;
        version: number;
        values: PlainObject;
    } = null;

    /** @internal - applications should use {@link Cube.createView} */
    constructor(config: ViewConfig) {
        super();

        const start = performance.now(),
            {query, stores = [], connect = false, xhName = null} = config;

        this.xhName = xhName;
        this.diagnostics = new ViewDiagnostics(this);
        this.query = query;
        this.stores = this.parseStores(stores);
        this._rowCache = new RowCache(this);
        this._rowDataGenerator = new RowDataGenerator(this);
        this.buildIndices();
        this.fullUpdate('query', start);

        if (connect) {
            this.cube._connectedViews.add(this);
        }

        instanceManager.registerView(this);
    }

    //--------------------
    // Main Public API
    //--------------------
    get cube(): Cube {
        return this.query.cube;
    }

    get fields(): CubeField[] {
        return this.query.fields;
    }

    get fieldNames(): string[] {
        return map(this.fields, 'name');
    }

    get filter(): Filter {
        return this.query.filter;
    }

    get isConnected(): boolean {
        return this.cube.viewIsConnected(this);
    }

    /**
     * The shape of this View's group rows and pivot cells: the dimensions that define each, and the
     * dimension values the filter fixes for all of them. A row or cell is defined by `filterDims`
     * plus the values of its dimensions - the key an {@link ExternalAggregate} gives for it, so an
     * app can ask its data source for the values this View reads.
     */
    get groupShape(): GroupShape {
        const {query} = this,
            dimNames = map(query.dimensions, 'name'),
            groupings = dimNames.map((it, idx) => dimNames.slice(0, idx + 1));
        if (query.includeRoot) groupings.unshift([]);

        const pivotNames = query.isPivoted ? map(query.pivot.dimensions, 'name') : [],
            cellGroupings = uniqWith(
                groupings.flatMap(grouping =>
                    pivotNames.map((it, idx) =>
                        uniq([...grouping, ...pivotNames.slice(0, idx + 1)])
                    )
                ),
                isEqual
            );
        return {groupings, cellGroupings, filterDims: this._filterDims};
    }

    get isFiltered(): boolean {
        return !isEmpty(this.query.filter);
    }

    /** Stop receiving live updates into this view when the linked Cube data changes. */
    disconnect() {
        this.cube.disconnectView(this);
    }

    /** Connect to the associated Cube to begin receiving live updates. */
    @action
    connect() {
        this.cube.connectView(this);
    }

    /**
     * Change the query in some way, re-computing the data in this View to reflect the new query.
     *
     * @param overrides - changes to be applied to the query. If changing the `cube` and currently
     *      connected, then we will disconnect from the old cube and connect to the new one.
     */
    @action
    updateQuery(overrides: Partial<QueryConfig>) {
        const start = performance.now(),
            oldQuery = this.query,
            newQuery = oldQuery.clone(overrides);

        if (oldQuery.equals(newQuery)) return;

        this.query = newQuery;
        this._rowDataGenerator.onQueryChange();
        this.buildIndices();

        // If the cube is changing potentially disconnect from the old cube and connect to the new
        const {cube: oldCube} = oldQuery,
            {cube: newCube} = newQuery;

        if (oldCube !== newCube) {
            this.info = null;
            this.cubeUpdated = null;
            this._rowCache.clear();

            if (oldCube.viewIsConnected(this)) {
                oldCube.disconnectView(this);
                newCube.connectView(this);
                return; // Connecting triggers a full update so we early out
            }
        }

        this.fullUpdate('query', start);
    }

    /** Gather all unique values for each dimension field in the query. */
    getDimensionValues(): DimensionValue[] {
        const ret = this.query.fields
            .filter(it => it.isDimension)
            .map(field => ({field, values: new Set<any>()}));

        this._leafMap.forEach(leaf => {
            const {data} = leaf.cubeRecord;
            ret.forEach(({field, values}) => values.add(data[field.name]));
        });

        return ret;
    }

    /** Get a specific Field by name.*/
    getField(name: string): CubeField {
        return this._fieldsByName.get(name);
    }

    /** Set stores to be loaded/reloaded with data from this view. */
    setStores(stores: Some<Store>) {
        this.stores = this.parseStores(stores);
        this.loadStores();
    }

    /** Update the filter on the current Query.*/
    setFilter(filter: FilterLike) {
        this.updateQuery({filter});
    }

    /**
     * Create a Store shaped for this view's results - a Field per {@link ViewRowData} member, per
     * query field and, for a pivoted query, per {@link ViewResult.cellFields} entry, kept in sync
     * as the pivot structure changes. `loadRootAsSummary` follows the query's `includeRoot`.
     *
     * The caller owns the returned Store, and with `connect: true` must call
     * {@link disconnectStore} from its own `destroy()`.
     * @internal - used by `CubeGridModel`
     */
    createStore(config?: ViewStoreConfig): Store {
        const {connect = false, fields = [], ...rest} = config ?? {};

        const store = new Store({
            loadTreeData: true,
            projectionOnly: true,
            loadRootAsSummary: this.query.includeRoot,
            xhName: this.childXhName('store'),
            ...rest,
            fields: [...VIEW_ROW_DATA_FIELDS, ...this.fields, ...fields]
        });
        this._ownStores.add(store);

        // `parseStores` installs the row digest and rejects a conflicting one, connected or not.
        const [parsed] = this.parseStores(store);
        if (connect) this.stores = [...this.stores, parsed];

        this._pivot?.syncStore(store);
        this.loadStore(store);

        return store;
    }

    /**
     * Stop loading the given Store from this view. Callers of {@link createStore} own this call.
     * @internal
     */
    disconnectStore(store: Store) {
        this.stores = this.stores.filter(it => it !== store);
    }

    //-----------------------
    // Entry point for cube
    //-----------------------
    @action
    noteCubeLoaded() {
        this.fullUpdate('load', performance.now());
    }

    @action
    noteCubeUpdated(changes: RecordSetDelta) {
        const start = performance.now(),
            simpleUpdates = this.getSimpleUpdates(changes);

        if (!simpleUpdates) {
            this.fullUpdate('update', start);
        } else if (!isEmpty(simpleUpdates)) {
            this.dataOnlyUpdate(simpleUpdates, changes.changedFields, start);
        } else {
            this.dataUnchangedUpdate(start);
        }
    }

    //----------------------------
    // FilterValueSource interface
    //----------------------------
    getValuesForFieldFilter(fieldName: string, filter?: Filter): any[] {
        return this.cube.store.getValuesForFieldFilter(fieldName, filter);
    }

    /**
     * Re-read external aggregates on all group rows, pushing rows whose values changed to
     * connected stores.
     * @internal - called by Cube when its external aggregates change.
     */
    @action
    noteExternalAggregatesChanged() {
        this.info = this.cube.info;
        const {_externalFields, _rootRows} = this;
        if (isEmpty(_externalFields) || this.result?.exception) return;

        const changed = new Set<BaseRow>(),
            visited = new Set<BaseRow>(),
            refresh = (rows: BaseRow[]) =>
                rows?.forEach(row => {
                    if (row.isLeaf) return;
                    visited.add(row);
                    if ((row as ParentRow).refreshAggregates(_externalFields)) changed.add(row);
                    refresh(row.children);
                });
        refresh(_rootRows);
        this._pivot?.cellRows.forEach(cell => {
            visited.add(cell);
            if (cell.refreshAggregates(_externalFields)) changed.add(cell);
        });
        // Cached rows outside the tree take the new values when a later query reuses them.
        this._rowCache?.markParentsStale(visited);
        if (!changed.size) return;

        changed.forEach(row => BaseRow.assignDigest(row.data as ViewRowData));
        const fieldNames = withDerivedDependents(
                new Set(map(_externalFields, 'name')),
                this._groupDerivedFields
            ),
            rows = this._pivot ? this._pivot.projectUpdatedRows(changed, fieldNames) : changed;
        this.loadUpdatedRows(rows, fieldNames);
        this.updateResults();
    }

    /**
     * The external value of a field for a group row - see {@link ExternalAggregator}.
     * @internal
     */
    _getExternalValue(row: ParentRow, fieldName: string): any {
        return this.getExternalValues(row)?.[fieldName] ?? null;
    }

    /**
     * The dimension values that pin a group row's or pivot cell's leaves: those applied at it, plus
     * those the query's filter fixes, if it can be read that way. Null for a bucket row, and for a
     * pivot cell of one.
     * @internal
     */
    _pinnedDims(row: ParentRow): PlainObject {
        const groupRow = row instanceof PivotCellRow ? row.ownerRow : row;
        if (!groupRow?.isAggregate) return null;
        return {...this._filterDims, ...row.appliedDims};
    }

    //------------------------
    // Implementation
    //------------------------
    private getExternalValues(row: ParentRow): PlainObject {
        const {_filterDims: filterDims, _lastExternal: last, cube} = this,
            version = cube._externalVersion;
        if (last?.row === row && last.filterDims === filterDims && last.version === version) {
            return last.values;
        }

        const dims = filterDims ? this._pinnedDims(row) : null,
            values = dims ? cube._getExternalValues(dims) : null;
        this._lastExternal = {row, filterDims, version, values};
        return values;
    }

    /**
     * True if leaf rows are exposed on results - i.e. Query sets includeLeaves or provideLeaves.
     * @internal
     */
    get exposesLeaves(): boolean {
        const {includeLeaves, provideLeaves} = this.query;
        return includeLeaves || provideLeaves;
    }

    /**
     * Create a new aggregate or bucket row data object.
     * @internal
     */
    newParentRowData(id: string): ViewRowData {
        const ret = this._rowDataGenerator.newParentRowData(id);
        BaseRow.assignDigest(ret);
        return ret;
    }

    /**
     * Create the data object for an exposed leaf row.
     * @internal
     */
    newLeafRowData(id: string, src: PlainObject): ViewRowData {
        const ret = this._rowDataGenerator.newLeafRowData(id, src);
        BaseRow.assignDigest(ret);
        return ret;
    }

    /** Derive the per-query lookup tables. Runs at construction and on every `updateQuery`. */
    private buildIndices() {
        const {query} = this;
        this._fieldsByName = new Map(this.fields.map(it => [it.name, it]));
        this._structuralDimNames = [
            ...(query.dimensions ?? []),
            ...(query.isPivoted ? query.pivot.dimensions : [])
        ].map(it => it.name);

        // Aggregation eligibility is a function of level alone - dimensions apply in order, and
        // bucket rows share the level of the aggregate row above them. Note depth 0 has no applied
        // dimensions, and so holds the unfiltered superset of each list. Queries need not specify
        // dimensions at all (e.g. a leaves-only or root-total-only query) - Query.dimensions is
        // null in that case, leaving only the depth-0 entry below.
        const dimensions = this.query.dimensions ?? [],
            aggFields = this.fields.filter(it => it.aggregator),
            appliedDimNames = dimensions.map(
                (v, idx) => new Set(dimensions.slice(0, idx + 1).map(it => it.name))
            );
        appliedDimNames.unshift(new Set());
        this._appliedDimNamesByDepth = appliedDimNames;

        const prevPins = this._filterPins;
        this._filterPins = this.readFilterPins(query.filter);

        this._aggFieldsByDepth = appliedDimNames.map(names =>
            aggFields.filter(it => !names.has(it.name))
        );
        this._aggFieldNamesByDepth = this._aggFieldsByDepth.map(
            fields => new Set(fields.map(it => it.name))
        );
        this._canAggregateFnFieldsByDepth = this._aggFieldsByDepth.map(fields =>
            fields.filter(it => it.canAggregateFn)
        );
        this._complexAggFieldsByDepth = this._aggFieldsByDepth.map(fields =>
            fields.filter(it => !it.aggregator.dependsOnChildrenOnly)
        );

        // Rows reused across a change to the filter's pins hold values aggregated against the old.
        if (
            prevPins &&
            !isEqual(prevPins, this._filterPins) &&
            aggFields.some(it => it.aggregator.dependsOnFilter)
        ) {
            this._rowCache.markParentsStale();
        }

        this._groupDerivedFields = orderDerivedFields(this.fields.filter(it => it.derivesOnGroups));
        this._externalFields = this.fields.filter(
            it => it.aggregator instanceof ExternalAggregator
        );
        const {values, pinsOnly} = this._filterPins;
        this._filterDims =
            pinsOnly && Object.keys(values).every(it => this.cube.getField(it)?.isDimension)
                ? values
                : null;

        if (query.pivot) this._pivot ??= new PivotCells(this);
        this._pivot?.buildIndices();
    }

    // The values a filter pins - those of its single-value `=` clauses, alone or joined by AND -
    // and whether it holds no other clauses.
    private readFilterPins(
        filter: Filter,
        ret = {values: {} as PlainObject, pinsOnly: true}
    ): {values: PlainObject; pinsOnly: boolean} {
        if (!filter) return ret;
        if (FieldFilter.isFieldFilter(filter)) {
            const field = this.cube.getField(filter.field),
                values = castArray(filter.value);
            if (filter.op === '=' && values.length === 1) {
                ret.values[filter.field] = field ? field.parseVal(values[0]) : values[0];
            } else {
                ret.pinsOnly = false;
            }
        } else if (CompoundFilter.isCompoundFilter(filter) && filter.op === 'AND') {
            filter.filters.forEach(it => this.readFilterPins(it, ret));
        } else {
            ret.pinsOnly = false;
        }
        return ret;
    }

    private fullUpdate(trigger: 'load' | 'update' | 'query', start: number) {
        this.filterRecords();
        this.createAggregationContext();

        let exception: HoistException = null;
        try {
            this._pivot?.discoverPaths();
            this.generateRows();
            this._pivot?.generateCells();
            // Closed after cell generation, so cell rows count toward the generation.
            this._rowCache.endGeneration();
        } catch (e) {
            // Routine means the data is at fault - publish and empty. See `ViewResult.exception`.
            if (!isHoistException(e) || !e.isRoutine) throw e;
            exception = e;
            this.clearGeneratedRows();
        }

        this.loadStores();
        this.updateResults(exception);

        const {diagnostics} = this;
        switch (trigger) {
            case 'query':
                diagnostics.noteQuery('fullUpdate', start);
                break;
            case 'load':
                diagnostics.noteLoad('fullUpdate', start);
                break;
            case 'update':
                diagnostics.noteUpdate('fullUpdate', start);
                break;
        }
    }

    // Apply value changes to leaves already in the view, adjusting ancestor aggregates in place.
    private dataOnlyUpdate(updates: StoreRecord[], changedFields: Set<string>, start: number) {
        const {_leafMap, fields} = this,
            changed: LeafUpdateChanges = {rows: new Set(), fields: new Set()};

        // Fields to diff at each leaf - those that changed, plus any aggregated from them.
        const isChanged = name => changedFields.has(name),
            checkFields = changedFields
                ? fields.filter(f => isChanged(f.name) || f.aggregator?.dependsOn?.some(isChanged))
                : fields;

        this.createAggregationContext();

        // `_records` left stale by design - simple updates never touch filter/dim/bucket fields.
        updates.forEach(rec => {
            _leafMap.get(rec.id)?.applyLeafDataUpdate(rec, checkFields, changed);
        });

        // Group rows recompute their derived fields rather than collect them from the leaves - report
        // them with their inputs, and recompute only those.
        const changedNames = withDerivedDependents(changed.fields, this._groupDerivedFields);

        // Once per row, after every leaf has applied - a row takes one update per changed leaf below.
        changed.rows.forEach(row => {
            if (!row.isLeaf) (row as ParentRow).recomputeDerived(changedNames);
            BaseRow.assignDigest(row.data as ViewRowData);
        });

        // Cells publish onto their group rows, so a pivot rewrites and reports those instead.
        const rows = this._pivot
            ? this._pivot.projectUpdatedRows(changed.rows, changedNames)
            : changed.rows;
        this.loadUpdatedRows(rows, changedNames);
        this.updateResults();
        this.diagnostics.noteUpdate('dataOnly', start);
    }

    // Rows left untouched, but deciding that meant testing the changes against the query.
    private dataUnchangedUpdate(start: number) {
        this.info = this.cube.info;
        this.cubeUpdated = this.cube.lastUpdated;
        this.diagnostics.noteUpdate('unchanged', start);
    }

    /** Push the rows touched by an incremental update into any connected stores. */
    private loadUpdatedRows(updatedRows: Set<BaseRow>, changedFields: Set<string>) {
        this.stores.forEach(store => {
            const recordUpdates = [];
            updatedRows.forEach(row => {
                const {data} = row;
                if (store.getById(data.id)) recordUpdates.push(data);
            });
            store.updateData({update: recordUpdates, changedFields});
        });
    }

    private loadStores() {
        this.stores.forEach(s => {
            this._pivot?.syncStore(s);
            this.loadStore(s);
        });
    }

    /** Load a single store from the current row data, if any has been generated. */
    private loadStore(store: Store) {
        const {_leafMap, _rowDatas} = this;
        if (!_leafMap || !_rowDatas) return;

        // Keep a minted store's summary flag in step with `includeRoot`; app stores are their own.
        if (this._ownStores.has(store)) store.setLoadRootAsSummary(this.query.includeRoot);

        // Skip degenerate root in stores/grids, but preserve in object api.
        store.loadData(_leafMap.size !== 0 ? _rowDatas : []);
    }

    private updateResults(exception: HoistException = null) {
        const {_leafMap, _rowDatas, _pivot} = this;
        this.result = {
            rows: _rowDatas,
            // Hidden leaves adopt Cube record data outright - never publish them.
            leafMap: this.exposesLeaves ? (_leafMap as Map<StoreRecordId, ExposedLeafRow>) : null,
            paths: _pivot?.paths ?? EMPTY_PATHS,
            cellFields: _pivot?.cellFields ?? EMPTY_CELL_FIELDS,
            exception
        };
        this.info = this.cube.info;
        this.cubeUpdated = this.cube.lastUpdated;
        this.lastUpdated = Date.now();
    }

    // Rows and cells of a declined update are discarded whole, so stores load empty rather than
    // stale. The next successful update rebuilds from scratch.
    private clearGeneratedRows() {
        this._rowCache.clear();
        this._pivot?.reset();
        this._leafMap = new Map();
        this._rootRows = [];
        this._rowDatas = [];
    }

    // Generate a new full data representation from the filtered records
    private generateRows() {
        const {query} = this,
            {dimensions, includeRoot} = query,
            rootId = 'root';

        this._bucketDependentFields.clear();

        const rowCache = this._rowCache;
        rowCache.beginGeneration();

        const leafMap: Map<StoreRecordId, LeafRow> = new Map();
        let newRows = this.groupAndInsertRecords(
            this._records.list,
            dimensions,
            rootId,
            {},
            0,
            leafMap
        );
        newRows = this.bucketRows(newRows, rootId, {}, 0);

        if (includeRoot) {
            newRows = [
                rowCache.getOrCreate(
                    rootId,
                    newRows,
                    () => new AggregateRow(this, rootId, newRows, null, 'Total', {}, 0)
                )
            ];
        } else if (!query.includeLeaves && newRows[0]?.isLeaf) {
            newRows = []; // degenerate case, no visible rows
        }

        this._leafMap = leafMap;
        this._rootRows = newRows;

        if (query.bucketSpecFn) newRows.forEach(row => row.syncBuckets(null));

        // This is the magic. We only actually reveal to API the network of *data* nodes.
        // This hides all the meta information, as well as unwanted leaves and skipped rows.
        // Underlying network still there and updates will flow up through it via the leaves.
        this._rowDatas = newRows.flatMap(it => it.getVisibleDatas());
    }

    private groupAndInsertRecords(
        records: StoreRecord[],
        dimensions: CubeField[],
        parentId: string,
        appliedDimensions: PlainObject,
        depth: number,
        leafMap: Map<StoreRecordId, LeafRow>
    ): BaseRow[] {
        if (!records?.length) return [];

        // `depth` counts the dimensions applied so far - the next to apply is dimensions[depth].
        if (!dimensions || depth === dimensions.length) {
            const {exposesLeaves} = this;
            return records.map(r => {
                // Leaves are keyed by stable record id, supporting reuse across grouping changes.
                const id = r.id.toString(),
                    leaf = this._rowCache.getOrCreate(
                        id,
                        null,
                        () =>
                            exposesLeaves
                                ? new ExposedLeafRow(this, id, r)
                                : new HiddenLeafRow(this, id, r),
                        r
                    );
                leafMap.set(r.id, leaf);
                return leaf;
            });
        }

        const rootId = parentId + Cube.RECORD_ID_DELIMITER,
            dim = dimensions[depth],
            dimName = dim.name,
            groups = groupBy(records, it => it.data[dimName]);

        // Bucket rows share the level of the aggregate row above them - see
        // `_appliedDimNamesByDepth`. Note this object is mutated as we move across groups - rows
        // must clone to retain it.
        const groupDepth = depth + 1,
            groupDimensions = {...appliedDimensions};
        return map(groups, (groupRecords, strVal) => {
            const id = rootId + `${dimName}=[${strVal}]`;
            groupDimensions[dimName] = groupRecords[0].data[dimName];

            let children = this.groupAndInsertRecords(
                groupRecords,
                dimensions,
                id,
                groupDimensions,
                groupDepth,
                leafMap
            );
            children = this.bucketRows(children, id, groupDimensions, groupDepth);

            return this._rowCache.getOrCreate(
                id,
                children,
                () => new AggregateRow(this, id, children, dim, strVal, groupDimensions, groupDepth)
            );
        });
    }

    private bucketRows(
        rows: BaseRow[],
        parentId: string,
        appliedDimensions: PlainObject,
        depth: number
    ): BaseRow[] {
        const {query} = this;

        if (!query.bucketSpecFn) return rows;
        if (!query.includeLeaves && rows[0]?.isLeaf) return rows;

        const bucketSpec = query.bucketSpecFn(rows);
        if (!bucketSpec) return rows;

        const {name: bucketName, bucketFn, dependentFields} = bucketSpec,
            buckets: Record<string, BaseRow[]> = {},
            ret: BaseRow[] = [];

        // Include the inputs of each - a row's aggregate can move when its leaves' own values do not.
        dependentFields.forEach(it => this._bucketDependentFields.add(it));
        withInputFields(
            compact(dependentFields.map(it => this.cube.getField(it))),
            it => it.groupInputs,
            name => this.cube.getField(name)
        ).forEach(it => this._bucketDependentFields.add(it.name));

        // Determine which bucket to put this row into (if any)
        rows.forEach(row => {
            const bucketVal = bucketFn(row);
            if (isNil(bucketVal)) {
                ret.push(row);
            } else {
                const bucketRows = (buckets[bucketVal] ??= []);
                bucketRows.push(row);
            }
        });

        // Create new rows for each bucket and add to the result
        forEach(buckets, (rows, bucketVal) => {
            const id = parentId + Cube.RECORD_ID_DELIMITER + `${bucketName}=[${bucketVal}]`;
            const bucket = this._rowCache.getOrCreate(
                id,
                rows,
                () => new BucketRow(this, id, rows, bucketVal, bucketSpec, appliedDimensions, depth)
            );
            ret.push(bucket);
        });

        return ret;
    }

    // return a list of simple data updates we can apply to leaves.
    // false if leaf population changing, or aggregations are complex
    private getSimpleUpdates(t: RecordSetDelta): StoreRecord[] | false {
        if (!t) return [];
        // A declined result has no leaves to patch - rerun in full.
        if (this.result?.exception) return false;
        if (!this.aggregatorsAreSimple) return false;
        const {_leafMap, query} = this;

        // 1) Simple case: no filter
        if (!query.filter) {
            return isEmpty(t.add) &&
                isEmpty(t.remove) &&
                !this.hasDimOrBucketUpdates(t.update, t.changedFields)
                ? t.update
                : false;
        }

        // 2) Examine, accounting for filter
        // 2a) Relevant adds or removes fail us
        if (t.add?.some(rec => query.test(rec))) return false;
        if (t.remove?.some(rec => _leafMap.has(rec.id))) return false;

        // 2b) Examine updates, if they change w.r.t. filter then fail otherwise take relevant
        const ret = [];
        if (t.update) {
            for (const r of t.update) {
                const passes = query.test(r),
                    present = _leafMap.has(r.id);

                if (passes !== present) return false;
                if (present) ret.push(r);
            }
        }

        // 2c) Examine the final set of updates for any changes to dimension field values which would
        //     require rebuilding the row hierarchy. `changedFields` covers all of `t.update`, a
        //     superset of `ret`.
        if (this.hasDimOrBucketUpdates(ret, t.changedFields)) return false;

        return ret;
    }

    /**
     * True if any update moves a field that restructures the row hierarchy. `changedFields`, when
     * given, is the producer's assertion of every field touched - if it names nothing structural,
     * no record is examined.
     */
    private hasDimOrBucketUpdates(update: StoreRecord[], changedFields?: Set<string>): boolean {
        const dimNames = this._structuralDimNames,
            bucketFields = this._bucketDependentFields;

        if (!dimNames.length && !bucketFields.size) return false;
        if (changedFields && !this.hasStructuralChange(changedFields)) return false;

        for (const rec of update) {
            const curData = this._records.getById(rec.id).data,
                {data} = rec;
            for (const name of dimNames) {
                if (data[name] !== curData[name]) return true;
            }
            for (const name of bucketFields) {
                if (data[name] !== curData[name]) return true;
            }
        }

        return false;
    }

    // True if any named field could restructure the row hierarchy.
    private hasStructuralChange(changedFields: Set<string>): boolean {
        if (this._structuralDimNames.some(name => changedFields.has(name))) return true;
        for (const name of this._bucketDependentFields) {
            if (changedFields.has(name)) return true;
        }
        return false;
    }

    private filterRecords() {
        const {query, cube} = this;
        this._records = cube.store._filtered.withFilter(query.filter, this._records);
    }

    private createAggregationContext() {
        this._aggContext = new AggregationContext(this);
    }

    /**
     * True if all aggregators depend only on child rows, allowing aggregate/bucket row reuse
     * and incremental data-only updates - see {@link Aggregator.dependsOnChildrenOnly}.
     * @internal
     */
    get aggregatorsAreSimple() {
        return isEmpty(this._complexAggFieldsByDepth[0]);
    }

    /**
     * True if reused parent rows must re-derive context-reading fields - complex aggregators and
     * `canAggregateFn` results - on every generation, as either may move with the
     * per-generation AggregationContext. See {@link ParentRow.reuse}.
     * @internal
     */
    get hasContextDependentFields(): boolean {
        return !this.aggregatorsAreSimple || !isEmpty(this._canAggregateFnFieldsByDepth[0]);
    }

    private parseStores(stores: Some<Store>): Store[] {
        // `castArray(null)` yields `[null]` - null is a legitimate "no stores" here.
        const ret = isNil(stores) ? [] : castArray(stores);

        throwIf(
            ret.some(s => s.digestSpec != null && s.digestSpec !== 'cubeRowDigest'),
            '`Store.digestSpec` cannot be configured on a Store connected to a Cube View - the View manages record reuse automatically, installing its own row-based digest. Leave unset.'
        );
        ret.forEach(s => (s.digestSpec = 'cubeRowDigest'));

        throwIf(
            ret.some(s => s.idEncodesTreePath),
            '`Store.idEncodesTreePath` cannot be configured on a Store connected to a Cube View - view row ids do not encode a fixed tree position. Leave unset.'
        );

        throwIf(
            ret.some(s => !s.projectionOnly && s.fields.some(it => it.isDerived)),
            'A Store connected to a Cube View must set `projectionOnly: true` to declare a derived field - it would otherwise recompute the values published by the View. Set the flag, or declare the field without its `derivedFn`.'
        );

        if (ret.some(s => s.projectionOnly == null && !s.processRawData)) {
            this.logWarn(
                'Connected store(s) do not set `projectionOnly` - recommended for improved performance when no additional record parsing or local data modification is required. Set explicitly to false to opt out and silence this warning.'
            );
        }

        return ret;
    }

    override destroy() {
        instanceManager.unregisterView(this);
        this.disconnect();
        super.destroy();
    }
}

const EMPTY_PATHS: PivotPath[] = [],
    EMPTY_CELL_FIELDS: PivotCellField[] = [];
