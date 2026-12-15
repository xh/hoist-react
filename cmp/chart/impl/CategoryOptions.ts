/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {isDate, isEmpty, isNil, isPlainObject} from 'lodash';
import type {PlainObject} from '@xh/hoist/core';
import type {StoreRecord, StoreRecordId} from '@xh/hoist/data';
import {type FormatRef, Formats, fmtDate, fmtPercent} from '@xh/hoist/format';
import {isLocalDate} from '@xh/hoist/utils/datetime';
import {getOwn, mergeDeep} from '@xh/hoist/utils/js';
import type {
    CategoryChartType,
    CategorySeriesSpec,
    CategorySeriesType,
    ResolvedCategorySeries
} from '@xh/hoist/cmp/chart/CategoryChartTypes';
import type {ChartTooltipSpec, ValueAxisSpec} from '@xh/hoist/cmp/chart/Types';
import type {CategoryChartSpec} from './CategoryChartSpec';
import {CATEGORY_SERIES_TYPES, DEFAULT_CATEGORY_AXIS_ID} from './CategorySpecSupport';
import {resolveChartFormat} from './ChartFormats';
import {
    buildChartLegend,
    buildExporting,
    axisBounds,
    buildValueLines,
    legendItemCount,
    seriesFormats,
    tooltipRow
} from './ChartOptionsSupport';
import {
    escapeChartText,
    mergeHighchartsConfig,
    resolveChartColor,
    toHighchartsDashStyle
} from './ChartSpecSupport';

/** One value of a series, at one category. @internal */
export interface CategoryPoint {
    /** The raw category value. */
    category: any;
    /** The row's raw value, or null where the series has no row for the category. */
    value: number;
    /** Id of the row behind the point, or null. */
    recordId: StoreRecordId;
    /** Waterfall sum kind, or null for a plain point. */
    sum: 'total' | 'intermediate';
}

/** Callbacks from the live chart to its model. @internal */
export interface CategoryChartHandlers {
    onLegendItemClick?: (seriesId: string) => void;
    onPointClick?: (seriesId: string, index: number) => void;
    /** The store record behind a point, by series id and point index. */
    getRecord?: (seriesId: string, index: number) => StoreRecord;
}

/** Everything the Highcharts options depend on. @internal */
export interface CategoryBuildInput {
    spec: Partial<CategoryChartSpec>;
    series: ResolvedCategorySeries[];
    /** Ids of the value axes that draw on a log scale. See `resolveCategoryLogAxes()`. */
    logAxes: Set<string>;
    /** Raw category values, in store order. */
    categories: any[];
    /**
     * Points by series id. Aligned with `categories`, except for a pie, which holds only the
     * categories that have a value.
     */
    points: Record<string, CategoryPoint[]>;
    /**
     * CSS colors of the points of some categories, by category label, from `categoryColors`:
     * the slices of a pie, or the columns of a chart with one column series.
     */
    pointColors?: Record<string, string>;
    /** Title of the category axis when the spec sets none, e.g. the field's displayName. */
    defaultCategoryTitle?: string;
    handlers?: CategoryChartHandlers;
}

/**
 * Value axes of a spec, with the default filled in: one axis 'main' if none.
 * @internal
 */
export function resolveCategoryAxes(spec: Partial<CategoryChartSpec>): ValueAxisSpec[] {
    return isEmpty(spec.axes) ? [{id: DEFAULT_CATEGORY_AXIS_ID}] : spec.axes;
}

/**
 * Ids of the value axes that draw on a log scale. An axis set to 'logarithmic' draws as linear
 * if it holds a waterfall or a percent stack, which a log scale cannot show. Validation reports
 * that. A pie has no value axes.
 * @internal
 */
export function resolveCategoryLogAxes(
    spec: Partial<CategoryChartSpec>,
    axes: ValueAxisSpec[],
    layouts: {type: string; axis: string; stacked: boolean}[]
): Set<string> {
    if (spec.type === 'pie') return new Set();
    const noLog = layouts
        .filter(it => it.type === 'waterfall' || (it.stacked && spec.stacking === 'percent'))
        .map(it => it.axis);
    return new Set(
        axes.filter(it => it.type === 'logarithmic' && !noLog.includes(it.id)).map(it => it.id)
    );
}

/**
 * The Highcharts type, axis and stacking of a series. A series type of 'bar' or 'pie', or any
 * type in a pie chart, falls back to the chart's type - validation reports it.
 * @internal
 */
export function resolveCategorySeriesLayout(
    series: Pick<CategorySeriesSpec, 'type' | 'axis'>,
    spec: Partial<CategoryChartSpec>,
    axes: ValueAxisSpec[]
): {type: CategorySeriesType | 'pie'; axis: string; stacked: boolean} {
    const chartType = spec.type ?? 'column',
        defaultType = chartType === 'bar' ? 'column' : chartType,
        type = resolveCategorySeriesType(series, chartType),
        axis = axes.find(it => it.id === series.axis) ?? axes[0],
        stacked =
            !!spec.stacking &&
            type === defaultType &&
            STACKABLE_TYPES.includes(type as CategorySeriesType);
    return {type, axis: axis.id, stacked};
}

/**
 * The Highcharts type of a series: its own `type`, else the chart's, with 'bar' drawn as an
 * inverted 'column'. Every series of a pie is a pie.
 * @internal
 */
export function resolveCategorySeriesType(
    series: Pick<CategorySeriesSpec, 'type'>,
    chartType: CategoryChartType
): CategorySeriesType | 'pie' {
    if (chartType !== 'pie' && CATEGORY_SERIES_TYPES.includes(series.type)) return series.type;
    return chartType === 'bar' ? 'column' : (chartType ?? 'column');
}

/**
 * What `categoryColors` colors: the slices of a pie, the columns of a chart with one column
 * series and no split, or null where it does not apply. With more series or a split, color tells
 * the series apart. A waterfall, a line and a sign-colored series have colors of their own.
 * Pass series with `seriesDefaults` applied. Safe on an unchecked spec.
 * @internal
 */
export function categoryColorsTarget(
    chartType: CategoryChartType,
    series: Pick<CategorySeriesSpec, 'type' | 'splitBy' | 'colorBy'>[]
): 'pie' | 'column' {
    if (chartType === 'pie') return 'pie';
    if (!Array.isArray(series) || series.length !== 1 || !isPlainObject(series[0])) return null;
    const [s] = series;
    return isNil(s.splitBy) &&
        s.colorBy !== 'sign' &&
        resolveCategorySeriesType(s, chartType) === 'column'
        ? 'column'
        : null;
}

/**
 * A function that returns the text label of a category value, as shown on the axis, before
 * escaping. A `format` applies to `Date` and `LocalDate` values. The label also keys a category,
 * so values with the same label are one category.
 * @internal
 */
export function categoryLabeler(format?: FormatRef): (value: any) => string {
    if (!format) return value => (isDate(value) ? String(fmtDate(value)) : String(value));
    const fmt = Formats.getFormatter(format, {output: 'text'});
    return value => (isDate(value) || isLocalDate(value) ? fmt(value) : String(value));
}

/**
 * Categories as drawn on the axis: labels, escaped for Highcharts.
 * @internal
 */
export function categoryAxisLabels(categories: any[], format?: FormatRef): string[] {
    const label = categoryLabeler(format);
    return categories.map(it => escapeChartText(label(it)));
}

/**
 * Highcharts series options for the resolved series, in draw order.
 * @internal
 */
export function buildCategorySeries(input: CategoryBuildInput): PlainObject[] {
    const {series, points, spec, pointColors} = input;
    return series.map(s => {
        const {spec: seriesSpec, type} = s,
            pts = points[s.id] ?? [],
            ret: PlainObject = {
                id: s.id,
                name: escapeChartText(s.name),
                type,
                visible: !s.hidden,
                data: buildData(s, pts, spec.categoryFormat, pointColors)
            };

        if (type === 'pie') {
            ret.colorByPoint = true;
        } else {
            if (s.linkedTo) ret.showInLegend = false;
            ret.yAxis = s.axis;
            ret.color = s.color;
            if (s.stacked) ret.stacking = spec.stacking;
            if (type === 'area' || type === 'areaspline') ret.fillOpacity = s.stacked ? 0.5 : 0.2;
            if (!isNil(seriesSpec.lineWidth)) ret.lineWidth = seriesSpec.lineWidth;
            if (seriesSpec.dashStyle) ret.dashStyle = toHighchartsDashStyle(seriesSpec.dashStyle);
            if (seriesSpec.colorBy === 'sign') applySignColors(ret, seriesSpec, type);
        }
        return seriesSpec.highchartsConfig ? mergeDeep(ret, seriesSpec.highchartsConfig) : ret;
    });
}

/**
 * Highcharts options for a category chart, without its series.
 * @internal
 */
export function buildCategoryOptions(input: CategoryBuildInput): PlainObject {
    const {spec, series, categories, defaultCategoryTitle, handlers = {}} = input,
        isPie = spec.type === 'pie',
        axes = resolveCategoryAxes(spec);

    const ret: PlainObject = {
        chart: {inverted: spec.type === 'bar'},
        title: {text: escapeChartText(spec.title)},
        subtitle: {text: escapeChartText(spec.subtitle)},
        exporting: buildExporting(spec.title),
        // A pie's legend lists its points, which Highcharts shows and hides itself.
        legend: buildChartLegend(
            spec.legend,
            !isPie && legendItemCount(series) > 1,
            isPie ? null : handlers.onLegendItemClick
        ),
        tooltip: buildTooltip(spec, series, axes, handlers.getRecord),
        plotOptions: {
            series: {
                ...(handlers.onPointClick
                    ? {
                          cursor: 'pointer',
                          point: {
                              events: {
                                  click() {
                                      handlers.onPointClick(this.series.options.id, this.index);
                                  }
                              }
                          }
                      }
                    : {})
            },
            pie: {dataLabels: {enabled: true}}
        }
    };

    if (!isPie) {
        // An array, so an app's `highchartsConfig.xAxis` array merges by index.
        ret.xAxis = [
            {
                categories: categoryAxisLabels(categories, spec.categoryFormat),
                title: {text: escapeChartText(spec.categoryTitle ?? defaultCategoryTitle)}
            }
        ];
        ret.yAxis = buildValueAxes(spec, series, axes, input.logAxes);
    }

    return mergeHighchartsConfig(ret, spec.highchartsConfig);
}

//------------------
// Implementation
//------------------
const STACKABLE_TYPES: CategorySeriesType[] = ['column', 'line', 'spline', 'area', 'areaspline'];

function buildData(
    s: ResolvedCategorySeries,
    points: CategoryPoint[],
    categoryFormat: FormatRef,
    pointColors: Record<string, string>
): any[] {
    const label = categoryLabeler(categoryFormat);
    if (s.type === 'pie') {
        return points.map(p => {
            const name = label(p.category),
                ret: PlainObject = {name: escapeChartText(name), y: p.value};
            if (pointColors) ret.color = getOwn(pointColors, name);
            return ret;
        });
    }
    if (pointColors && s.type === 'column') {
        // Every point sets its color, null for the series color. Highcharts merges new point
        // options into the old ones at each index, so a load that moves a category clears the
        // color the point at that index had.
        return points.map(p => ({
            y: p.value,
            color: getOwn(pointColors, label(p.category)) ?? null
        }));
    }
    if (s.type === 'waterfall') {
        // Each point sets both sum flags, and its color in a sign-colored waterfall. A load that
        // moves a sum row updates the live chart in place, and Highcharts merges new point
        // options into the old ones at each index.
        const sumColor = s.spec.colorBy === 'sign' ? resolveChartColor('neutral') : null;
        return points.map(p => {
            const ret: PlainObject = p.sum
                ? {isSum: p.sum === 'total', isIntermediateSum: p.sum === 'intermediate'}
                : {y: p.value, isSum: false, isIntermediateSum: false};
            if (sumColor) ret.color = p.sum ? sumColor : null;
            return ret;
        });
    }
    return points.map(p => p.value);
}

function applySignColors(ret: PlainObject, spec: CategorySeriesSpec, type: string) {
    const positive = resolveChartColor(spec.color ?? 'positive'),
        negative = resolveChartColor('negative');
    if (type === 'waterfall') {
        // Highcharts colors a waterfall's rises with upColor and its falls with color.
        ret.upColor = positive;
        ret.color = negative;
    } else {
        ret.color = positive;
        ret.negativeColor = negative;
        ret.threshold = 0;
    }
}

function buildTooltip(
    spec: Partial<CategoryChartSpec>,
    series: ResolvedCategorySeries[],
    axes: ValueAxisSpec[],
    getRecord: CategoryChartHandlers['getRecord']
): PlainObject {
    const tooltip: ChartTooltipSpec = spec.tooltip,
        isPie = spec.type === 'pie',
        formats = seriesFormats(series, axes),
        withShare = isPie || spec.stacking === 'percent';

    return {
        enabled: tooltip?.enabled !== false,
        shared: !isPie && tooltip?.mode !== 'single',
        split: false,
        formatter() {
            const points: any[] = this.points ?? [this],
                first = points[0],
                // The axis holds the current categories, escaped. The model updates them in
                // place as data loads, so read them from the point, not from the build input.
                header = isPie
                    ? (first.point?.name ?? first.name)
                    : (first.point?.category ?? first.category),
                rows = points.map(p => {
                    const {series: s} = p,
                        id = s.options.id,
                        fmt = formats[id] ?? resolveChartFormat('number');
                    let value = fmt(p.y, {
                        target: 'tooltip',
                        dimension: 'y',
                        seriesId: id,
                        axisId: s.yAxis?.options?.id,
                        record: getRecord?.(id, p.index) ?? null
                    });
                    if (withShare && p.percentage != null) {
                        value += ` (${fmtPercent(p.percentage / 100, {precision: 1, asHtml: true})})`;
                    }
                    return tooltipRow(p, value);
                });
            return [`<span>${header}</span>`, ...rows].join('<br/>');
        }
    };
}

function buildValueAxes(
    spec: Partial<CategoryChartSpec>,
    series: ResolvedCategorySeries[],
    axes: ValueAxisSpec[],
    logAxes: Set<string>
): PlainObject[] {
    return axes.map(axis => {
        const onAxis = series.filter(s => s.axis === axis.id),
            // A percent stack draws shares from 0 to 100, whatever the axis format.
            percentStack = spec.stacking === 'percent' && onAxis.some(s => s.stacked),
            // An axis without a format takes the format of its first series.
            format = resolveChartFormat(axis.format ?? onAxis[0]?.spec.format ?? 'number'),
            right = axis.side === 'right';
        return {
            id: axis.id,
            opposite: right,
            type: logAxes.has(axis.id) ? 'logarithmic' : 'linear',
            ...axisBounds(axis, logAxes.has(axis.id)),
            title: {text: escapeChartText(axis.title)},
            labels: {
                formatter() {
                    return percentStack
                        ? String(fmtPercent(this.value / 100, {precision: 0, asHtml: true}))
                        : format(this.value, {target: 'axis', dimension: 'y', axisId: axis.id});
                }
            },
            plotLines: buildValueLines(spec.valueLines, axis.id, axes[0].id)
        };
    });
}
