/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {isEmpty, isEqual, isFinite, isNil, keyBy, omit, pick, uniqBy} from 'lodash';
import {
    type ContextMenuSpec,
    HoistModel,
    managed,
    type PersistOptions,
    type PlainObject
} from '@xh/hoist/core';
import type {Store, StoreConfig, StoreRecord} from '@xh/hoist/data';
import type {FormatRef} from '@xh/hoist/format';
import {action, computed, observableRef} from '@xh/hoist/mobx';
import {Highcharts} from '@xh/hoist/kit/highcharts';
import {throwIf} from '@xh/hoist/utils/js';
import type {PartialDeep} from 'type-fest';
import type {
    CategoryChartType,
    CategorySeriesSpec,
    ResolvedCategorySeries
} from './CategoryChartTypes';
import {ChartModel} from './ChartModel';
import {
    CATEGORY_CHART_SPEC_KEYS,
    type CategoryChartSpec,
    validateCategoryChartSpec
} from './impl/CategoryChartSpec';
import {
    buildCategoryOptions,
    buildCategorySeries,
    categoryAxisLabels,
    type CategoryBuildInput,
    type CategoryChartHandlers,
    categoryLabeler,
    type CategoryPoint,
    resolveCategoryAxes,
    resolveCategorySeriesLayout
} from './impl/CategoryOptions';
import {
    buildChartModelContextMenu,
    type ChartMenuOwnerContext,
    type ChartMenuOwnerToken,
    initChartPersist,
    parseChartStore
} from './impl/ChartModelSupport';
import {
    clearSeriesState,
    hasFieldValue,
    isSeriesHidden,
    isValidSeriesState,
    keepColorSlots,
    linkTargetId,
    pruneSeriesState,
    resolveColorSlots,
    seriesIdsToClear,
    type SplitSeries,
    splitRows,
    splitValueKey,
    templateIdOf,
    withSeriesDefaults,
    withSeriesHidden
} from './impl/ChartSeriesSupport';
import {applyMergePatch, resolveChartColor} from './impl/ChartSpecSupport';
import type {
    ChartExportType,
    ChartLegendSpec,
    ChartPointEvent,
    ChartSeriesState,
    ChartTooltipSpec,
    ValueAxisSpec,
    ValueLineSpec
} from './Types';

/** Config for a {@link CategoryChartModel}. */
export interface CategoryChartConfig {
    /**
     * Data, one record per category, or per category and split value. A `StoreConfig` with no
     * `idSpec` gets a generated id for each row, since chart rows often have no id field.
     */
    store: Store | StoreConfig;

    title?: string;
    subtitle?: string;
    legend?: ChartLegendSpec;
    tooltip?: ChartTooltipSpec;

    /**
     * Field that names each row's category. Categories show in store order, by first appearance.
     * Rows with no category - null, undefined or '' - are skipped.
     */
    categoryField: string;

    /** Title of the category axis. Default the `displayName` of `categoryField`. */
    categoryTitle?: string;

    /**
     * Format of date categories: a date format reference, such as
     * `{name: 'date', fmt: 'MMM YYYY'}`. Applies to `Date` and `LocalDate` values, on the axis,
     * in tooltips and in pie slice names. Other values show as strings.
     *
     * The label is also the category: rows whose dates format to the same label share one
     * category. Default `fmtDate()` for a `Date` and the ISO date for a `LocalDate`.
     */
    categoryFormat?: FormatRef;

    /**
     * Default type of every series. Default 'column'. 'bar' draws horizontal bars, by turning the
     * whole chart on its side. 'pie' draws one series as a pie.
     */
    type?: CategoryChartType;

    /** Value axes. Default one, on the left, with the id 'main'. */
    axes?: ValueAxisSpec[];

    /** Series, in draw and legend order. A pie takes exactly one. */
    series: CategorySeriesSpec[];

    /** Defaults applied under every series spec, as `GridModel` applies `colDefaults`. */
    seriesDefaults?: Partial<CategorySeriesSpec>;

    /**
     * Stack the series of the chart's `type`: 'normal' stacks values, 'percent' stacks each
     * category's share of its total. Series that set another type are not stacked. Default none.
     */
    stacking?: 'normal' | 'percent';

    /** Horizontal reference lines, e.g. a limit or a target. */
    valueLines?: ValueLineSpec[];

    /** Highcharts options, deep-merged last over the options the model builds. */
    highchartsConfig?: PlainObject;

    /** Options to persist the user's state: series visibility. */
    persistWith?: CategoryChartPersistOptions;

    /**
     * Desktop context menu. True (default) for the defaults, false for none, or a list of items
     * or tokens, or a function. Functions and items receive this model, not the internal
     * `ChartModel`. Supports the tokens of `ChartModel`, plus 'restoreDefaults'.
     */
    contextMenu?: CategoryChartContextMenuSpec;

    /** Called when a user clicks a point. */
    onPointClick?: (e: ChartPointEvent) => void;

    /** App-specific data, for use by the app. */
    appData?: PlainObject;

    /** See {@link HoistBase.xhName}. */
    xhName?: string;
}

/**
 * Tokens for the context menu of a {@link CategoryChartModel}: the `ChartMenuToken` tokens, plus
 * 'resetZoom' and 'restoreDefaults'.
 */
export type CategoryChartMenuToken = ChartMenuOwnerToken;

/**
 * Context passed to the context menu function of a {@link CategoryChartModel}, and to each of its
 * custom items.
 */
export interface CategoryChartMenuContext extends ChartMenuOwnerContext<CategoryChartModel> {}

/**
 * Context menu of a {@link CategoryChartModel}: see {@link CategoryChartConfig.contextMenu}.
 */
export type CategoryChartContextMenuSpec = ContextMenuSpec<
    CategoryChartMenuToken,
    CategoryChartMenuContext
>;

export interface CategoryChartPersistOptions extends PersistOptions {
    /** Default 'chart'. */
    path?: string;
    /** True (default) to persist series visibility, or PersistOptions for it. */
    persistSeries?: boolean | PersistOptions;
}

export interface CategoryChartModelDefaults {
    /** Context menu for every chart that does not set its own. */
    contextMenu?: CategoryChartMenuToken[];
    /** Series defaults for every chart that does not set its own. */
    seriesDefaults?: Partial<CategorySeriesSpec>;
}

/**
 * Model for a declarative category chart - columns, bars, lines, areas, a pie or a waterfall
 * over named categories - drawn by {@link CategoryChart}.
 *
 * Build it from one flat config, as for a `GridModel`. Change its series with `addSeries()`,
 * `updateSeries()`, `removeSeries()` and `setSeries()`. Other config keys are fixed after
 * construction.
 *
 * The user's state lives in `seriesState`. Legend clicks and the state methods write it,
 * `persistWith` saves it, and `restoreDefaults()` clears it.
 *
 * State changes apply in place on the live chart. Series changes may rebuild it.
 *
 * A waterfall needs the Highcharts `highcharts-more` module. See `cmp/chart/README.md`.
 */
export class CategoryChartModel extends HoistModel {
    /** App-level defaults. Instance config takes precedence. */
    static defaults: CategoryChartModelDefaults = {
        contextMenu: [
            'viewFullscreen',
            '-',
            'copyToClipboard',
            'printChart',
            '-',
            'downloadPNG',
            'downloadSVG',
            'downloadCSV',
            '-',
            'restoreDefaults'
        ],
        seriesDefaults: null
    };

    declare config: CategoryChartConfig;

    //-----------------------
    // Immutable Properties
    //-----------------------
    readonly store: Store;
    readonly seriesDefaults: Partial<CategorySeriesSpec>;
    readonly onPointClick: (e: ChartPointEvent) => void;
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
    @observableRef accessor categoryField: string = null;
    @observableRef accessor categoryTitle: string = null;
    @observableRef accessor categoryFormat: FormatRef = null;
    @observableRef accessor type: CategoryChartType = null;
    @observableRef accessor axes: ValueAxisSpec[] = null;
    @observableRef accessor series: CategorySeriesSpec[] = [];
    @observableRef accessor stacking: 'normal' | 'percent' = null;
    @observableRef accessor valueLines: ValueLineSpec[] = null;
    @observableRef accessor highchartsConfig: PlainObject = null;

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
    /** Every series, fixed and split, with defaults, state, type, axis and color resolved. */
    @computed
    get resolvedSeries(): ResolvedCategorySeries[] {
        const {templates, data, seriesState, store} = this,
            spec = this.getSpec(),
            axes = resolveCategoryAxes(spec),
            templatesById = keyBy(templates, 'id'),
            stateById = keyBy(seriesState, 'id'),
            {keys: slotKeys, slots} = this.colorSlots;

        return data.series.map((s, idx) => {
            const seriesSpec = templatesById[s.templateId],
                isSplit = s.id !== s.templateId,
                hasColor = !isNil(seriesSpec.color) && seriesSpec.color !== 'auto';
            return {
                id: s.id,
                templateId: s.templateId,
                splitValue: s.splitValue,
                name: isSplit
                    ? splitValueKey(s.splitValue) || '[blank]'
                    : (seriesSpec.name ??
                      store.getField(seriesSpec.field)?.displayName ??
                      seriesSpec.field),
                spec: seriesSpec,
                ...resolveCategorySeriesLayout(seriesSpec, spec, axes),
                color: resolveChartColor(
                    hasColor ? seriesSpec.color : null,
                    slots.get(slotKeys[idx])
                ),
                linkedTo: linkTargetId(s, seriesSpec, templatesById),
                hidden: isSeriesHidden(s, seriesSpec, templatesById, stateById)
            };
        });
    }

    /** Series that are not hidden. */
    @computed
    get visibleSeries(): ResolvedCategorySeries[] {
        return this.resolvedSeries.filter(it => !it.hidden);
    }

    /** The rendered Highcharts chart, if any. For reading only. */
    get highchart(): any {
        return this.chartModel.highchart;
    }

    /**
     * True if a series draws as a waterfall, but the app has not loaded `highcharts-more`. The
     * component then shows a placeholder, and the model sends nothing to the chart. @internal
     */
    get waterfallUnavailable(): boolean {
        return this.hasWaterfall && !!Highcharts && !Highcharts.seriesTypes?.waterfall;
    }

    constructor(config: CategoryChartConfig) {
        super();
        const {
                store,
                seriesDefaults,
                persistWith,
                contextMenu,
                onPointClick,
                appData,
                xhName,
                ...rest
            } = config,
            unknownKeys = Object.keys(omit(rest, CATEGORY_CHART_SPEC_KEYS));
        throwIf(
            unknownKeys.length,
            `Key(s) '${unknownKeys}' not supported in CategoryChartModel. For custom data, use the 'appData' property.`
        );

        this.xhName = xhName ?? null;
        this.store = parseChartStore(this, store);
        this.seriesDefaults = withSeriesDefaults(
            seriesDefaults ?? {},
            CategoryChartModel.defaults.seriesDefaults
        );
        this.onPointClick = onPointClick ?? null;
        this.appData = appData ?? {};
        this.chartModel = new ChartModel({
            highchartsConfig: {},
            contextMenu: buildChartModelContextMenu(
                contextMenu,
                this,
                CategoryChartModel.defaults.contextMenu
            ),
            escapedText: true,
            xhName: this.childXhName('chartModel'),
            xhImpl: true
        });

        this.applySpec(pick(rest, CATEGORY_CHART_SPEC_KEYS) as CategoryChartSpec, true);
        if (persistWith) this.initPersist(persistWith);

        this.addReaction(
            {
                track: () => this.colorSlots,
                run: slots => this.saveColorSlots(slots),
                fireImmediately: true
            },
            {
                track: () => this.structureKey,
                run: () => {
                    if (!this.waterfallUnavailable) this.rebuildChart();
                },
                equals: 'structural',
                fireImmediately: true
            },
            {
                track: () => [this.seriesKey, this.data],
                run: () => {
                    if (this.waterfallUnavailable) return;
                    const series = buildCategorySeries(this.buildInput()),
                        chart = this.highchart;
                    // Prepare the live chart for the new data, which it applies in place, in
                    // one redraw.
                    if (chart && !chart.destroyed) {
                        this.syncCategories(chart);
                        this.syncPieSlices(chart, series);
                    }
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
                track: () => [this.highchart, this.resolvedSeries],
                run: () => this.syncChart(),
                // Run after the rendered chart has taken any new series or options.
                debounce: 0
            }
        );
    }

    //-------------------
    // Series
    //-------------------
    /** Add a series, at `index` or at the end. */
    @action
    addSeries(spec: CategorySeriesSpec, index: number = null) {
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
    updateSeries(id: string, changes: PartialDeep<CategorySeriesSpec>) {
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
    setSeries(series: CategorySeriesSpec[]) {
        this.applySpec({...this.getSpec(), series});
    }

    /**
     * Replace the whole definition in place: every config key but the store, callbacks and other
     * keys that stay in code. For framework code. State is kept, except for a series whose
     * `hidden` changed, or that was removed.
     * @internal
     */
    @action
    setSpec(spec: CategoryChartSpec) {
        this.applySpec(spec);
    }

    /**
     * The whole definition: every config key but the store, callbacks and other keys that stay
     * in code, as configured, without defaults filled in. For framework code. The mirror of
     * `setSpec()`.
     * @internal
     */
    getSpec(): CategoryChartSpec {
        const ret: PlainObject = {};
        CATEGORY_CHART_SPEC_KEYS.forEach(key => {
            const value = this[key];
            if (!isNil(value)) ret[key] = value;
        });
        return ret as CategoryChartSpec;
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

    //-------------------
    // Implementation
    //-------------------
    private loggedWarnings = new Set<string>();

    private readonly handlers: CategoryChartHandlers = {
        onLegendItemClick: id => {
            const series = this.resolvedSeries.find(it => it.id === id);
            if (!series) return;
            if (series.hidden) {
                this.showSeries(id);
            } else {
                this.hideSeries(id);
            }
        },
        onPointClick: (seriesId, index) => {
            const series = this.resolvedSeries.find(it => it.id === seriesId);
            if (!series || !this.onPointClick) return;
            const point = this.data.points[seriesId]?.[index];
            this.onPointClick({
                seriesId,
                splitValue: series.splitValue,
                record: this.handlers.getRecord(seriesId, index),
                value: point?.value ?? null,
                category: point?.category ?? null
            });
        },
        getRecord: (seriesId, index) => {
            const recordId = this.data.points[seriesId]?.[index]?.recordId;
            return isNil(recordId) ? null : this.store.getById(recordId);
        }
    };

    /**
     * Palette slots kept for the life of the model, so a series keeps its color as data reloads
     * and other series come and go. Written by `saveColorSlots()` only.
     */
    @observableRef private accessor keptColorSlots = new Map<string, number>();

    /** True if any series draws as a waterfall, which needs `highcharts-more`. */
    private get hasWaterfall(): boolean {
        return this.resolvedSeries.some(it => it.type === 'waterfall');
    }

    /** The color slot key of each series, and the palette slots that color them. */
    @computed
    private get colorSlots() {
        return resolveColorSlots(
            this.data.series,
            keyBy(this.templates, 'id'),
            this.keptColorSlots
        );
    }

    @action
    private saveColorSlots({keys, slots}: {keys: string[]; slots: Map<string, number>}) {
        const kept = keepColorSlots(slots, keys);
        if (!isEqual(kept, this.keptColorSlots)) this.keptColorSlots = kept;
    }

    /** Series specs with `seriesDefaults` applied. */
    @computed
    private get templates(): CategorySeriesSpec[] {
        const {seriesDefaults} = this;
        return isEmpty(seriesDefaults)
            ? this.series
            : this.series.map(it => withSeriesDefaults(it, seriesDefaults));
    }

    /**
     * Store rows, partitioned into series and read as one point per category. A series skips
     * rows with no value, so one store can hold rows for several series. Where two rows of one
     * series share a category, the last row wins. The model logs a warning if their values
     * differ.
     */
    @computed
    private get data(): CategoryData {
        const {categoryField, templates} = this,
            spec = this.getSpec(),
            axes = resolveCategoryAxes(spec),
            categoryLabel = categoryLabeler(spec.categoryFormat),
            records = this.store.records.filter(rec => !isBlank(rec.data[categoryField])),
            categories = uniqBy(
                records.map(rec => rec.data[categoryField]),
                categoryLabel
            ),
            templatesById = keyBy(templates, 'id'),
            isWaterfall = (t: CategorySeriesSpec) =>
                resolveCategorySeriesLayout(t, spec, axes).type === 'waterfall',
            // A waterfall sum row has no value of its own. In a split waterfall, a sum row with
            // no split value applies to every split series, and makes no series of its own.
            isSharedSum = (rec: StoreRecord, t: CategorySeriesSpec) =>
                !!t.splitBy && isBlank(rec.data[t.splitBy]) && sumKind(rec, t) != null,
            {series, overflow} = splitRows(
                records,
                templates,
                (rec, t) =>
                    hasFieldValue(rec, t) ||
                    (isWaterfall(t) && sumKind(rec, t) != null && !isSharedSum(rec, t))
            ),
            points: Record<string, CategoryPoint[]> = {},
            duplicates: Record<string, number> = {};

        series.forEach(s => {
            const seriesSpec = templatesById[s.templateId],
                {type} = resolveCategorySeriesLayout(seriesSpec, spec, axes),
                byCategory = new Map<string, StoreRecord>();
            s.rows.forEach(rec => {
                const key = categoryLabel(rec.data[categoryField]),
                    prev = byCategory.get(key);
                if (prev && prev.data[seriesSpec.field] !== rec.data[seriesSpec.field]) {
                    duplicates[s.id] = (duplicates[s.id] ?? 0) + 1;
                }
                byCategory.set(key, rec);
            });
            // A series' own row for a category wins over a shared sum row.
            if (type === 'waterfall' && seriesSpec.splitBy) {
                records.forEach(rec => {
                    const key = categoryLabel(rec.data[categoryField]);
                    if (!byCategory.has(key) && isSharedSum(rec, seriesSpec)) {
                        byCategory.set(key, rec);
                    }
                });
            }

            const pts = categories.map(category => {
                const rec = byCategory.get(categoryLabel(category));
                return toPoint(category, rec, seriesSpec, type === 'waterfall');
            });
            // A pie holds only the categories that have a value.
            points[s.id] = type === 'pie' ? pts.filter(it => it.recordId != null) : pts;
        });

        this.logOverflow(overflow);
        this.logDuplicates(duplicates);
        return {series, categories, points};
    }

    /**
     * What the chart's options depend on, apart from data. Compared structurally. Categories are
     * data: a load that re-sorts, adds or removes them updates the live chart in place.
     */
    private get structureKey() {
        return {
            spec: this.getSpec(),
            series: this.seriesKey,
            categoryTitle: this.defaultCategoryTitle
        };
    }

    /** The resolved series without their state. */
    private get seriesKey() {
        return this.resolvedSeries.map(it => omit(it, 'hidden'));
    }

    private get defaultCategoryTitle(): string {
        const {categoryField} = this;
        return this.store.getField(categoryField)?.displayName ?? categoryField;
    }

    private buildInput(): CategoryBuildInput {
        const {data} = this;
        return {
            spec: this.getSpec(),
            series: this.resolvedSeries,
            categories: data.categories,
            points: data.points,
            defaultCategoryTitle: this.defaultCategoryTitle,
            handlers: {
                ...this.handlers,
                onPointClick: this.onPointClick ? this.handlers.onPointClick : null
            }
        };
    }

    /**
     * Give the chart new options, and series with the user's current state, so a rebuilt chart
     * draws that state on its first paint.
     */
    private rebuildChart() {
        const input = this.buildInput();
        this.chartModel.setHighchartsConfig(buildCategoryOptions(input));
        this.chartModel.setSeries(buildCategorySeries(input));
    }

    @action
    private applySpec(spec: CategoryChartSpec, initial = false) {
        spec = spec ?? ({} as CategoryChartSpec);
        const problems = validateCategoryChartSpec(spec, {
            fields: this.store.fields.map(it => ({name: it.name, type: it.type}))
        });
        if (problems.length) this.logWarn('Problems in chart config:', problems);

        if (!initial) {
            const cleared = seriesIdsToClear(this.series, spec.series ?? []);
            this.seriesState = clearSeriesState(this.seriesState, cleared);
        }

        DEFINITION_KEYS.forEach(key => ((this as any)[key] = spec[key] ?? null));
        this.series = spec.series ?? [];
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

    private initPersist({
        path = 'chart',
        persistSeries = true,
        ...rootPersistWith
    }: CategoryChartPersistOptions) {
        initChartPersist(this, rootPersistWith, [
            {
                enabled: persistSeries,
                path: `${path}.series`,
                get: () => this.seriesState,
                set: v => this.setSeriesState(v)
            }
        ]);
    }

    private logOverflow(overflow: Record<string, number>) {
        Object.entries(overflow).forEach(([id, count]) =>
            this.logWarnOnce(
                `overflow:${id}:${count}`,
                `Series '${id}' has ${count} more split value(s) than its splitLimit. They are not shown.`
            )
        );
    }

    private logDuplicates(duplicates: Record<string, number>) {
        Object.entries(duplicates).forEach(([id, count]) =>
            this.logWarnOnce(
                `duplicate:${id}:${count}`,
                `Series '${id}' has ${count} row(s) whose value differs from an earlier row of the same category. The last row for each category is shown.`
            )
        );
    }

    private logWarnOnce(key: string, msg: string) {
        if (this.loggedWarnings.has(key)) return;
        this.loggedWarnings.add(key);
        this.logWarn(msg);
    }

    //------------------------------------
    // Apply state to the live chart
    //------------------------------------
    private syncChart() {
        const chart = this.highchart;
        if (!chart || chart.destroyed) return;

        let redraw = this.syncCategories(chart);
        this.resolvedSeries.forEach(rs => {
            const s = chart.series?.find(it => it.options?.id === rs.id);
            if (s && s.visible === rs.hidden) {
                s.setVisible(!rs.hidden, false);
                redraw = true;
            }
        });
        if (redraw) chart.redraw();
    }

    /**
     * Set the categories of the live chart to those of the data, without a redraw. A chart built
     * from the options of an earlier build, such as on a theme switch, holds that build's
     * categories. True if they changed.
     */
    private syncCategories(chart: any): boolean {
        const axis = this.type === 'pie' ? null : chart.xAxis?.[0];
        if (!axis) return false;
        const categories = categoryAxisLabels(this.data.categories, this.categoryFormat);
        if (isEqual(axis.categories ?? [], categories)) return false;
        axis.setCategories(categories, false);
        return true;
    }

    /**
     * Keep hidden pie slices hidden by name. New data of the same length updates the live
     * slices one by one, by index, and each slice keeps its visibility, so a re-sort would
     * otherwise hide another slice.
     */
    private syncPieSlices(chart: any, series: PlainObject[]) {
        const points: any[] = this.type === 'pie' ? chart.series?.[0]?.points : null,
            data: PlainObject[] = series[0]?.data;
        if (!points || points.length !== data?.length) return;
        const hidden = new Set(points.filter(it => !it.visible).map(it => it.name));
        if (!hidden.size) return;
        points.forEach((pt, idx) => {
            const visible = !hidden.has(data[idx].name);
            if (pt.visible !== visible) pt.setVisible(visible, false);
        });
    }
}

//------------------
// Implementation
//------------------
interface CategoryData {
    series: SplitSeries<StoreRecord>[];
    categories: any[];
    points: Record<string, CategoryPoint[]>;
}

const DEFINITION_KEYS = CATEGORY_CHART_SPEC_KEYS.filter(it => it !== 'series');

function toPoint(
    category: any,
    rec: StoreRecord,
    spec: CategorySeriesSpec,
    isWaterfall: boolean
): CategoryPoint {
    if (!rec) return {category, value: null, recordId: null, sum: null};
    const value = rec.data[spec.field];
    return {
        category,
        value: isFinite(value) ? value : null,
        recordId: rec.id,
        sum: isWaterfall ? sumKind(rec, spec) : null
    };
}

/** True for null, undefined and '' - a row with no category, or no split value. */
function isBlank(v: unknown): boolean {
    return isNil(v) || v === '';
}

/** The waterfall sum a row marks, if any. */
function sumKind(rec: StoreRecord, spec: CategorySeriesSpec): CategoryPoint['sum'] {
    const {sumField, intermediateSumField} = spec;
    if (sumField && rec.data[sumField]) return 'total';
    if (intermediateSumField && rec.data[intermediateSumField]) return 'intermediate';
    return null;
}
