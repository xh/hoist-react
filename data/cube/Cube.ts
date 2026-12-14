/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

import type {AnyIterable, PlainObject, Some} from '@xh/hoist/core';
import {HoistBase, managed} from '@xh/hoist/core';
import {instanceManager} from '@xh/hoist/core/impl/InstanceManager';
import {action, observableRef, runInAction} from '@xh/hoist/mobx';
import {forEachAsync} from '@xh/hoist/utils/async';
import {throwIf} from '@xh/hoist/utils/js';
import {defaultsDeep, isArray, isEmpty, isNil, mapValues, omitBy, sortBy, toPairs} from 'lodash';
import type {StoreConfig, StoreRecordIdSpec, StoreTransaction} from '../Store';
import {Store} from '../Store';
import type {RecordSetDelta} from '../impl/RecordSet';
import type {StoreRecord} from '../StoreRecord';
import type {BucketSpec} from './BucketSpec';
import type {CubeFieldSpec} from './CubeField';
import {CubeField} from './CubeField';
import type {QueryConfig} from './Query';
import {Query} from './Query';
import type {ViewRow} from './ViewRow';
import {View} from './View';
import type {ViewRowData} from './ViewRowData';

/**
 * Values given for one group of a Cube's leaves, read by fields with a
 * {@link ExternalAggregator}. A View's group row reads the entry whose `dims` match the values of
 * the dimensions applied at that row, plus any its filter folds in - see
 * {@link View.groupShape}. The grouping order does not matter.
 */
export interface ExternalAggregate {
    /**
     * Dimension values that define the group, as raw data - parsed by each field's type. Empty for
     * the grand total. A null value matches the group of leaves with no value.
     */
    dims: PlainObject;

    /** Values by field name, for fields with a ExternalAggregator. */
    values: PlainObject;
}

/** Data and external aggregates to load together - see {@link Cube.loadAsync}. */
export interface CubeLoadSpec {
    /** Leaf data rows, or a streaming source of them - as for {@link Cube.loadDataAsync}. */
    data: PlainObject[] | AnyIterable<PlainObject>;

    /** Metadata for `data`, replacing the info given with any prior data. */
    info?: PlainObject;

    /** Values for fields with an {@link ExternalAggregator}, replacing all those given before. */
    externalAggregates: ExternalAggregate[];

    /** Metadata for `externalAggregates`, replacing the info given with any prior ones. */
    externalInfo?: PlainObject;
}

/**
 * Configuration for a {@link Cube}. Provide `fields` (including at least one dimension
 * and one or more measures with aggregators) and load data via `data` or
 * `Cube.loadDataAsync()`.
 *
 * See the Cube package README (`data/cube/README.md`) for aggregator options and usage patterns.
 *
 * @see Cube
 * @see CubeFieldSpec
 */
export interface CubeConfig {
    fields: CubeField[] | CubeFieldSpec[];

    /** Default configs applied to all `CubeField`s constructed internally by this Cube. */
    fieldDefaults?: Partial<CubeFieldSpec>;

    /** Array of initial raw data. */
    data?: PlainObject[];

    /** See {@link StoreConfig.idSpec} */
    idSpec?: StoreRecordIdSpec;

    /** See {@link StoreConfig.processRawData} */
    processRawData?: (data: PlainObject) => PlainObject;

    /**
     * Additional configs for the internal {@link Store} of leaf-level records maintained by this
     * Cube - i.e. tuning of how that Store holds the data described by `fields` / `idSpec` above.
     *
     * Note `digestSpec` is recommended whenever the source can supply a cheap per-row digest - it
     * preserves record identity for unchanged rows across loads and updates, allowing connected
     * Views to reuse their generated rows and connected stores their records.
     */
    store?: CubeStoreConfig;

    /** Convenience bucket for app-specific metadata associated with the loaded dataset. */
    info?: PlainObject;

    /**
     * Optional function to be called for each aggregate node to determine if it should be "locked",
     * preventing drill-down into its children.
     */
    lockFn?: LockFn;

    /**
     * Optional function to be called for each dimension during row generation to determine if the
     * children of that dimension should be bucketed into additional dynamic dimensions.
     */
    bucketSpecFn?: BucketSpecFn;

    /**
     * Optional function to be called on all single child rows during view processing.
     * Return true to omit the row.
     */
    omitFn?: OmitFn;

    /** See {@link HoistBase.xhName}. */
    xhName?: string;
}

/**
 * Configs available for a {@link Cube}'s internal {@link Store}, via {@link CubeConfig.store}.
 *
 * Excludes configs specified on {@link CubeConfig} itself (`fields`, `data`, `idSpec`,
 * `processRawData`) or required by the Cube's internal representation (`freezeData`,
 * `idEncodesTreePath`), along with configs that do not apply to a flat store of leaf-level facts:
 *
 *  - Tree loading (`loadTreeData`, `loadTreeDataFrom`, `loadRootAsSummary`) - hierarchy is produced
 *    by `View`s from the Cube's dimensions, not loaded into its source store.
 *  - Filtering (`filter`, `filterIncludesChildren`) - filter via `QueryConfig.filter` instead, so
 *    that aggregations remain consistent with the facts loaded into the Cube.
 *  - `projectionOnly` - incompatible with `Cube.modifyRecordsAsync()`, which requires a store that
 *    supports local record modification.
 */
export type CubeStoreConfig = Omit<
    StoreConfig,
    | 'fields'
    | 'data'
    | 'idSpec'
    | 'processRawData'
    | 'freezeData'
    | 'idEncodesTreePath'
    | 'loadTreeData'
    | 'loadTreeDataFrom'
    | 'loadRootAsSummary'
    | 'filter'
    | 'filterIncludesChildren'
    | 'projectionOnly'
>;

/**
 * Function to be called for each aggregate or bucket row to determine if it should be "locked",
 * preventing drilldown into its children. If true returned for a node, no drilldown will be
 * allowed, and the row will be marked with a boolean "locked" property.
 */
export type LockFn = (row: ViewRow) => boolean;

/**
 * Function to be called for each aggregate or bucket row during row generation to determine if
 * it should be skipped in tree output.  Useful for removing aggregates that are degenerate due to context.
 * Note that skipping in this way has no effect on aggregations -- all children of this node are
 * simply promoted to their parent node.
 */
export type OmitFn = (row: ViewRow) => boolean;

/**
 * Function to be called for rows making up an aggregated dimension to determine if the children of
 * that dimension should be dynamically bucketed into additional sub-groupings.
 *
 * An example use case would be a grouped collection of portfolio positions, where any closed
 * positions are identified as such by this function and bucketed into a "Closed" sub-grouping,
 * without having to add something like an "openClosed" dimension that would apply to all
 * aggregations and create an unwanted "Open" grouping.
 *
 * @param rows - the rows being checked for bucketing
 * @returns {@link BucketSpec} for dynamic sub-aggregations, or null to perform no bucketing.
 */
export type BucketSpecFn = (rows: ViewRow[]) => BucketSpec;

/**
 * Client-side OLAP-style data structure for multi-dimensional grouping and aggregation.
 *
 * A Cube wraps a flat {@link Store} of leaf-level records and supports creating {@link View}s
 * via structured {@link Query} objects. Each View filters, groups, and aggregates the source
 * data into a hierarchical result for use in tree grids, treemaps, and other visualizations.
 *
 * Fields are defined as {@link CubeField}s - each marked as either a dimension (groupable)
 * or a measure with an {@link Aggregator} (e.g. SUM, AVG, MIN, MAX). Views can be transient
 * (run a query once) or connected for efficient, auto-updating results as source data changes.
 *
 * See the Cube package README (`data/cube/README.md`) for full documentation including
 * aggregator options, querying patterns, and View integration with Store/GridModel.
 *
 * @see CubeConfig
 * @see CubeField
 * @see View
 * @see Query
 *
 * @mcpHint multi-dimensional data store with aggregation and views
 */
export class Cube extends HoistBase {
    static RECORD_ID_DELIMITER = '>>';

    static isCube(obj: unknown): obj is Cube {
        return obj instanceof Cube;
    }

    _created = Date.now();

    @managed store: Store;
    lockFn: LockFn;
    bucketSpecFn: BucketSpecFn;
    omitFn: OmitFn;

    /**
     * App-specific metadata - the info given with the data, merged with any given with the
     * external aggregates. Each load replaces only the keys of its own source.
     */
    @observableRef accessor info: any = null;

    _connectedViews: Set<View> = new Set();

    // Values of external aggregates, by the key of their dimension values.
    private _externalAggregates = new Map<string, PlainObject>();

    /**
     * Incremented on each change to the external aggregates.
     * @internal
     */
    _externalVersion = 0;

    // Info given with the data and with the external aggregates - merged into `info`.
    private _dataInfo: PlainObject = {};
    private _externalInfo: PlainObject = {};

    constructor({
        fields,
        fieldDefaults = {},
        data = [],
        idSpec = 'id',
        processRawData,
        store,
        info = {},
        lockFn,
        bucketSpecFn,
        omitFn,
        xhName = null
    }: CubeConfig) {
        super();
        this.xhName = xhName;
        this.store = new Store({
            xhName: this.childXhName('store'),
            ...store,
            fields: this.parseFields(fields, fieldDefaults),
            idSpec,
            processRawData,
            freezeData: false,
            idEncodesTreePath: true
        });
        this.validateFields();
        this.store.loadData(data);
        this.setInfo(info, {});
        this.lockFn = lockFn;
        this.bucketSpecFn = bucketSpecFn;
        this.omitFn = omitFn;
        instanceManager.registerCube(this);
    }

    /** Fields configured for this Cube. */
    get fields(): CubeField[] {
        return this.store.fields as CubeField[];
    }

    /** Dimension Fields configured for this Cube. */
    get dimensions(): CubeField[] {
        return this.fields.filter(it => it.isDimension);
    }

    /** Fields a pivot can show as measures - those with an aggregator, other than dimensions. */
    get measures(): CubeField[] {
        return this.fields.filter(it => it.aggregator && !it.isDimension);
    }

    /** Records loaded in to this Cube. */
    get records(): StoreRecord[] {
        return this.store.records;
    }

    /** True if this Cube contains no data / records. */
    get empty(): boolean {
        return this.store.empty;
    }

    /** Timestamp (ms) of when the Cube data was last updated */
    get lastUpdated(): number {
        return this.store.lastUpdated;
    }

    /** Count of currently connected, auto-updating Views. */
    get connectedViewCount(): number {
        return this._connectedViews.size;
    }

    getField(name: string): CubeField {
        return this.store.getField(name) as CubeField;
    }

    //------------------
    // Querying API
    //-----------------
    /**
     * Query the cube.
     *
     * This method will return a snapshot of javascript objects representing the filtered
     * and aggregated data in the query.  In addition to the fields specified in Query, nodes will
     * each contain a 'cubeLabel' and a 'cubeDimension' property.
     *
     * @param query - Config for query defining the shape of the view.
     * @returns data containing the results of the query as a hierarchical set of rows.
     */
    executeQuery(query: QueryConfig): ViewRowData[] {
        const q = new Query({...query, cube: this}),
            view = new View({query: q}),
            rows = view.result.rows;

        view.destroy();
        return rows;
    }

    /**
     * Create a dynamic {@link View} of the cube data based on a query. Unlike the static snapshot
     * returned by {@link Cube.executeQuery}, a View created with this method can be configured
     * with `connect:true` to automatically update as the underlying data in the Cube changes.
     *
     * Provide one or more `stores` to automatically populate them with the aggregated data returned
     * by the query, or read the returned {@link View.result} directly.
     *
     * When the returned View is no longer needed, call {@link View.destroy} (or save a reference
     * via an `@managed` model property) to avoid unnecessary processing.
     *
     * @param query - query to be used to construct this view.
     * @param stores - Stores to be automatically loaded/reloaded with View results.
     * @param connect - true to update View automatically when data in the underlying Cube changes.
     */
    createView({
        query,
        stores,
        connect = false,
        xhName = null
    }: {
        query: QueryConfig;
        stores?: Store[] | Store;
        connect?: boolean;
        xhName?: string;
    }): View {
        return new View({
            query: new Query({...query, cube: this}),
            stores,
            connect,
            xhName
        });
    }

    /** True if the provided view is connected to this Cube for live updates. */
    viewIsConnected(view: View): boolean {
        return this._connectedViews.has(view);
    }

    /** Cease pushing further updates to this Cube's data into a previously connected View. */
    disconnectView(view: View) {
        this._connectedViews.delete(view);
    }

    /** Connect a View to this Cube for live updates. */
    connectView(view: View) {
        if (this.viewIsConnected(view)) return;

        this._connectedViews.add(view);

        // If the view is not up-to-date with the current cube data, then reload the view
        if (view.cubeUpdated !== this.lastUpdated) {
            view.noteCubeLoaded();
        }
        // External values can change without the data, so `lastUpdated` misses them.
        view.noteExternalAggregatesChanged();
    }

    //-------------------
    // Data Loading API
    //-------------------
    /**
     * Populate this cube with a new dataset.
     * This method largely delegates to {@link Store.loadData} - see that method for more info.
     *
     * May also be passed a streaming source - a sync or async iterable yielding raw records -
     * loaded via {@link Store.loadDataAsync}, e.g.
     * `cube.loadDataAsync(XH.fetchNdjson({url}).lines)`.
     *
     * Note that this method will update its views asynchronously in order to avoid locking up the
     * browser when attached to multiple expensive views.
     *
     * External aggregates, and the info given with them, are left as they are. To replace them
     * together with the data, use {@link loadAsync}.
     *
     * @param rawData - flat array of lowest/leaf level data rows, or a streaming source of same.
     * @param info - optional metadata to associate with this cube/dataset. Replaces the info given
     *      with any prior data.
     */
    async loadDataAsync(
        rawData: PlainObject[] | AnyIterable<PlainObject>,
        info: PlainObject = {}
    ): Promise<void> {
        await this.doLoadAsync(rawData, info, this._externalInfo, null);
    }

    /**
     * Populate this cube with a new dataset and its external aggregates together. Views apply both
     * at once, so they never show the new data with the old aggregates, or the reverse. Each info
     * replaces only its own source's info, as with {@link loadDataAsync} and
     * {@link loadExternalAggregatesAsync}.
     *
     * External aggregates are parsed before anything changes, so an entry that fails to parse
     * leaves the data, aggregates and info as they were.
     */
    async loadAsync({
        data,
        info = {},
        externalAggregates,
        externalInfo = {}
    }: CubeLoadSpec): Promise<void> {
        const entries = this.parseExternal(externalAggregates);
        await this.doLoadAsync(data, info, externalInfo, entries);
    }

    private async doLoadAsync(
        rawData: PlainObject[] | AnyIterable<PlainObject>,
        dataInfo: PlainObject,
        externalInfo: PlainObject,
        externalEntries: Array<[string, PlainObject]>
    ) {
        const {store} = this,
            withExternal = externalEntries != null,
            prevRecords = store._filtered;
        if (isArray(rawData)) {
            store.loadData(rawData);
        } else {
            await store.loadDataAsync(rawData);
        }
        if (withExternal) this.applyExternal(externalEntries, true);
        this.setInfo(dataInfo, externalInfo);

        // Sync views incrementally on no-change loads and cheaply derivable deltas - see deltaFrom.
        // External values are applied in the same action, so a view publishes both at once. Even a
        // full update needs that pass: it reuses rows whose children are unchanged without
        // re-aggregating them, and those rows still hold the old external values.
        const {_filtered} = store,
            unchanged = _filtered === prevRecords,
            delta = unchanged ? null : _filtered.deltaFrom(prevRecords);
        await forEachAsync(this._connectedViews, v =>
            runInAction(() => {
                unchanged || delta ? v.noteCubeUpdated(delta) : v.noteCubeLoaded();
                if (withExternal) v.noteExternalAggregatesChanged();
            })
        );
    }

    /**
     * Update this cube with incremental data set changes and/or info.
     * This method largely delegates to {@link Store.updateData} - see that method for more info.
     *
     * Note that this method will update its views asynchronously in order to avoid locking
     * up the browser when attached to multiple expensive views.
     *
     * @param rawData - data changes to process. If provided as an array, rawData will be processed
     *      into adds and updates, with updates determined by matching existing records by ID.
     * @param infoUpdates - new key-value pairs to be applied to the info given with the data.
     */
    async updateDataAsync(
        rawData: PlainObject[] | StoreTransaction,
        infoUpdates: PlainObject = {}
    ): Promise<void> {
        // 1) Process data
        const changeLog = this.store.updateData(rawData);

        // 2) Process info
        const hasInfoUpdates = !isEmpty(infoUpdates);
        if (hasInfoUpdates) this.setInfo({...this._dataInfo, ...infoUpdates}, this._externalInfo);

        // 3) Notify connected views
        if (changeLog || hasInfoUpdates) {
            await forEachAsync(this._connectedViews, v =>
                v.noteCubeUpdated(changeLog as RecordSetDelta)
            );
        }
    }

    /**
     * Populate the values read by fields with an {@link ExternalAggregator}, replacing all those
     * given before, and apply them to connected views. The data is left as it is.
     *
     * @param aggregates - values for each group, keyed by its dimension values.
     * @param info - optional metadata for these values, such as the time they were computed.
     *      Replaces the info given with any prior external aggregates.
     */
    async loadExternalAggregatesAsync(
        aggregates: ExternalAggregate[],
        info: PlainObject = {}
    ): Promise<void> {
        this.applyExternal(this.parseExternal(aggregates), true);
        this.setInfo(this._dataInfo, info);
        await forEachAsync(this._connectedViews, v => v.noteExternalAggregatesChanged());
    }

    /**
     * Update the values read by fields with an {@link ExternalAggregator}, and apply them to
     * connected views. Each entry merges into any existing entry for the same dimension values,
     * field by field. A null value removes that field's value.
     *
     * @param aggregates - values for each group, keyed by its dimension values.
     * @param infoUpdates - new key-value pairs to be applied to the info given with the external
     *      aggregates.
     */
    async updateExternalAggregatesAsync(
        aggregates: ExternalAggregate[],
        infoUpdates: PlainObject = {}
    ): Promise<void> {
        const hasInfoUpdates = !isEmpty(infoUpdates);
        if (isEmpty(aggregates) && !hasInfoUpdates) return;

        this.applyExternal(this.parseExternal(aggregates), false);
        if (hasInfoUpdates) this.setInfo(this._dataInfo, {...this._externalInfo, ...infoUpdates});
        await forEachAsync(this._connectedViews, v => v.noteExternalAggregatesChanged());
    }

    /**
     * The external values given for a group of leaves, by field name - null if none were given.
     * @param dims - dimension values that define the group, parsed by field type.
     * @internal
     */
    _getExternalValues(dims: PlainObject): PlainObject {
        return this._externalAggregates.get(externalKey(dims)) ?? null;
    }

    /**
     * Similar to `updateDataAsync`, but intended for modifying individual field values in a local
     * uncommitted state - i.e. when updating via an inline grid editor or similar control. Like
     * `updateDataAsync`, this method will update its views asynchronously.
     *
     * This method largely delegates to {@link Store.modifyRecords} - see that method for more info.
     *
     * @param modifications - field-level modifications to apply to existing
     *      Records in this Cube. Each object in the list must have an `id` property identifying
     *      the StoreRecord to modify, plus any other properties with updated field values to apply,
     *      e.g. `{id: 4, quantity: 100}, {id: 5, quantity: 99, customer: 'bob'}`.
     */
    async modifyRecordsAsync(modifications: Some<PlainObject>): Promise<void> {
        const changeLog = this.store.modifyRecords(modifications);

        if (changeLog) {
            await forEachAsync(this._connectedViews, v =>
                v.noteCubeUpdated(changeLog as RecordSetDelta)
            );
        }
    }

    // Key each aggregate by its parsed dimension values. Run before changing any state, so an
    // aggregate that fails to parse leaves the Cube as it was.
    private parseExternal(aggregates: ExternalAggregate[]): Array<[string, PlainObject]> {
        return aggregates.map(({dims, values}) => [
            externalKey(mapValues(dims, (v, name) => this.getField(name)?.parseVal(v) ?? v)),
            values
        ]);
    }

    // Merge parsed aggregates into the existing ones - or in place of them, if `replace`.
    private applyExternal(entries: Array<[string, PlainObject]>, replace: boolean) {
        const {_externalAggregates} = this;
        if (replace) _externalAggregates.clear();
        this._externalVersion++;
        entries.forEach(([key, values]) => {
            const merged = omitBy({..._externalAggregates.get(key), ...values}, isNil);
            if (isEmpty(merged)) {
                _externalAggregates.delete(key);
            } else {
                _externalAggregates.set(key, merged);
            }
        });
    }

    /** Clear all data, external aggregates and info from this Cube. */
    async clearAsync() {
        await this.loadAsync({data: [], externalAggregates: []});
    }

    /**
     * Populate the metadata associated with this cube.
     * @param infoUpdates - new key-value pairs to be applied to the info given with the data.
     */
    updateInfo(infoUpdates: PlainObject = {}) {
        this.setInfo({...this._dataInfo, ...infoUpdates}, this._externalInfo);
        this._connectedViews.forEach(v => v.noteCubeUpdated(null));
    }

    //---------------------
    // Implementation
    //---------------------
    @action
    private setInfo(dataInfo: PlainObject, externalInfo: PlainObject) {
        this._dataInfo = dataInfo;
        this._externalInfo = externalInfo;
        this.info = Object.freeze({...dataInfo, ...externalInfo});
    }

    private validateFields() {
        const {fields} = this,
            names = new Set(fields.map(it => it.name));
        fields.forEach(field => {
            field.aggregator?.dependsOn?.forEach(dep => {
                throwIf(
                    !names.has(dep),
                    `Aggregator for CubeField '${field.name}' depends on unknown field '${dep}'.`
                );
            });
        });
    }

    private parseFields(fields = [], defaults) {
        return fields.map(f => {
            if (f instanceof CubeField) return f;

            if (!isEmpty(defaults)) {
                f = defaultsDeep({}, f, defaults);
            }

            return new CubeField(f);
        });
    }

    override destroy() {
        instanceManager.unregisterCube(this);
        this._connectedViews.forEach(v => v.disconnect());
        super.destroy();
    }
}

// Order-insensitive key for a set of parsed dimension values - LocalDates serialize by `toJSON`.
function externalKey(dims: PlainObject): string {
    return JSON.stringify(sortBy(toPairs(dims), 0));
}
