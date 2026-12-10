/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {ReactNode} from 'react';
import {isFinite, isNil, keyBy, sortBy} from 'lodash';
import type {ContextMenuSpec, PersistOptions, PlainObject} from '@xh/hoist/core';
import type {Store, StoreConfig, StoreRecord} from '@xh/hoist/data';
import {computed, observableRef} from '@xh/hoist/mobx';
import {BaseStoreChartModel} from './BaseStoreChartModel';
import {
    type ChartMenuOwnerContext,
    type ChartMenuOwnerToken,
    initChartPersist
} from './impl/ChartModelSupport';
import {type SplitSeries, splitRows} from './impl/ChartSeriesSupport';
import {toEpochMs} from './impl/ChartSpecSupport';
import {
    resolveXAxisType,
    validateXYChartSpec,
    XY_CHART_SPEC_KEYS,
    type XYChartSpec
} from './impl/XYChartSpec';
import {
    buildXYOptions,
    buildXYSeries,
    isLineType,
    resolveXYAxes,
    resolveXYSeriesLayout,
    type XYBuildInput,
    type XYChartHandlers,
    type XYPoint
} from './impl/XYOptions';
import type {
    ChartLegendSpec,
    ChartPointEvent,
    ChartSplitCounts,
    ChartTooltipSpec,
    ValueAxisSpec,
    ValueLineSpec
} from './Types';
import type {ResolvedXYSeries, XAxisSpec, XLineSpec, XYSeriesSpec} from './XYChartTypes';

/** Config for an {@link XYChartModel}. */
export interface XYChartConfig {
    /**
     * Data, one record per point. A `StoreConfig` with no `idSpec` gets a generated id for each
     * row, since chart rows often have no id field.
     */
    store: Store | StoreConfig;

    title?: string;
    subtitle?: string;
    legend?: ChartLegendSpec;
    /** `mode` must be 'single', the default: a tooltip shows one point. */
    tooltip?: ChartTooltipSpec;

    /** Field holding each point's x: a number, a `Date`, a `LocalDate` or epoch ms. */
    xField: string;

    /**
     * The x axis: its `type`, `title`, `format`, `min` and `max`. Default a 'datetime' axis for
     * an `xField` of type 'date' or 'localDate', else a 'linear' axis, titled with the field's
     * `displayName`.
     */
    xAxis?: XAxisSpec;

    /**
     * Field that names each point. The name heads the point's tooltip, and series with
     * `showLabels` draw it beside the point.
     */
    labelField?: string;

    /** Value (y) axes. Default one, on the left, with the id 'main'. */
    axes?: ValueAxisSpec[];

    /** Series, in draw and legend order. */
    series: XYSeriesSpec[];

    /** Defaults applied under every series spec, as `GridModel` applies `colDefaults`. */
    seriesDefaults?: Partial<XYSeriesSpec>;

    /** Horizontal reference lines, e.g. a limit or a target. */
    valueLines?: ValueLineSpec[];

    /** Vertical reference lines, at an x value or a date. */
    xLines?: XLineSpec[];

    /** Highcharts options, deep-merged last over the options the model builds. */
    highchartsConfig?: PlainObject;

    /** Options to persist the user's state: series visibility. */
    persistWith?: XYChartPersistOptions;

    /**
     * Desktop context menu. True (default) for the defaults, false for none, or a list of items
     * or tokens, or a function. Functions and items receive this model, not the internal
     * `ChartModel`. Supports the tokens of `ChartModel`, plus 'resetZoom' and 'restoreDefaults'.
     */
    contextMenu?: XYChartContextMenuSpec;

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
 * Tokens for the context menu of an {@link XYChartModel}: the `ChartMenuToken` tokens, plus
 * 'resetZoom' and 'restoreDefaults'.
 */
export type XYChartMenuToken = ChartMenuOwnerToken;

/**
 * Context passed to the context menu function of an {@link XYChartModel}, and to each of its
 * custom items.
 */
export interface XYChartMenuContext extends ChartMenuOwnerContext<XYChartModel> {}

/** Context menu of an {@link XYChartModel}: see {@link XYChartConfig.contextMenu}. */
export type XYChartContextMenuSpec = ContextMenuSpec<XYChartMenuToken, XYChartMenuContext>;

export interface XYChartPersistOptions extends PersistOptions {
    /** Default 'chart'. */
    path?: string;
    /** True (default) to persist series visibility, or PersistOptions for it. */
    persistSeries?: boolean | PersistOptions;
}

export interface XYChartModelDefaults {
    /** Context menu for every chart that does not set its own. */
    contextMenu?: XYChartMenuToken[];
    /** Series defaults for every chart that does not set its own. */
    seriesDefaults?: Partial<XYSeriesSpec>;
}

/**
 * Model for a declarative XY chart - scatter, bubble and line charts of one value against another
 * - drawn by {@link XYChart}. The x axis holds numbers or dates. Each store row is one point, and
 * rows are never merged, so a chart can hold any number of points at any x.
 *
 * Build it from one flat config, as for a `GridModel`. Change its series with `addSeries()`,
 * `updateSeries()`, `removeSeries()` and `setSeries()`. Other config keys are fixed after
 * construction.
 *
 * The user's state lives in `seriesState`. Legend clicks and the state methods write it,
 * `persistWith` saves it, and `restoreDefaults()` clears it. A zoom is not state: it lasts until
 * the chart is rebuilt or the user resets it.
 *
 * A bubble series needs the Highcharts `highcharts-more` module. See `cmp/chart/README.md`.
 */
export class XYChartModel extends BaseStoreChartModel<
    XYSeriesSpec,
    ResolvedXYSeries,
    XYChartSpec,
    XYData
> {
    /** App-level defaults. Instance config takes precedence. */
    static defaults: XYChartModelDefaults = {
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

    declare config: XYChartConfig;

    //------------------------------------------------------------------------
    // Config - read-only. Shared keys, such as `title` and `series`, are
    // declared by BaseStoreChartModel.
    //------------------------------------------------------------------------
    @observableRef accessor xField: string = null;
    @observableRef accessor xAxis: XAxisSpec = null;
    @observableRef accessor labelField: string = null;
    @observableRef accessor axes: ValueAxisSpec[] = null;
    @observableRef accessor xLines: XLineSpec[] = null;

    /** The type of the x axis: its configured `type`, or else the default for `xField`. */
    get xType(): XAxisSpec['type'] {
        return resolveXAxisType(this.xAxis, this.store.getField(this.xField)?.type);
    }

    constructor(config: XYChartConfig) {
        super(config, {
            name: 'XYChartModel',
            specKeys: XY_CHART_SPEC_KEYS,
            defaults: XYChartModel.defaults,
            // Points keep store order, and the model finds each point's record by its index.
            // Highcharts keeps a point it matches by x at its old index, so a load that reorders
            // rows would show the wrong record. New data replaces the points instead.
            matchPointsOnUpdate: false
        });
        this.initChart(config);
    }

    /** Zoom the chart out to all its data, on both axes. */
    resetZoom() {
        const chart = this.highchart;
        // Highcharts resets both axes, and removes its own reset zoom button.
        if (chart && !chart.destroyed) chart.zoomOut();
    }

    //-------------------
    // Implementation
    //-------------------
    private readonly handlers: XYChartHandlers = {
        onLegendItemClick: id => this.toggleSeries(id),
        onPointClick: (seriesId, index) => {
            const series = this.resolvedSeries.find(it => it.id === seriesId);
            if (!series || !this.onPointClick) return;
            const point = this.data.points[seriesId]?.[index];
            this.onPointClick({
                seriesId,
                splitValue: series.splitValue,
                record: this.getRecord(seriesId, index),
                value: point?.y ?? null,
                x: point?.x ?? null,
                ...(series.type === 'bubble' ? {size: point?.size ?? null} : {})
            });
        },
        getRecord: (seriesId, index) => this.getRecord(seriesId, index)
    };

    protected override get requiredSeriesTypes(): string[] {
        return this.resolvedSeries.some(it => it.type === 'bubble') ? ['bubble'] : [];
    }

    protected override seriesLayoutResolver() {
        const axes = resolveXYAxes(this.getSpec());
        return (s: XYSeriesSpec) => resolveXYSeriesLayout(s, axes);
    }

    protected override validateSpec(spec: XYChartSpec): string[] {
        return validateXYChartSpec(spec, {fields: this.specFields});
    }

    protected override recordIdAt(seriesId: string, index: number) {
        return this.data.points[seriesId]?.[index]?.recordId;
    }

    /**
     * Store rows, partitioned into series and read as one point per row. A series skips rows
     * with no number for x or y, or for the size of a bubble, and values a log axis cannot show.
     * Line and spline series hold their points in order of x. Other series keep store order.
     */
    @computed
    protected override get data(): XYData {
        const {xField, templates, xType} = this,
            spec = this.getSpec(),
            axes = resolveXYAxes(spec),
            axesById = keyBy(axes, 'id'),
            xLog = xType === 'logarithmic',
            {series, splitCounts} = splitRows(this.store.records, templates),
            templatesById = keyBy(templates, 'id'),
            points: Record<string, XYPoint[]> = {},
            skipped: Record<string, number> = {};

        let intraday = false;
        series.forEach(s => {
            const seriesSpec = templatesById[s.templateId],
                {type, axis} = resolveXYSeriesLayout(seriesSpec, axes),
                yLog = axesById[axis]?.type === 'logarithmic',
                isBubble = type === 'bubble',
                pts: XYPoint[] = [];
            s.rows.forEach(rec => {
                const raw = rec.data[xField],
                    x = xType === 'datetime' ? toEpochMs(raw) : isFinite(raw) ? raw : null,
                    y = rec.data[seriesSpec.field],
                    size = isBubble ? rec.data[seriesSpec.sizeField] : null;
                if (x == null || !isFinite(y) || (isBubble && !isFinite(size))) return;
                if ((xLog && x <= 0) || (yLog && y <= 0)) {
                    skipped[s.id] = (skipped[s.id] ?? 0) + 1;
                    return;
                }
                if (xType === 'datetime' && !intraday) intraday = hasTimeOfDay(x);
                pts.push(isBubble ? {x, y, size, recordId: rec.id} : {x, y, recordId: rec.id});
            });
            points[s.id] = isLineType(type) ? sortBy(pts, 'x') : pts;
        });

        this.logSplitLimits(splitCounts);
        this.logSkipped(skipped);
        return {series, splitCounts, points, intraday};
    }

    /** What the chart's options depend on, apart from data. Compared structurally. */
    protected override get structureKey() {
        return {
            spec: this.getSpec(),
            series: this.seriesKey,
            xType: this.xType,
            intraday: this.data.intraday
        };
    }

    private buildInput(): XYBuildInput {
        const {data, store} = this;
        return {
            spec: this.getSpec(),
            series: this.resolvedSeries,
            points: data.points,
            xType: this.xType,
            intraday: data.intraday,
            fieldName: f => (isNil(f) ? null : (store.getField(f)?.displayName ?? f)),
            handlers: {
                ...this.handlers,
                onPointClick: this.onPointClick ? this.handlers.onPointClick : null
            }
        };
    }

    protected override buildOptions() {
        return buildXYOptions(this.buildInput());
    }

    protected override buildSeries() {
        return buildXYSeries(this.buildInput());
    }

    protected override initPersist({
        path = 'chart',
        persistSeries = true,
        ...rootPersistWith
    }: XYChartPersistOptions) {
        initChartPersist(this, rootPersistWith, [
            {
                enabled: persistSeries,
                path: `${path}.series`,
                get: () => this.seriesState,
                set: v => this.setSeriesState(v)
            }
        ]);
    }

    private logSkipped(skipped: Record<string, number>) {
        Object.entries(skipped).forEach(([id, count]) =>
            this.logWarnOnce(
                `log:${id}:${count}`,
                `Series '${id}' has ${count} point(s) at or below zero on a logarithmic axis. They are not shown.`
            )
        );
    }

    //------------------------------------
    // Apply state to the live chart
    //------------------------------------
    protected override syncChart() {
        const chart = this.highchart;
        if (!chart || chart.destroyed) return;
        if (this.syncSeriesVisibility(chart)) chart.redraw();
    }
}

//------------------
// Implementation
//------------------
interface XYData {
    series: SplitSeries<StoreRecord>[];
    splitCounts: Record<string, ChartSplitCounts>;
    points: Record<string, XYPoint[]>;
    intraday: boolean;
}

function hasTimeOfDay(ms: number): boolean {
    const d = new Date(ms);
    return d.getHours() + d.getMinutes() + d.getSeconds() + d.getMilliseconds() > 0;
}
