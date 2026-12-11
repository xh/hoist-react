/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {isEmpty, isEqual, isNil, keyBy, omit, pick} from 'lodash';
import {HoistModel, managed, type PlainObject} from '@xh/hoist/core';
import type {Store, StoreConfig, StoreRecord, StoreRecordId} from '@xh/hoist/data';
import {Highcharts} from '@xh/hoist/kit/highcharts';
import {action, bindableRef, computed, observableRef} from '@xh/hoist/mobx';
import {throwIf} from '@xh/hoist/utils/js';
import type {ReactNode} from 'react';
import type {PartialDeep} from 'type-fest';
import {ChartModel} from './ChartModel';
import {
    buildChartModelContextMenu,
    type ChartMenuOwnerContextMenuSpec,
    type ChartMenuOwnerToken,
    parseChartStore
} from './impl/ChartModelSupport';
import {
    clearSeriesState,
    isSeriesHidden,
    isValidSeriesState,
    keepColorSlots,
    linkTargetId,
    pruneSeriesState,
    resolveColorSlots,
    type SeriesTemplateLike,
    seriesSpecColor,
    seriesIdsToClear,
    type SplitSeries,
    splitValueKey,
    templateIdOf,
    withSeriesDefaults,
    withSeriesHidden
} from './impl/ChartSeriesSupport';
import {applyMergePatch, resolveChartColor} from './impl/ChartSpecSupport';
import type {
    ChartColor,
    ChartExportType,
    ChartLegendSpec,
    ChartPointEvent,
    ChartSeriesState,
    ChartSplitCounts,
    ChartTooltipSpec,
    ValueLineSpec
} from './Types';

/** The keys of a series spec that every declarative chart model reads. */
export interface BaseStoreChartSeriesSpec extends SeriesTemplateLike {
    id: string;
    name?: string;
    field: string;
    color?: ChartColor;
}

/** The fields of a resolved series that every declarative chart model sets. */
export interface BaseResolvedSeries<S extends BaseStoreChartSeriesSpec> {
    /** Series id. `<templateId>|<splitValue>` for a split series. */
    id: string;
    /** Id of the spec this series comes from. */
    templateId: string;
    /** The split value, or null for a fixed series. */
    splitValue: any;
    /** Display name, as plain text. */
    name: string;
    /** The template spec, with `seriesDefaults` applied. */
    spec: S;
    /** CSS color. */
    color: string;
    /** Id of the series this one follows, by its spec's `linkedTo`, or null. */
    linkedTo: string;
    /** True if hidden, by the user's state or else by the spec - or as the series it follows. */
    hidden: boolean;
}

/** The config keys that every declarative chart model takes. */
export interface BaseStoreChartConfig<S extends BaseStoreChartSeriesSpec> {
    store: Store | StoreConfig;
    title?: string;
    subtitle?: string;
    legend?: ChartLegendSpec;
    tooltip?: ChartTooltipSpec;
    series: S[];
    seriesDefaults?: Partial<S>;
    valueLines?: ValueLineSpec[];
    highchartsConfig?: PlainObject;
    persistWith?: unknown;
    contextMenu?: ChartMenuOwnerContextMenuSpec<any>;
    onPointClick?: (e: ChartPointEvent) => void;
    /**
     * Text/element to display over the chart while none of its series has a point. Defaults to
     * null, in which case no empty text will be shown.
     */
    emptyText?: ReactNode;
    /** True (default) to hide empty text until after the Store has been loaded at least once. */
    hideEmptyTextBeforeLoad?: boolean;
    appData?: PlainObject;
    xhName?: string;
}

/** The app-level defaults that every declarative chart model takes. */
export interface BaseStoreChartModelDefaults<S extends BaseStoreChartSeriesSpec> {
    contextMenu?: ChartMenuOwnerToken[];
    seriesDefaults?: Partial<S>;
}

/** What a subclass passes to the {@link BaseStoreChartModel} constructor. @internal */
export interface BaseStoreChartModelSetup<S extends BaseStoreChartSeriesSpec> {
    /** Class name, for error messages. */
    name: string;
    /** The keys of the model's spec. */
    specKeys: readonly string[];
    /** The `static defaults` of the subclass. */
    defaults: BaseStoreChartModelDefaults<S>;
    /** Default 'chart'. */
    highchartsConstructor?: 'chart' | 'stockChart';
    /** See the `ChartModel` config of the same name. Default true. */
    matchPointsOnUpdate?: boolean;
}

/**
 * Base class of the declarative chart models, which draw series read from a `Store`: the
 * {@link TimeSeriesChartModel}, the {@link CategoryChartModel} and the {@link XYChartModel}. It owns what those models
 * share: the store, series specs and their edits, the user's series state, series colors,
 * persistence of series state, and copy and export.
 *
 * Each subclass reads its data, resolves its series layout, and builds the Highcharts options and
 * series. Apps build the subclasses, never this class.
 *
 * @typeParam S - the model's series spec.
 * @typeParam R - the model's resolved series.
 * @typeParam Spec - the model's spec: the config keys that describe the chart.
 * @typeParam D - the model's data, read from the store.
 */
export abstract class BaseStoreChartModel<
    S extends BaseStoreChartSeriesSpec,
    R extends BaseResolvedSeries<S>,
    Spec extends {series?: S[]},
    D extends {
        series: SplitSeries<StoreRecord>[];
        splitCounts: Record<string, ChartSplitCounts>;
    }
> extends HoistModel {
    //-----------------------
    // Immutable Properties
    //-----------------------
    readonly store: Store;
    readonly seriesDefaults: Partial<S>;
    readonly onPointClick: (e: ChartPointEvent) => void;
    readonly hideEmptyTextBeforeLoad: boolean;
    readonly appData: PlainObject;

    /** The model of the rendered chart. @internal */
    @managed readonly chartModel: ChartModel;

    //------------------------------------------------------------------------
    // Config - read-only. Change series with the series methods, which keep
    // the user's state in step.
    //------------------------------------------------------------------------
    @observableRef accessor title: string = null;
    @observableRef accessor subtitle: string = null;
    @observableRef accessor legend: ChartLegendSpec = null;
    @observableRef accessor tooltip: ChartTooltipSpec = null;
    @observableRef accessor series: S[] = [];
    @observableRef accessor valueLines: ValueLineSpec[] = null;
    @observableRef accessor highchartsConfig: PlainObject = null;
    @bindableRef accessor emptyText: ReactNode = null;

    //---------------------------------
    // State - the user's adjustments
    //---------------------------------
    /**
     * Per-series overrides of the config, by series id. Set with `showSeries()`,
     * `hideSeries()` and `setSeriesState()`.
     */
    @observableRef accessor seriesState: ChartSeriesState[] = [];

    //-----------------
    // Derived state
    //-----------------
    /** Every series, fixed and split, with defaults, state, layout and color resolved. */
    @computed
    get resolvedSeries(): R[] {
        const {templates, data, seriesState, store} = this,
            layoutOf = this.seriesLayoutResolver(),
            templatesById = keyBy(templates, 'id'),
            stateById = keyBy(seriesState, 'id'),
            {keys: slotKeys, slots, forPoints} = this.colorSlots;

        return data.series.map((s, idx) => {
            const spec = templatesById[s.templateId],
                isSplit = s.id !== s.templateId;
            return {
                id: s.id,
                templateId: s.templateId,
                splitValue: s.splitValue,
                name: isSplit
                    ? splitValueKey(s.splitValue) || '[blank]'
                    : (spec.name ?? store.getField(spec.field)?.displayName ?? spec.field),
                spec,
                ...layoutOf(spec),
                color: resolveChartColor(
                    seriesSpecColor(s, spec),
                    forPoints ? null : slots.get(slotKeys[idx])
                ),
                linkedTo: linkTargetId(s, spec, templatesById),
                hidden: isSeriesHidden(s, spec, templatesById, stateById)
            } as R;
        });
    }

    /** Series that are not hidden. */
    @computed
    get visibleSeries(): R[] {
        return this.resolvedSeries.filter(it => !it.hidden);
    }

    /**
     * The values of each `splitBy` series and the series made from them, by the id of its spec.
     * When `valueCount` is greater than `seriesCount`, the split reached its `splitLimit`, and the
     * chart leaves out the values past it. Read it to tell users that a chart is not complete.
     */
    get splitCounts(): Record<string, ChartSplitCounts> {
        return this.data.splitCounts;
    }

    /** The rendered Highcharts chart, if any. For reading only. */
    get highchart(): any {
        return this.chartModel.highchart;
    }

    /**
     * The first Highcharts series type that a series needs and the app has not loaded, such as
     * 'waterfall' without `highcharts-more`, or null. The component then shows a placeholder, and
     * the model sends nothing to the chart. @internal
     */
    get missingSeriesType(): string {
        if (!Highcharts) return null;
        return this.requiredSeriesTypes.find(it => !Highcharts.seriesTypes?.[it]) ?? null;
    }

    /**
     * Subclasses call `initChart()` once their own fields are set, to apply the config and start
     * the model's reactions.
     */
    protected constructor(config: BaseStoreChartConfig<S>, setup: BaseStoreChartModelSetup<S>) {
        super();
        const {
                store,
                seriesDefaults,
                persistWith,
                contextMenu,
                onPointClick,
                emptyText = null,
                hideEmptyTextBeforeLoad = true,
                appData,
                xhName,
                ...rest
            } = config,
            unknownKeys = Object.keys(omit(rest, setup.specKeys));
        throwIf(
            unknownKeys.length,
            `Key(s) '${unknownKeys}' not supported in ${setup.name}. For custom data, use the 'appData' property.`
        );

        this.specKeys = setup.specKeys;
        this.xhName = xhName ?? null;
        this.store = parseChartStore(this, store);
        this.seriesDefaults = withSeriesDefaults(
            seriesDefaults ?? {},
            setup.defaults.seriesDefaults
        );
        this.onPointClick = onPointClick ?? null;
        this.emptyText = emptyText;
        this.hideEmptyTextBeforeLoad = hideEmptyTextBeforeLoad;
        this.appData = appData ?? {};
        this.chartModel = new ChartModel({
            highchartsConfig: {},
            contextMenu: buildChartModelContextMenu(contextMenu, this, setup.defaults.contextMenu),
            highchartsConstructor: setup.highchartsConstructor ?? 'chart',
            matchPointsOnUpdate: setup.matchPointsOnUpdate ?? true,
            escapedText: true,
            xhName: this.childXhName('chartModel'),
            xhImpl: true
        });
        this.addReaction({
            track: () =>
                this.hideEmptyTextBeforeLoad && !this.store.lastLoaded ? null : this.emptyText,
            run: text => (this.chartModel.emptyText = text),
            fireImmediately: true
        });
    }

    //-------------------
    // Series
    //-------------------
    /** Add a series, at `index` or at the end. */
    @action
    addSeries(spec: S, index: number = null) {
        throwIf(
            this.series.some(it => it.id === spec.id),
            `Series '${spec.id}' already exists.`
        );
        const series = [...this.series];
        series.splice(index ?? series.length, 0, spec);
        this.applySpec({...this.getSpec(), series});
    }

    /**
     * Merge changes into one series. Objects merge key by key, arrays replace whole, and null
     * deletes a key. An id that matches no series changes nothing.
     */
    @action
    updateSeries(id: string, changes: PartialDeep<S>) {
        const series = this.series.map(it => (it.id === id ? applyMergePatch(it, changes) : it));
        this.applySpec({...this.getSpec(), series});
    }

    /** Remove a series. */
    @action
    removeSeries(id: string) {
        const series = this.series.filter(it => it.id !== id);
        this.applySpec({...this.getSpec(), series});
    }

    /** Replace the series, e.g. to reorder them. State is kept by id. */
    @action
    setSeries(series: S[]) {
        this.applySpec({...this.getSpec(), series});
    }

    /**
     * Replace the whole definition in place: every config key but the store, callbacks and other
     * keys that stay in code. For framework code. State is kept, except where the value it
     * overlays changed, such as a series whose `hidden` changed, or that was removed.
     * @internal
     */
    @action
    setSpec(spec: Spec) {
        this.applySpec(spec);
    }

    /**
     * The whole definition: every config key but the store, callbacks and other keys that stay
     * in code, as configured, without defaults filled in. For framework code. The mirror of
     * `setSpec()`.
     * @internal
     */
    getSpec(): Spec {
        const ret: PlainObject = {};
        this.specKeys.forEach(key => {
            const value = this.specValue(key);
            if (!isNil(value)) ret[key] = value;
        });
        return ret as Spec;
    }

    //-------------------
    // State
    //-------------------
    /** Show a series. Takes a fixed or a split series id. */
    @action
    showSeries(id: string) {
        this.setSeriesHidden(id, false);
    }

    /** Hide a series. Takes a fixed or a split series id. */
    @action
    hideSeries(id: string) {
        this.setSeriesHidden(id, true);
    }

    /** Replace the series state. An invalid state is logged and ignored. */
    @action
    setSeriesState(state: ChartSeriesState[]) {
        if (!isValidSeriesState(state)) {
            this.logWarn('Ignoring invalid series state', state);
            return;
        }
        this.seriesState = this.prune(
            state.map(it => (isNil(it.hidden) ? {id: it.id} : {id: it.id, hidden: it.hidden}))
        );
    }

    /** Clear the user's state, returning the chart to its config. */
    @action
    restoreDefaults() {
        this.seriesState = [];
    }

    //-------------------
    // Copy and export
    //-------------------
    /**
     * Copy the chart to the clipboard, as a PNG image, and toast the result. WebKit-based
     * browsers only. See {@link ChartModel.copyToClipboardAsync}.
     */
    async copyToClipboardAsync() {
        await this.chartModel.copyToClipboardAsync();
    }

    /**
     * Download the chart as an image or a PDF, or its data as CSV, built in the browser. See
     * {@link ChartModel.localExportAsync}.
     *
     * @param filename - name of the file, without its extension. Null for a name taken from the
     *      chart's title.
     * @param type - default 'png'.
     */
    async localExportAsync(filename: string, type: ChartExportType = 'png') {
        await this.chartModel.localExportAsync(filename, type);
    }

    //------------------------
    // Subclass contract
    //------------------------
    /** Store rows, partitioned into series. Subclasses mark it `@computed`. */
    protected abstract get data(): D;

    /** What the chart's options depend on, apart from data and state. Compared structurally. */
    protected abstract get structureKey(): unknown;

    /** A function that returns the model's own fields of a resolved series, such as its axis. */
    protected abstract seriesLayoutResolver(): (spec: S) => Omit<R, keyof BaseResolvedSeries<S>>;

    /** Problems with a spec, each prefixed by its path. */
    protected abstract validateSpec(spec: Spec): string[];

    /** Highcharts options for the chart, without its series. */
    protected abstract buildOptions(): PlainObject;

    /** Highcharts series options. */
    protected abstract buildSeries(): PlainObject[];

    /** Id of the record behind a point, by series id and point index. */
    protected abstract recordIdAt(seriesId: string, index: number): StoreRecordId;

    /** Apply the model's state to the live chart, in place. */
    protected abstract syncChart(): void;

    /** Set up persistence. Called by `initChart()` when the config has `persistWith`. */
    protected abstract initPersist(persistWith: unknown): void;

    /** Highcharts series types the current series need, beyond those of base Highcharts. */
    protected get requiredSeriesTypes(): string[] {
        return [];
    }

    /** Spec keys that hold the default of a state value, and are not assigned as config. */
    protected get stateKeys(): readonly string[] {
        return [];
    }

    /** Values that the live chart should follow, besides the resolved series. */
    protected get syncKey(): unknown[] {
        return [];
    }

    /** The value of a spec key, for `getSpec()`. */
    protected specValue(key: string): unknown {
        return this[key];
    }

    /** Prepare the live chart for new series, which it then applies in place, in one redraw. */
    protected beforeSetSeries(chart: any, series: PlainObject[]) {}

    //-------------------
    // Implementation
    //-------------------
    private readonly specKeys: readonly string[];
    private loggedWarnings = new Set<string>();

    /**
     * Palette slots kept for the life of the model, so a series keeps its color as data reloads
     * and other series come and go. Written by `saveColorSlots()` only.
     */
    @observableRef private accessor keptColorSlots = new Map<string, number>();

    /**
     * Palette slots kept for `colorSlotPoints`, by point id. Kept apart from the series slots, so
     * a chart that changes between a pie and another type starts each at its own first color.
     */
    @observableRef private accessor keptPointColorSlots = new Map<string, number>();

    /** Apply the config and start the model's reactions. Called once, by the subclass. */
    protected initChart(config: BaseStoreChartConfig<S>) {
        this.applySpec(pick(config, this.specKeys) as Spec, true);
        if (config.persistWith) this.initPersist(config.persistWith);

        this.addReaction(
            {
                track: () => this.colorSlots,
                run: slots => this.saveColorSlots(slots),
                fireImmediately: true
            },
            {
                track: () => this.structureKey,
                run: () => {
                    if (!this.missingSeriesType) this.rebuildChart();
                },
                equals: 'structural',
                fireImmediately: true
            },
            {
                track: () => [this.seriesKey, this.data],
                run: () => {
                    if (this.missingSeriesType) return;
                    const series = this.buildSeries(),
                        chart = this.highchart;
                    if (chart && !chart.destroyed) this.beforeSetSeries(chart, series);
                    this.chartModel.setSeries(series);
                },
                equals: (a, b) => a[1] === b[1] && isEqual(a[0], b[0]),
                fireImmediately: true
            },
            {
                // A new chart may come from a rebuild the model did not start, such as a theme
                // switch or a remount, and hold the state of its last build. Apply the current
                // state at once, in the task that built it, before the browser paints it.
                track: () => this.highchart,
                run: () => this.syncChart()
            },
            {
                track: () => [this.highchart, this.resolvedSeries, ...this.syncKey],
                run: () => this.syncChart(),
                // Run after the rendered chart has taken any new series or options.
                debounce: 0
            }
        );
    }

    /** Series specs with `seriesDefaults` applied. */
    @computed
    protected get templates(): S[] {
        const {seriesDefaults} = this;
        return isEmpty(seriesDefaults)
            ? this.series
            : this.series.map(it => withSeriesDefaults(it, seriesDefaults));
    }

    /**
     * Points that take the palette colors in place of the series, such as the slices of a pie,
     * or null if the series take them. A point keeps its color by id as data reloads, as a split
     * series does by split value. Default null.
     */
    protected get colorSlotPoints(): {id: string; color?: ChartColor}[] {
        return null;
    }

    /** The CSS color of one of the `colorSlotPoints`. */
    protected pointColor(point: {id: string; color?: ChartColor}): string {
        return resolveChartColor(point.color, this.colorSlots.slots.get(point.id));
    }

    /** The resolved series without their state. */
    protected get seriesKey() {
        return this.resolvedSeries.map(it => omit(it, 'hidden'));
    }

    /** The color slot key of each series, and the palette slots that color them. */
    @computed
    private get colorSlots() {
        const points = this.colorSlotPoints,
            forPoints = points != null;
        return {
            ...resolveColorSlots(
                this.data.series,
                keyBy(this.templates, 'id'),
                forPoints ? this.keptPointColorSlots : this.keptColorSlots,
                points
            ),
            forPoints
        };
    }

    @action
    private saveColorSlots({
        liveKeys,
        slots,
        forPoints
    }: {
        liveKeys: string[];
        slots: Map<string, number>;
        forPoints: boolean;
    }) {
        const kept = keepColorSlots(slots, liveKeys);
        if (forPoints) {
            if (!isEqual(kept, this.keptPointColorSlots)) this.keptPointColorSlots = kept;
        } else if (!isEqual(kept, this.keptColorSlots)) {
            this.keptColorSlots = kept;
        }
    }

    /**
     * Give the chart new options, and series with the user's current state, so a rebuilt chart
     * draws that state on its first paint.
     */
    private rebuildChart() {
        this.chartModel.setHighchartsConfig(this.buildOptions());
        this.chartModel.setSeries(this.buildSeries());
    }

    @action
    protected applySpec(spec: Spec, initial = false) {
        spec = spec ?? ({} as Spec);
        const problems = this.validateSpec(spec);
        if (problems.length) this.logWarn('Problems in chart config:', problems);

        if (!initial) {
            const cleared = seriesIdsToClear(this.series, spec.series ?? []);
            this.seriesState = clearSeriesState(this.seriesState, cleared);
        }

        const {stateKeys} = this;
        this.specKeys.forEach(key => {
            if (key !== 'series' && !stateKeys.includes(key)) {
                (this as any)[key] = spec[key] ?? null;
            }
        });
        this.series = spec.series ?? [];
    }

    /** Toggle a series, as a click on its legend item does. */
    protected toggleSeries(id: string) {
        const series = this.resolvedSeries.find(it => it.id === id);
        if (!series) return;
        if (series.hidden) {
            this.showSeries(id);
        } else {
            this.hideSeries(id);
        }
    }

    /** The record behind a point, by series id and point index, or null. */
    protected getRecord(seriesId: string, index: number): StoreRecord {
        const recordId = this.recordIdAt(seriesId, index);
        return isNil(recordId) ? null : this.store.getById(recordId);
    }

    /** Fields of the store, for spec validation. */
    protected get specFields() {
        return this.store.fields.map(it => ({name: it.name, type: it.type}));
    }

    /**
     * Show and hide the series of the live chart to match their state, without a redraw. True if
     * any changed.
     */
    protected syncSeriesVisibility(chart: any): boolean {
        let ret = false;
        this.resolvedSeries.forEach(rs => {
            const s = chart.series?.find(it => it.options?.id === rs.id);
            if (s && s.visible === rs.hidden) {
                s.setVisible(!rs.hidden, false);
                ret = true;
            }
        });
        return ret;
    }

    protected logSplitLimits(splitCounts: Record<string, ChartSplitCounts>) {
        Object.entries(splitCounts).forEach(([id, {valueCount, seriesCount}]) => {
            if (valueCount <= seriesCount) return;
            this.logWarnOnce(
                `splitLimit:${id}:${valueCount}`,
                `Series '${id}' has ${valueCount} split values, and its splitLimit draws the ` +
                    `first ${seriesCount}. Read splitCounts to tell users.`
            );
        });
    }

    /** Warn once per count of the values each series skips, by id, on a log axis. */
    protected logSkippedOnLogAxis(skipped: Record<string, number>) {
        Object.entries(skipped).forEach(([id, count]) =>
            this.logWarnOnce(
                `log:${id}:${count}`,
                `Series '${id}' has ${count} point(s) at or below zero on a logarithmic axis. They are not shown.`
            )
        );
    }

    protected logWarnOnce(key: string, msg: string) {
        if (this.loggedWarnings.has(key)) return;
        this.loggedWarnings.add(key);
        this.logWarn(msg);
    }

    private setSeriesHidden(id: string, hidden: boolean) {
        const templateId = templateIdOf(id),
            template = this.templates.find(it => it.id === templateId);
        // A split id names a series that may not be in the data yet - its state is kept.
        if (!template || !template.splitBy !== (id === templateId)) {
            this.logWarn(`Unknown series '${id}'`);
            return;
        }
        if (template.linkedTo) {
            this.logWarn(
                `Series '${id}' follows '${template.linkedTo}' - show or hide that series`
            );
            return;
        }
        this.seriesState = this.prune(
            withSeriesHidden(this.seriesState, id, hidden, template.hidden)
        );
    }

    private prune(state: ChartSeriesState[]): ChartSeriesState[] {
        const liveIds = new Set(this.data.series.map(it => it.id));
        return pruneSeriesState(state, this.templates, liveIds);
    }
}
