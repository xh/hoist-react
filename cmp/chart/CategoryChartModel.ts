/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {ReactNode} from 'react';
import {isEmpty, isEqual, isFinite, isNil, keyBy, uniq, uniqBy} from 'lodash';
import type {ContextMenuSpec, PersistOptions, PlainObject} from '@xh/hoist/core';
import type {Store, StoreConfig, StoreRecord} from '@xh/hoist/data';
import type {FormatRef} from '@xh/hoist/format';
import {computed, observableRef} from '@xh/hoist/mobx';
import {getOwn} from '@xh/hoist/utils/js';
import {BaseStoreChartModel} from './BaseStoreChartModel';
import type {
    CategoryChartType,
    CategorySeriesSpec,
    ResolvedCategorySeries
} from './CategoryChartTypes';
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
    categoryColorsTarget,
    categoryLabeler,
    type CategoryPoint,
    resolveCategoryAxes,
    resolveCategoryLogAxes,
    resolveCategorySeriesLayout
} from './impl/CategoryOptions';
import {
    type ChartMenuOwnerContext,
    type ChartMenuOwnerToken,
    initChartPersist
} from './impl/ChartModelSupport';
import {hasFieldValue, type SplitSeries, splitRows} from './impl/ChartSeriesSupport';
import {isValidChartColor, resolveChartColor} from './impl/ChartSpecSupport';
import type {
    ChartColor,
    ChartLegendSpec,
    ChartPointEvent,
    ChartSplitCounts,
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
     * Colors of some categories, by category label, such as
     * `{Equities: 'series2', Cash: 'neutral'}`. The key is the label as shown, so with a
     * `categoryFormat` of `{name: 'date', fmt: 'MMM YYYY'}` key a month as `'Jan 2026'`. It
     * colors:
     *  - The slices of a pie. A category not listed takes a palette color, which it keeps as data
     *    reloads.
     *  - The columns of a column or bar chart with one series, no `splitBy` and no `colorBy`. A
     *    category not listed takes the series' color, so one entry highlights one column.
     *
     * It does not apply to other charts, where color tells the series apart.
     */
    categoryColors?: Record<string, ChartColor>;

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
export class CategoryChartModel extends BaseStoreChartModel<
    CategorySeriesSpec,
    ResolvedCategorySeries,
    CategoryChartSpec,
    CategoryData
> {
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

    //------------------------------------------------------------------------
    // Config - read-only. Shared keys, such as `title` and `series`, are
    // declared by BaseStoreChartModel.
    //------------------------------------------------------------------------
    @observableRef accessor categoryField: string = null;
    @observableRef accessor categoryTitle: string = null;
    @observableRef accessor categoryFormat: FormatRef = null;
    @observableRef accessor categoryColors: Record<string, ChartColor> = null;
    @observableRef accessor type: CategoryChartType = null;
    @observableRef accessor axes: ValueAxisSpec[] = null;
    @observableRef accessor stacking: 'normal' | 'percent' = null;

    constructor(config: CategoryChartConfig) {
        super(config, {
            name: 'CategoryChartModel',
            specKeys: CATEGORY_CHART_SPEC_KEYS,
            defaults: CategoryChartModel.defaults
        });
        this.initChart(config);
    }

    //-------------------
    // Implementation
    //-------------------
    private readonly handlers: CategoryChartHandlers = {
        onLegendItemClick: id => this.toggleSeries(id),
        onPointClick: (seriesId, index) => {
            const series = this.resolvedSeries.find(it => it.id === seriesId);
            if (!series || !this.onPointClick) return;
            const point = this.data.points[seriesId]?.[index];
            this.onPointClick({
                seriesId,
                splitValue: series.splitValue,
                record: this.getRecord(seriesId, index),
                value: point?.value ?? null,
                category: point?.category ?? null
            });
        },
        getRecord: (seriesId, index) => this.getRecord(seriesId, index)
    };

    protected override get requiredSeriesTypes(): string[] {
        return this.resolvedSeries.some(it => it.type === 'waterfall') ? ['waterfall'] : [];
    }

    protected override seriesLayoutResolver() {
        const spec = this.getSpec(),
            axes = resolveCategoryAxes(spec);
        return (s: CategorySeriesSpec) => resolveCategorySeriesLayout(s, spec, axes);
    }

    protected override validateSpec(spec: CategoryChartSpec): string[] {
        return validateCategoryChartSpec(spec, {
            fields: this.specFields,
            seriesDefaults: this.seriesDefaults
        });
    }

    protected override recordIdAt(seriesId: string, index: number) {
        return this.data.points[seriesId]?.[index]?.recordId;
    }

    /**
     * Store rows, partitioned into series and read as one point per category. A series skips
     * rows with no value, so one store can hold rows for several series. Where two rows of one
     * series share a category, the last row wins. The model logs a warning if their values
     * differ. On a log axis, a series skips values at or below zero, and the model logs a
     * warning.
     */
    @computed
    protected override get data(): CategoryData {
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
            {series, splitCounts} = splitRows(
                records,
                templates,
                (rec, t) =>
                    hasFieldValue(rec, t) ||
                    (isWaterfall(t) && sumKind(rec, t) != null && !isSharedSum(rec, t))
            ),
            {logAxes} = this,
            points: Record<string, CategoryPoint[]> = {},
            duplicates: Record<string, number> = {},
            skipped: Record<string, number> = {};

        series.forEach(s => {
            const seriesSpec = templatesById[s.templateId],
                {type, axis} = resolveCategorySeriesLayout(seriesSpec, spec, axes),
                isLog = logAxes.has(axis),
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
                const rec = byCategory.get(categoryLabel(category)),
                    pt = toPoint(category, rec, seriesSpec, type === 'waterfall');
                if (isLog && pt.value <= 0 && pt.value != null) {
                    skipped[s.id] = (skipped[s.id] ?? 0) + 1;
                    pt.value = null;
                }
                return pt;
            });
            // A pie holds only the categories that have a value.
            points[s.id] = type === 'pie' ? pts.filter(it => it.recordId != null) : pts;
        });

        this.logSplitLimits(splitCounts);
        this.logDuplicates(duplicates);
        this.logSkippedOnLogAxis(skipped);
        return {series, splitCounts, categories, points};
    }

    /**
     * What the chart's options depend on, apart from data. Compared structurally. Categories are
     * data: a load that re-sorts, adds or removes them updates the live chart in place.
     */
    protected override get structureKey() {
        return {
            spec: this.getSpec(),
            series: this.seriesKey,
            categoryTitle: this.defaultCategoryTitle
        };
    }

    /**
     * In a pie, the slices take the palette colors in place of the series. Each keeps its color
     * by category label, as a split series keeps its color by split value.
     */
    @computed
    protected override get colorSlotPoints() {
        if (this.categoryColorsTarget !== 'pie') return null;
        const {categoryColors, data} = this,
            label = categoryLabeler(this.categoryFormat),
            labels = uniq(
                Object.values(data.points).flatMap(pts => pts.map(p => label(p.category)))
            );
        return labels.map(it => ({id: it, color: getOwn(categoryColors, it)}));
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
            logAxes: this.logAxes,
            categories: data.categories,
            points: data.points,
            pointColors: this.pointColors,
            defaultCategoryTitle: this.defaultCategoryTitle,
            handlers: {
                ...this.handlers,
                onPointClick: this.onPointClick ? this.handlers.onPointClick : null
            }
        };
    }

    /**
     * Ids of the value axes that draw on a log scale. Read from the templates, not the resolved
     * series, so a split series with no rows yet still counts.
     */
    @computed
    private get logAxes(): Set<string> {
        const spec = this.getSpec(),
            axes = resolveCategoryAxes(spec);
        return resolveCategoryLogAxes(
            spec,
            axes,
            this.templates.map(t => resolveCategorySeriesLayout(t, spec, axes))
        );
    }

    /** What `categoryColors` colors, if anything. */
    private get categoryColorsTarget(): 'pie' | 'column' {
        return categoryColorsTarget(this.type, this.templates);
    }

    /** CSS colors of the points that `categoryColors` colors, by category label. */
    private get pointColors(): Record<string, string> {
        const {categoryColors, categoryColorsTarget} = this;
        if (categoryColorsTarget === 'pie') {
            return Object.fromEntries(this.colorSlotPoints.map(p => [p.id, this.pointColor(p)]));
        }
        if (categoryColorsTarget === 'column' && !isEmpty(categoryColors)) {
            // 'auto', or a color validation reports, leaves a column in the series' color.
            return Object.fromEntries(
                Object.entries(categoryColors)
                    .filter(([, color]) => color !== 'auto' && isValidChartColor(color))
                    .map(([label, color]) => [label, resolveChartColor(color)])
            );
        }
        return null;
    }

    protected override buildOptions() {
        return buildCategoryOptions(this.buildInput());
    }

    protected override buildSeries() {
        return buildCategorySeries(this.buildInput());
    }

    protected override initPersist({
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

    private logDuplicates(duplicates: Record<string, number>) {
        Object.entries(duplicates).forEach(([id, count]) =>
            this.logWarnOnce(
                `duplicate:${id}:${count}`,
                `Series '${id}' has ${count} row(s) whose value differs from an earlier row of the same category. The last row for each category is shown.`
            )
        );
    }

    //------------------------------------
    // Apply state to the live chart
    //------------------------------------
    protected override beforeSetSeries(chart: any, series: PlainObject[]) {
        this.syncCategories(chart);
        this.syncPieSlices(chart, series);
    }

    protected override syncChart() {
        const chart = this.highchart;
        if (!chart || chart.destroyed) return;

        let redraw = this.syncCategories(chart);
        if (this.syncSeriesVisibility(chart)) redraw = true;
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
    splitCounts: Record<string, ChartSplitCounts>;
    categories: any[];
    points: Record<string, CategoryPoint[]>;
}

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
