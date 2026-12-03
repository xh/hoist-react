/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {isDate, isEmpty, keyBy} from 'lodash';
import type {PlainObject} from '@xh/hoist/core';
import type {StoreRecordId} from '@xh/hoist/data';
import {fmtDate, fmtPercent} from '@xh/hoist/format';
import {mergeDeep} from '@xh/hoist/utils/js';
import {
    CATEGORY_SERIES_TYPES,
    type CategoryChartSpec,
    type CategorySeriesSpec,
    type CategorySeriesType,
    DEFAULT_CATEGORY_AXIS_ID,
    type ResolvedCategorySeries
} from '@xh/hoist/cmp/chart/CategoryChartSpec';
import type {
    ChartLegendSpec,
    ChartTooltipSpec,
    ValueAxisSpec,
    ValueLineSpec
} from '@xh/hoist/cmp/chart/Types';
import {type ChartFormatFn, resolveChartFormat} from './ChartFormats';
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
    /** The row's value, or null where the series has no row for the category. */
    value: number;
    /** Id of the row behind the point, or null. */
    recordId: StoreRecordId;
    /** Waterfall sum kind, or null for a plain point. */
    sum: 'total' | 'intermediate';
}

/** Callbacks from the live chart to its model. @internal */
export interface CategoryChartHandlers {
    onLegendItemClick?: (seriesId: string) => void;
    onPointClick?: (seriesId: string, index: number, value: number) => void;
}

/** Everything the Highcharts options depend on. @internal */
export interface CategoryBuildInput {
    spec: Partial<CategoryChartSpec>;
    series: ResolvedCategorySeries[];
    /** Raw category values, in store order. */
    categories: any[];
    /**
     * Points by series id. Aligned with `categories`, except for a pie, which holds only the
     * categories that have a row.
     */
    points: Record<string, CategoryPoint[]>;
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
        type =
            chartType !== 'pie' && CATEGORY_SERIES_TYPES.includes(series.type)
                ? series.type
                : defaultType,
        axis = axes.find(it => it.id === series.axis) ?? axes[0],
        stacked =
            !!spec.stacking &&
            type === defaultType &&
            STACKABLE_TYPES.includes(type as CategorySeriesType);
    return {type, axis: axis.id, stacked};
}

/**
 * Text label of a category value, as shown on the axis, before escaping.
 * @internal
 */
export function categoryLabel(value: any): string {
    return isDate(value) ? String(fmtDate(value)) : String(value);
}

/**
 * Highcharts series options for the resolved series, in draw order.
 * @internal
 */
export function buildCategorySeries(input: CategoryBuildInput): PlainObject[] {
    const {series, points, spec} = input;
    return series.map(s => {
        const {spec: seriesSpec, type} = s,
            pts = points[s.id] ?? [],
            ret: PlainObject = {
                id: s.id,
                name: escapeChartText(s.name),
                type,
                visible: !s.hidden,
                data: buildData(s, pts)
            };

        if (type === 'pie') {
            ret.colorByPoint = true;
        } else {
            ret.yAxis = s.axis;
            ret.color = s.color;
            if (s.stacked) ret.stacking = spec.stacking;
            if (type === 'area' || type === 'areaspline') ret.fillOpacity = s.stacked ? 0.5 : 0.2;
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
        legend: buildLegend(spec.legend, isPie ? false : series.length > 1, handlers, isPie),
        tooltip: buildTooltip(spec, series, axes, categories),
        plotOptions: {
            series: {
                ...(handlers.onPointClick
                    ? {
                          cursor: 'pointer',
                          point: {
                              events: {
                                  click() {
                                      handlers.onPointClick(
                                          this.series.options.id,
                                          this.index,
                                          this.y
                                      );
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
        ret.xAxis = {
            categories: categories.map(it => escapeChartText(categoryLabel(it))),
            title: {text: escapeChartText(spec.categoryTitle ?? defaultCategoryTitle)}
        };
        ret.yAxis = buildValueAxes(spec, series, axes);
    }

    return mergeHighchartsConfig(ret, spec.highchartsConfig);
}

//------------------
// Implementation
//------------------
const STACKABLE_TYPES: CategorySeriesType[] = ['column', 'line', 'spline', 'area', 'areaspline'];

function buildData(s: ResolvedCategorySeries, points: CategoryPoint[]): any[] {
    if (s.type === 'pie') {
        return points.map(p => ({name: escapeChartText(categoryLabel(p.category)), y: p.value}));
    }
    if (s.type === 'waterfall') {
        const sumColor = s.spec.colorBy === 'sign' ? resolveChartColor('neutral') : null;
        return points.map(p => {
            if (!p.sum) return p.value;
            const ret: PlainObject = p.sum === 'total' ? {isSum: true} : {isIntermediateSum: true};
            if (sumColor) ret.color = sumColor;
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

function buildLegend(
    legend: ChartLegendSpec,
    defaultEnabled: boolean,
    handlers: CategoryChartHandlers,
    isPie: boolean
): PlainObject {
    const position = legend?.position ?? 'bottom',
        vertical = position === 'left' || position === 'right';
    return {
        enabled: legend?.enabled ?? defaultEnabled,
        align: vertical ? position : 'center',
        verticalAlign: vertical ? 'middle' : position,
        layout: vertical ? 'vertical' : 'horizontal',
        // A pie's legend lists its points, which Highcharts shows and hides itself.
        events:
            handlers.onLegendItemClick && !isPie
                ? {
                      itemClick(e) {
                          handlers.onLegendItemClick(e.legendItem?.options?.id);
                          return false;
                      }
                  }
                : {}
    };
}

function buildTooltip(
    spec: Partial<CategoryChartSpec>,
    series: ResolvedCategorySeries[],
    axes: ValueAxisSpec[],
    categories: any[]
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
                header = isPie
                    ? (first.point?.name ?? first.name)
                    : escapeChartText(categoryLabel(categories[first.x] ?? first.key)),
                rows = points.map(p => {
                    const {series: s} = p,
                        id = s.options.id,
                        fmt = formats[id] ?? resolveChartFormat('number');
                    let value = fmt(p.y, {
                        target: 'tooltip',
                        seriesId: id,
                        axisId: s.yAxis?.options?.id
                    });
                    if (withShare && p.percentage != null) {
                        value += ` (${fmtPercent(p.percentage / 100, {precision: 1, asHtml: true})})`;
                    }
                    return `<span style="color:${p.color}">●</span> ${s.name}: <b>${value}</b>`;
                });
            return [`<span>${header}</span>`, ...rows].join('<br/>');
        }
    };
}

/** Tooltip format of each series: its own, else its axis', else 'number'. */
function seriesFormats(
    series: ResolvedCategorySeries[],
    axes: ValueAxisSpec[]
): Record<string, ChartFormatFn> {
    const axesById = keyBy(axes, 'id'),
        ret: Record<string, ChartFormatFn> = {};
    series.forEach(s => {
        ret[s.id] = resolveChartFormat(s.spec.format ?? axesById[s.axis]?.format ?? 'number');
    });
    return ret;
}

function buildValueAxes(
    spec: Partial<CategoryChartSpec>,
    series: ResolvedCategorySeries[],
    axes: ValueAxisSpec[]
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
            type: axis.type ?? 'linear',
            min: axis.min ?? null,
            max: axis.max ?? null,
            title: {text: escapeChartText(axis.title)},
            labels: {
                formatter() {
                    return percentStack
                        ? String(fmtPercent(this.value / 100, {precision: 0, asHtml: true}))
                        : format(this.value, {target: 'axis', axisId: axis.id});
                }
            },
            plotLines: buildValueLines(spec.valueLines, axis.id, axes[0].id)
        };
    });
}

function buildValueLines(lines: ValueLineSpec[], axisId: string, firstAxisId: string) {
    return (lines ?? [])
        .filter(it => (it.axis ?? firstAxisId) === axisId)
        .map(it => ({
            value: it.value,
            color: resolveChartColor(it.color ?? 'neutral'),
            dashStyle: toHighchartsDashStyle(it.dashStyle ?? 'dash'),
            width: 1,
            zIndex: 3,
            label: {text: escapeChartText(it.label), align: 'left', x: 4}
        }));
}
