/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {ReactNode} from 'react';
import {isBoolean, isEqual, isFinite, isNil, keyBy, omit, sortBy} from 'lodash';
import type {ContextMenuSpec, PersistOptions, PlainObject} from '@xh/hoist/core';
import type {DateRangeSelection} from '@xh/hoist/cmp/daterange';
import type {Store, StoreConfig, StoreRecord, StoreRecordId} from '@xh/hoist/data';
import type {FormatRef} from '@xh/hoist/format';
import {action, computed, observableRef} from '@xh/hoist/mobx';
import {BaseStoreChartModel} from './BaseStoreChartModel';
import {
    type ChartMenuOwnerContext,
    type ChartMenuOwnerToken,
    initChartPersist
} from './impl/ChartModelSupport';
import {axisBounds} from './impl/ChartOptionsSupport';
import {type SplitSeries, splitRows} from './impl/ChartSeriesSupport';
import {toEpochMs} from './impl/ChartSpecSupport';
import {
    buildTimeSeriesOptions,
    buildTimeSeriesSeries,
    MODEL_TRIGGER,
    rebaseSeriesOptions,
    resolveSeriesAxis,
    resolveTimeSeriesLayout,
    resolveValueAxisType,
    type TimeSeriesBuildInput,
    type TimeSeriesChartHandlers,
    type TimePoint
} from './impl/TimeSeriesOptions';
import {
    buildRangeContext,
    findRangePresetIndex,
    isRelativeRange,
    isValidTimeSeriesRange,
    type RangePresetButton,
    rangeFromExtremes,
    rangePresetLabel,
    resolveTimeSeriesRange,
    type TimeExtent
} from './impl/TimeSeriesRange';
import {
    TIME_SERIES_CHART_SPEC_KEYS,
    type TimeSeriesChartSpec,
    validateTimeSeriesChartSpec
} from './impl/TimeSeriesChartSpec';
import type {
    ResolvedTimeSeries,
    TimeBandSpec,
    TimeMarkerSpec,
    TimeSeriesAxisSpec,
    TimeSeriesCrosshairSpec,
    TimeSeriesPaneSpec,
    TimeSeriesRange,
    TimeSeriesRebase,
    TimeSeriesSpec
} from './TimeSeriesChartTypes';
import type {
    ChartFormatFn,
    ChartLegendSpec,
    ChartPointEvent,
    ChartSplitCounts,
    ChartTooltipSpec,
    ValueLineSpec
} from './Types';

/** Config for a {@link TimeSeriesChartModel}. */
export interface TimeSeriesChartConfig {
    /**
     * Data, one record per row. A `StoreConfig` with no `idSpec` gets a generated id for each
     * row, since chart rows often have no id field.
     */
    store: Store | StoreConfig;

    title?: string;
    subtitle?: string;
    legend?: ChartLegendSpec;
    tooltip?: ChartTooltipSpec;

    /** Field holding each row's time: a `Date`, a `LocalDate` or epoch ms. */
    timeField: string;

    /**
     * Format of the time that heads the tooltip: a date format reference, such as 'dateTime' or
     * `{name: 'date', fmt: 'D MMM YYYY'}`, or a function. Default a long date, with the time of
     * day when any point has one.
     */
    timeFormat?: FormatRef | ChartFormatFn;

    /**
     * Format of the time axis labels: a date format reference or a function. One format applies
     * at every zoom level. Default labels that change with the zoom level, from years down to
     * times of day.
     */
    timeAxisFormat?: FormatRef | ChartFormatFn;

    /**
     * True (default) to close gaps where no data exists - weekends, holidays, overnight - so
     * points sit evenly. False for a true time scale, where gaps show as gaps.
     */
    collapseGaps?: boolean;

    /** Stacked panes that share one time axis. Default one pane, `main`. */
    panes?: TimeSeriesPaneSpec[];

    /** Value axes. Default one per pane, on the right, with the pane's id. */
    axes?: TimeSeriesAxisSpec[];

    /** Series, in draw and legend order. */
    series: TimeSeriesSpec[];

    /** Defaults applied under every series spec, as `GridModel` applies `colDefaults`. */
    seriesDefaults?: Partial<TimeSeriesSpec>;

    /**
     * Rebase every series that allows it. 'percent' shows the change from the base in percent.
     * 'index100' shows each value as an index where the base is 100. Default null, raw values.
     */
    rebase?: TimeSeriesRebase;

    /**
     * The base of a rebase. 'visibleStart' (default) rebases on the first visible point, so the
     * base moves with every zoom and range change. A date (`YYYY-MM-DD`) fixes the base at the
     * first point on or after that date.
     */
    rebaseFrom?: 'visibleStart' | (string & {});

    /** The visible window. Default all data. See {@link TimeSeriesRange}. */
    range?: TimeSeriesRange;

    /**
     * Range buttons, as preset tokens or selections, e.g.
     * `['mtd', 'ytd', {kind: 'relative', count: 3, unit: 'years'}, 'all']`.
     */
    rangePresets?: (string | DateRangeSelection)[];

    /** True to show the navigator below the chart. Default false. */
    showNavigator?: boolean;

    crosshair?: TimeSeriesCrosshairSpec;

    /** Vertical lines at points in time, on the time axis. */
    timeMarkers?: TimeMarkerSpec[];
    /** Shaded time ranges, e.g. recessions or drawdown periods. */
    timeBands?: TimeBandSpec[];
    /** Horizontal reference lines, e.g. a limit or a target. */
    valueLines?: ValueLineSpec[];

    /** Highcharts options, deep-merged last over the options the model builds. */
    highchartsConfig?: PlainObject;

    /** Options to persist the user's state: series visibility, range and rebase. */
    persistWith?: TimeSeriesChartPersistOptions;

    /**
     * Desktop context menu. True (default) for the defaults, false for none, or a list of items
     * or tokens, or a function. Functions and items receive this model, not the internal
     * `ChartModel`. Supports the tokens of `ChartModel`, plus 'resetZoom' and 'restoreDefaults'.
     */
    contextMenu?: TimeSeriesChartContextMenuSpec;

    /** Called when a user clicks a point. */
    onPointClick?: (e: ChartPointEvent) => void;

    /**
     * Text/element to display over the chart while none of its series has a point. Defaults to
     * null, in which case no empty text will be shown.
     */
    emptyText?: ReactNode;

    /** True (default) to hide empty text until after the Store has been loaded at least once. */
    hideEmptyTextBeforeLoad?: boolean;

    /** App-specific data, for use by the app. */
    appData?: PlainObject;

    /** See {@link HoistBase.xhName}. */
    xhName?: string;
}

/**
 * Tokens for the context menu of a {@link TimeSeriesChartModel}: the `ChartMenuToken` tokens, plus
 * 'resetZoom' and 'restoreDefaults'.
 */
export type TimeSeriesChartMenuToken = ChartMenuOwnerToken;

/**
 * Context passed to the context menu function of a {@link TimeSeriesChartModel}, and to each of its
 * custom items.
 */
export interface TimeSeriesChartMenuContext extends ChartMenuOwnerContext<TimeSeriesChartModel> {}

/**
 * Context menu of a {@link TimeSeriesChartModel}: see {@link TimeSeriesChartConfig.contextMenu}.
 */
export type TimeSeriesChartContextMenuSpec = ContextMenuSpec<
    TimeSeriesChartMenuToken,
    TimeSeriesChartMenuContext
>;

export interface TimeSeriesChartPersistOptions extends PersistOptions {
    /** Default 'chart'. */
    path?: string;
    /** True (default) to persist series visibility, or PersistOptions for it. */
    persistSeries?: boolean | PersistOptions;
    /** True (default) to persist the visible range, or PersistOptions for it. */
    persistRange?: boolean | PersistOptions;
    /** True (default) to persist the rebase mode, or PersistOptions for it. */
    persistRebase?: boolean | PersistOptions;
}

export interface TimeSeriesChartModelDefaults {
    /** Context menu for every chart that does not set its own. */
    contextMenu?: TimeSeriesChartMenuToken[];
    /** Series defaults for every chart that does not set its own. */
    seriesDefaults?: Partial<TimeSeriesSpec>;
}

/**
 * Model for a declarative time series chart, drawn with Highcharts Stock by
 * {@link TimeSeriesChart}.
 *
 * Build it from one flat config, as for a `GridModel`. Change its series with `addSeries()`,
 * `updateSeries()`, `removeSeries()` and `setSeries()`. Other config keys are fixed after
 * construction.
 *
 * The user's state lives in `seriesState`, `range`, `rebase` and `showNavigator`. On-chart
 * controls and the state methods write it, `persistWith` saves it, and `restoreDefaults()`
 * returns it to the config.
 *
 * State changes apply in place on the live chart. Series changes may rebuild it.
 *
 * Requires Highcharts Stock. See `cmp/chart/README.md`.
 */
export class TimeSeriesChartModel extends BaseStoreChartModel<
    TimeSeriesSpec,
    ResolvedTimeSeries,
    TimeSeriesChartSpec,
    TimeSeriesData
> {
    /** App-level defaults. Instance config takes precedence. */
    static defaults: TimeSeriesChartModelDefaults = {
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
            'resetZoom',
            'restoreDefaults'
        ],
        seriesDefaults: null
    };

    declare config: TimeSeriesChartConfig;

    //------------------------------------------------------------------------
    // Config - read-only. Shared keys, such as `title` and `series`, are
    // declared by BaseStoreChartModel.
    //------------------------------------------------------------------------
    @observableRef accessor timeField: string = null;
    @observableRef accessor timeFormat: FormatRef | ChartFormatFn = null;
    @observableRef accessor timeAxisFormat: FormatRef | ChartFormatFn = null;
    @observableRef accessor collapseGaps: boolean = null;
    @observableRef accessor panes: TimeSeriesPaneSpec[] = null;
    @observableRef accessor axes: TimeSeriesAxisSpec[] = null;
    @observableRef accessor rebaseFrom: string = null;
    @observableRef accessor rangePresets: (string | DateRangeSelection)[] = null;
    @observableRef accessor crosshair: TimeSeriesCrosshairSpec = null;
    @observableRef accessor timeMarkers: TimeMarkerSpec[] = null;
    @observableRef accessor timeBands: TimeBandSpec[] = null;

    //---------------------------------
    // State - the user's adjustments
    //---------------------------------
    /** Active rebase mode, or null for raw values. Set with `setRebase()`. */
    @observableRef accessor rebase: TimeSeriesRebase = null;

    /** The visible window, or null for all data. Set with `setRange()`. */
    @observableRef accessor range: TimeSeriesRange = null;

    /** True to show the navigator. Set with `setShowNavigator()`. */
    @observableRef accessor showNavigator: boolean = false;

    /** The range to persist: the current range, or else the last relative one. */
    @observableRef private accessor persistableRange: TimeSeriesRange = null;

    /** Config values of the keys that also hold state, as given. */
    @observableRef private accessor stateDefaults: StateDefaults = {
        rebase: null,
        range: null,
        showNavigator: null
    };

    //-----------------
    // Derived state
    //-----------------
    /** The window on screen, as epoch ms, or null if there is no data. */
    @computed
    get visibleRange(): {min: number; max: number} {
        const {extent} = this.data;
        return resolveTimeSeriesRange(this.range, extent) ?? extent;
    }

    /**
     * The range presets as buttons: a label, the preset, and whether it matches the current
     * range. Drawn by {@link TimeSeriesChart}. @internal
     */
    @computed
    get rangePresetButtons(): RangePresetButton[] {
        const presets = this.rangePresets ?? [],
            selected = findRangePresetIndex(presets, this.range),
            ctx = buildRangeContext(this.data.extent);
        return presets.map((preset, idx) => ({
            label: rangePresetLabel(preset, ctx),
            preset,
            selected: idx === selected
        }));
    }

    constructor(config: TimeSeriesChartConfig) {
        super(config, {
            name: 'TimeSeriesChartModel',
            specKeys: TIME_SERIES_CHART_SPEC_KEYS,
            defaults: TimeSeriesChartModel.defaults,
            highchartsConstructor: 'stockChart'
        });
        this.initChart(config);
    }

    /**
     * Replace the whole definition in place: every config key but the store, callbacks and other
     * keys that stay in code. For framework code. State is kept, except where the value it
     * overlays changed: a series whose `hidden` changed, or a new `rebase`, `range` or
     * `showNavigator`.
     * @internal
     */
    @action
    override setSpec(spec: TimeSeriesChartSpec) {
        super.setSpec(spec);
    }

    /**
     * The whole definition: every config key but the store, callbacks and other keys that stay
     * in code, as configured, without defaults filled in. For framework code. The mirror of
     * `setSpec()`. Holds the configured `rebase`, `range` and `showNavigator`, not the user's
     * state.
     * @internal
     */
    override getSpec(): TimeSeriesChartSpec {
        return super.getSpec();
    }

    //-------------------
    // State
    //-------------------
    /** Set the visible window. Null for all data. An invalid range is logged and ignored. */
    @action
    setRange(range: TimeSeriesRange) {
        if (!isNil(range) && !isValidTimeSeriesRange(range)) {
            this.logWarn('Ignoring invalid range', range);
            return;
        }
        this.range = range ?? null;
    }

    /** Set the rebase mode. Null for raw values. An invalid mode is logged and ignored. */
    @action
    setRebase(rebase: TimeSeriesRebase) {
        if (!isNil(rebase) && !REBASE_MODES.includes(rebase)) {
            this.logWarn('Ignoring invalid rebase', rebase);
            return;
        }
        this.rebase = rebase ?? null;
    }

    /** Show or hide the navigator. A value other than a boolean is logged and ignored. */
    @action
    setShowNavigator(showNavigator: boolean) {
        if (!isBoolean(showNavigator)) {
            this.logWarn('Ignoring invalid showNavigator', showNavigator);
            return;
        }
        this.showNavigator = showNavigator;
    }

    /** Return the visible window to the configured `range`. */
    @action
    resetZoom() {
        this.range = this.stateDefaults.range;
    }

    /** Clear the user's state, returning the chart to its config. */
    @action
    override restoreDefaults() {
        super.restoreDefaults();
        const {rebase, range, showNavigator} = this.stateDefaults;
        this.rebase = rebase;
        this.range = range;
        this.showNavigator = !!showNavigator;
    }

    //-------------------
    // Implementation
    //-------------------
    private syncedChart: any = null;
    private chartRange: {value: TimeSeriesRange} = null;

    private readonly handlers: TimeSeriesChartHandlers = {
        onLegendItemClick: id => this.toggleSeries(id),
        onPointClick: (seriesId, index, time, value) => {
            const series = this.resolvedSeries.find(it => it.id === seriesId);
            if (!series || !this.onPointClick) return;
            const record = this.getRecord(seriesId, index);
            this.onPointClick({
                seriesId,
                splitValue: series.splitValue,
                record,
                // The chart's value may be rebased - the record holds the raw one.
                value: record ? record.data[series.spec.field] : value,
                time
            });
        },
        onAfterSetExtremes: ({min, max, trigger}) => {
            // Highcharts also reports extremes it changes itself - at build, on new data - with no
            // trigger. Only a user's gesture sets the range.
            if (!USER_TRIGGERS.includes(trigger)) return;
            const {extent, intraday} = this.data,
                range = rangeFromExtremes(min, max, extent, intraday);
            this.chartRange = {value: range};
            this.setRange(range);
        },
        getRecord: (seriesId, index) => this.getRecord(seriesId, index)
    };

    protected override get stateKeys() {
        return STATE_KEYS;
    }

    protected override get syncKey() {
        return [this.rebase, this.showNavigator, this.range, this.visibleRange];
    }

    protected override specValue(key: string) {
        return key in this.stateDefaults ? this.stateDefaults[key] : super.specValue(key);
    }

    protected override seriesLayoutResolver() {
        const layout = resolveTimeSeriesLayout(this.getSpec());
        return (s: TimeSeriesSpec) => resolveSeriesAxis(s, layout);
    }

    protected override validateSpec(spec: TimeSeriesChartSpec): string[] {
        return validateTimeSeriesChartSpec(spec, {fields: this.specFields});
    }

    protected override recordIdAt(seriesId: string, index: number) {
        return this.data.recordIds[seriesId]?.[index];
    }

    /**
     * Store rows, partitioned into series and read as points. On a log axis, a series skips values
     * at or below zero, and the model logs a warning.
     */
    @computed
    protected override get data(): TimeSeriesData {
        const {timeField, templates} = this,
            records = this.store.records,
            layout = resolveTimeSeriesLayout(this.getSpec()),
            logAxes = new Set(layout.axes.filter(it => it.type === 'logarithmic').map(it => it.id)),
            {series, splitCounts} = splitRows(records, templates),
            templatesById = keyBy(templates, 'id'),
            points: Record<string, TimePoint[]> = {},
            recordIds: Record<string, StoreRecordId[]> = {},
            skipped: Record<string, number> = {};

        series.forEach(s => {
            const seriesSpec = templatesById[s.templateId],
                isLog = logAxes.has(resolveSeriesAxis(seriesSpec, layout).axis),
                rows: [number, number, StoreRecordId][] = [];
            s.rows.forEach(rec => {
                const x = toEpochMs(rec.data[timeField]),
                    y = rec.data[seriesSpec.field];
                if (x == null) return;
                if (isLog && isFinite(y) && y <= 0) {
                    skipped[s.id] = (skipped[s.id] ?? 0) + 1;
                    return;
                }
                rows.push([x, isFinite(y) ? y : null, rec.id]);
            });
            const sorted = sortBy(rows, it => it[0]);
            if (sorted.some((it, idx) => idx > 0 && it[0] === sorted[idx - 1][0])) {
                this.logDuplicateTimes(s.id);
            }
            points[s.id] = sorted.map(([x, y]) => [x, y]);
            recordIds[s.id] = sorted.map(it => it[2]);
        });

        let min = Infinity,
            max = -Infinity,
            intraday = false;
        records.forEach(rec => {
            const x = toEpochMs(rec.data[timeField]);
            if (x == null) return;
            if (x < min) min = x;
            if (x > max) max = x;
            if (!intraday) {
                const d = new Date(x);
                intraday = d.getHours() + d.getMinutes() + d.getSeconds() + d.getMilliseconds() > 0;
            }
        });

        this.logSplitLimits(splitCounts);
        this.logSkippedOnLogAxis(skipped);
        return {
            series,
            splitCounts,
            points,
            recordIds,
            extent: min <= max ? {min, max} : null,
            intraday
        };
    }

    /** What the chart's options depend on, apart from state. Compared structurally. */
    protected override get structureKey() {
        const spec = omit(this.getSpec(), 'rebase', 'range', 'showNavigator');
        return {spec, series: this.seriesKey, intraday: this.data.intraday};
    }

    private buildInput(): TimeSeriesBuildInput {
        const {data} = this;
        return {
            spec: this.getSpec(),
            series: this.resolvedSeries,
            points: data.points,
            extent: data.extent,
            range: isNil(this.range) ? null : this.visibleRange,
            intraday: data.intraday,
            rebase: this.rebase,
            showNavigator: this.showNavigator,
            handlers: {
                ...this.handlers,
                onPointClick: this.onPointClick ? this.handlers.onPointClick : null
            }
        };
    }

    protected override buildOptions() {
        return buildTimeSeriesOptions(this.buildInput());
    }

    protected override buildSeries() {
        return buildTimeSeriesSeries(this.buildInput());
    }

    @action
    protected override applySpec(spec: TimeSeriesChartSpec, initial = false) {
        spec = spec ?? ({} as TimeSeriesChartSpec);
        super.applySpec(spec, initial);

        const prevDefaults = this.stateDefaults,
            stateDefaults = {
                rebase: spec.rebase ?? null,
                range: spec.range ?? null,
                showNavigator: spec.showNavigator ?? null
            };
        if (initial || !isEqual(prevDefaults.rebase, stateDefaults.rebase)) {
            this.setRebase(stateDefaults.rebase);
        }
        if (initial || !isEqual(prevDefaults.range, stateDefaults.range)) {
            this.setRange(stateDefaults.range);
        }
        if (initial || !isEqual(prevDefaults.showNavigator, stateDefaults.showNavigator)) {
            this.showNavigator = !!stateDefaults.showNavigator;
        }
        this.stateDefaults = stateDefaults;
    }

    protected override initPersist({
        path = 'chart',
        persistSeries = true,
        persistRange = true,
        persistRebase = true,
        ...rootPersistWith
    }: TimeSeriesChartPersistOptions) {
        // An absolute window, such as one from a zoom or a pan, holds for the session only. The
        // saved range stays the last relative one, so a returning user sees recent data.
        this.addReaction({
            track: () => this.range,
            run: range => {
                if (isRelativeRange(range) || isEqual(range, this.stateDefaults.range)) {
                    this.persistableRange = range;
                }
            },
            fireImmediately: true
        });
        initChartPersist(this, rootPersistWith, [
            {
                enabled: persistSeries,
                path: `${path}.series`,
                get: () => this.seriesState,
                set: v => this.setSeriesState(v)
            },
            {
                enabled: persistRange,
                path: `${path}.range`,
                get: () => this.persistableRange,
                set: v => {
                    if (isRelativeRange(v)) this.setRange(v);
                }
            },
            {
                enabled: persistRebase,
                path: `${path}.rebase`,
                get: () => this.rebase,
                set: v => this.setRebase(REBASE_MODES.includes(v) ? v : null)
            }
        ]);
    }

    private logDuplicateTimes(seriesId: string) {
        this.logWarnOnce(
            `duplicate:${seriesId}`,
            `Series '${seriesId}' has more than one row at the same time. Split it with 'splitBy', or aggregate the rows first.`
        );
    }

    //------------------------------------
    // Apply state to the live chart
    //------------------------------------
    protected override syncChart() {
        const chart = this.highchart;
        if (!chart || chart.destroyed) return;
        const isNewChart = chart !== this.syncedChart;
        this.syncedChart = chart;

        const {points} = this.data;
        let redraw = this.syncSeriesVisibility(chart);
        this.resolvedSeries.forEach(rs => {
            const s = chart.series?.find(it => it.options?.id === rs.id);
            if (!s) return;
            const raw = points[rs.id] ?? [],
                want = rebaseSeriesOptions(rs, this.rebase, this.rebaseFrom, raw),
                have = s.options.custom ?? {};
            if (
                (have.xhRebase ?? null) !== want.custom.xhRebase ||
                (have.xhRebaseFrom ?? null) !== want.custom.xhRebaseFrom
            ) {
                // Leaving a rebase done here restores the raw values.
                s.update(have.xhRebaseFrom && !want.data ? {...want, data: raw} : want, false);
                redraw = true;
            }
        });

        if (this.syncAxisTypes(chart)) redraw = true;
        if (!!chart.options.navigator?.enabled !== this.showNavigator) {
            chart.update({navigator: {enabled: this.showNavigator}}, false);
            redraw = true;
        }
        if (this.syncRange(chart, isNewChart)) redraw = true;
        if (redraw) chart.redraw();
    }

    /**
     * Set each log axis to the type the rebase calls for, without a redraw. True if any changed.
     * See `resolveValueAxisType()`.
     */
    private syncAxisTypes(chart: any): boolean {
        const {axes} = resolveTimeSeriesLayout(this.getSpec());
        let ret = false;
        axes.forEach(axis => {
            if (axis.type !== 'logarithmic') return;
            const live = chart.yAxis?.find(it => it.options?.id === axis.id),
                type = resolveValueAxisType(axis, this.resolvedSeries, this.rebase);
            if (!live || (live.options.type ?? 'linear') === type) return;
            live.update({type, ...axisBounds(axis, type === 'logarithmic')}, false);
            ret = true;
        });
        return ret;
    }

    /** Set the chart's extremes to the range, without a redraw. True if they changed. */
    private syncRange(chart: any, force: boolean): boolean {
        const {chartRange} = this;
        this.chartRange = null;
        // A range the chart itself just reported is already on screen.
        if (!force && chartRange && isEqual(chartRange.value, this.range)) return false;

        const axis = chart.xAxis?.[0];
        if (!axis) return false;
        if (force) adoptBuiltRange(axis);
        const target = resolveTimeSeriesRange(this.range, this.data.extent),
            {min, max, dataMin, dataMax} = axis.getExtremes(),
            wantMin = target?.min ?? dataMin,
            wantMax = target?.max ?? dataMax;
        if (Math.abs(min - wantMin) < 1 && Math.abs(max - wantMax) < 1) return false;
        axis.setExtremes(target?.min, target?.max, false, false, {trigger: MODEL_TRIGGER});
        return true;
    }
}

//------------------
// Implementation
//------------------
/**
 * A new chart draws the range from its time axis' `min` and `max` options. Hold that window as the
 * axis' extremes instead, and clear the options with `Axis.update()`, so a reset zoom or a range
 * of all data falls back to the data and not to the window the chart was built with.
 */
function adoptBuiltRange(axis: any) {
    const {userOptions} = axis;
    if (userOptions?.min == null && userOptions?.max == null) return;
    const {min, max} = axis.getExtremes();
    axis.update({min: null, max: null}, false);
    axis.setExtremes(min, max, false, false, {trigger: MODEL_TRIGGER});
}

interface StateDefaults {
    rebase: TimeSeriesRebase;
    range: TimeSeriesRange;
    showNavigator: boolean;
}

interface TimeSeriesData {
    series: SplitSeries<StoreRecord>[];
    splitCounts: Record<string, ChartSplitCounts>;
    points: Record<string, TimePoint[]>;
    recordIds: Record<string, StoreRecordId[]>;
    extent: TimeExtent;
    intraday: boolean;
}

const STATE_KEYS = ['rebase', 'range', 'showNavigator'],
    REBASE_MODES: TimeSeriesRebase[] = ['percent', 'index100'],
    // Extremes changes that are a user's choice of window. Range buttons are handled apart, by
    // the model. 'zoom' also covers the zoom-out gesture and the reset zoom button.
    USER_TRIGGERS = ['zoom', 'pan', 'navigator', 'scrollbar', 'mousewheel'];
