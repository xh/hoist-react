/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {isEmpty, isNil} from 'lodash';
import type {PlainObject} from '@xh/hoist/core';
import type {StoreRecord, StoreRecordId} from '@xh/hoist/data';
import {mergeDeep} from '@xh/hoist/utils/js';
import type {ChartFormatFn, ValueAxisSpec} from '@xh/hoist/cmp/chart/Types';
import type {
    ResolvedXYSeries,
    XAxisSpec,
    XYSeriesSpec,
    XYSeriesType
} from '@xh/hoist/cmp/chart/XYChartTypes';
import {defaultTimeFormat, resolveChartFormat} from './ChartFormats';
import {
    axisBounds,
    buildChartLegend,
    buildExporting,
    buildValueLines,
    legendItemCount,
    PLOT_LINE_Z_INDEX,
    seriesFormats
} from './ChartOptionsSupport';
import {
    escapeChartText,
    mergeHighchartsConfig,
    resolveChartColor,
    toHighchartsDashStyle
} from './ChartSpecSupport';
import {DEFAULT_XY_AXIS_ID, toXValue, XY_SERIES_TYPES, type XYChartSpec} from './XYChartSpec';

/** One point of an XY series. @internal */
export interface XYPoint {
    /** The x, as a number: epoch ms on a 'datetime' axis. */
    x: number;
    y: number;
    /** Bubble only. */
    size?: number;
    /** Id of the row behind the point. */
    recordId: StoreRecordId;
}

/** Callbacks from the live chart to its model. @internal */
export interface XYChartHandlers {
    onLegendItemClick?: (seriesId: string) => void;
    onPointClick?: (seriesId: string, index: number) => void;
    /** The store record behind a point, by series id and point index. */
    getRecord?: (seriesId: string, index: number) => StoreRecord;
}

/** Everything the Highcharts options depend on. @internal */
export interface XYBuildInput {
    spec: Partial<XYChartSpec>;
    series: ResolvedXYSeries[];
    /** Points by series id, in draw order. */
    points: Record<string, XYPoint[]>;
    /** The resolved type of the x axis. */
    xType: XAxisSpec['type'];
    /** True if any x on a 'datetime' axis has a time of day other than midnight. */
    intraday?: boolean;
    /** Display name of a store field, for tooltip rows and the default axis titles. */
    fieldName?: (field: string) => string;
    handlers?: XYChartHandlers;
}

/**
 * Value axes of a spec, with the default filled in: one axis 'main' if none.
 * @internal
 */
export function resolveXYAxes(spec: Partial<XYChartSpec>): ValueAxisSpec[] {
    return isEmpty(spec.axes) ? [{id: DEFAULT_XY_AXIS_ID}] : spec.axes;
}

/**
 * The Highcharts type and axis of a series. An unknown type falls back to 'scatter' -
 * validation reports it.
 * @internal
 */
export function resolveXYSeriesLayout(
    series: Pick<XYSeriesSpec, 'type' | 'axis'>,
    axes: ValueAxisSpec[]
): {type: XYSeriesType; axis: string} {
    const type = XY_SERIES_TYPES.includes(series.type) ? series.type : 'scatter',
        axis = axes.find(it => it.id === series.axis) ?? axes[0];
    return {type, axis: axis.id};
}

/** True for a series type whose points the model sorts by x. @internal */
export function isLineType(type: XYSeriesType): boolean {
    return type === 'line' || type === 'spline';
}

/**
 * Highcharts series options for the resolved series, in draw order. Points go to Highcharts as
 * plain arrays, so a large series stays under the limit Highcharts sets on point objects.
 * @internal
 */
export function buildXYSeries(input: XYBuildInput): PlainObject[] {
    const {series, points, spec, handlers = {}} = input,
        {labelField} = spec;
    return series.map(s => {
        const {spec: seriesSpec, type} = s,
            pts = points[s.id] ?? [],
            isBubble = type === 'bubble',
            ret: PlainObject = {
                id: s.id,
                name: escapeChartText(s.name),
                type,
                visible: !s.hidden,
                yAxis: s.axis,
                color: s.color,
                data: pts.map(p => (isBubble ? [p.x, p.y, p.size] : [p.x, p.y])),
                marker: {
                    symbol: seriesSpec.marker?.symbol ?? 'circle',
                    ...(isNil(seriesSpec.marker?.radius) || isBubble
                        ? {}
                        : {radius: seriesSpec.marker.radius})
                }
            };

        // Highcharts fills bubbles at half opacity. Thin out scatter markers too, so points that
        // overlap stay visible.
        if (type === 'scatter') ret.opacity = SCATTER_OPACITY;
        if (s.linkedTo) ret.showInLegend = false;
        if (isLineType(type)) {
            if (!isNil(seriesSpec.lineWidth)) ret.lineWidth = seriesSpec.lineWidth;
            if (seriesSpec.dashStyle) ret.dashStyle = toHighchartsDashStyle(seriesSpec.dashStyle);
        }
        if (seriesSpec.showLabels && labelField) {
            const getRecord = handlers.getRecord;
            ret.dataLabels = {
                enabled: true,
                formatter() {
                    const record = getRecord?.(
                        this.series.options.id,
                        this.index ?? this.point?.index
                    );
                    return escapeChartText(record?.data[labelField]);
                }
            };
        }
        return seriesSpec.highchartsConfig ? mergeDeep(ret, seriesSpec.highchartsConfig) : ret;
    });
}

/**
 * Highcharts options for an XY chart, without its series.
 * @internal
 */
export function buildXYOptions(input: XYBuildInput): PlainObject {
    const {spec, series, xType, handlers = {}} = input,
        axes = resolveXYAxes(spec),
        fieldName = input.fieldName ?? (f => f);

    const ret: PlainObject = {
        chart: {zooming: {type: 'xy'}},
        title: {text: escapeChartText(spec.title)},
        subtitle: {text: escapeChartText(spec.subtitle)},
        exporting: buildExporting(spec.title),
        legend: buildChartLegend(
            spec.legend,
            legendItemCount(series) > 1,
            handlers.onLegendItemClick
        ),
        tooltip: buildTooltip(input, axes),
        // An array, so an app's `highchartsConfig.xAxis` array merges by index.
        xAxis: [buildXAxis(spec, xType, fieldName)],
        yAxis: buildValueAxes(spec, series, axes, fieldName),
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
            }
        }
    };

    return mergeHighchartsConfig(ret, spec.highchartsConfig);
}

//------------------
// Implementation
//------------------
const SCATTER_OPACITY = 0.8;

function buildXAxis(
    spec: Partial<XYChartSpec>,
    xType: XAxisSpec['type'],
    fieldName: (f: string) => string
): PlainObject {
    const {xAxis} = spec,
        format = xAxis?.format ? resolveChartFormat(xAxis.format) : null;
    return {
        type: xType,
        title: {text: escapeChartText(xAxis?.title ?? fieldName(spec.xField))},
        ...axisBounds(
            {min: toXValue(xAxis?.min, xType), max: toXValue(xAxis?.max, xType)},
            xType === 'logarithmic'
        ),
        // Without a format, Highcharts formats the labels - by zoom level on a 'datetime' axis.
        ...(format
            ? {
                  labels: {
                      formatter() {
                          return format(this.value, {target: 'axis', dimension: 'x'});
                      }
                  }
              }
            : {}),
        plotLines: (spec.xLines ?? []).map((it, idx) => {
            const right = idx % 2 === 1;
            return {
                value: toXValue(it.value, xType),
                color: resolveChartColor(it.color ?? 'neutral'),
                dashStyle: toHighchartsDashStyle(it.dashStyle ?? 'dash'),
                width: 1,
                zIndex: PLOT_LINE_Z_INDEX,
                label: {
                    text: escapeChartText(it.label),
                    rotation: 0,
                    align: right ? 'right' : 'left',
                    verticalAlign: 'top',
                    x: right ? -4 : 4,
                    y: 12
                }
            };
        })
    };
}

function buildValueAxes(
    spec: Partial<XYChartSpec>,
    series: ResolvedXYSeries[],
    axes: ValueAxisSpec[],
    fieldName: (f: string) => string
): PlainObject[] {
    return axes.map(axis => {
        const onAxis = series.filter(s => s.axis === axis.id),
            // An axis without a format takes the format of its first series.
            format = resolveChartFormat(axis.format ?? onAxis[0]?.spec.format ?? 'number'),
            // An axis without a title takes the field of its series, when they all share one.
            fields = new Set(onAxis.map(s => s.spec.field)),
            title = axis.title ?? (fields.size === 1 ? fieldName([...fields][0]) : null);
        return {
            id: axis.id,
            opposite: axis.side === 'right',
            type: axis.type ?? 'linear',
            ...axisBounds(axis, axis.type === 'logarithmic'),
            title: {text: escapeChartText(title)},
            labels: {
                formatter() {
                    return format(this.value, {target: 'axis', dimension: 'y', axisId: axis.id});
                }
            },
            plotLines: buildValueLines(spec.valueLines, axis.id, axes[0].id)
        };
    });
}

/**
 * A tooltip for one point: its label - or else its series name - then a row each for x, y and
 * size, named by field and formatted by their own formats.
 */
function buildTooltip(input: XYBuildInput, axes: ValueAxisSpec[]): PlainObject {
    const {spec, series, xType, intraday, handlers = {}} = input,
        fieldName = input.fieldName ?? (f => f),
        {labelField} = spec,
        yFormats = seriesFormats(series, axes),
        bySeriesId = new Map(series.map(s => [s.id, s])),
        xFormat: ChartFormatFn = spec.xAxis?.format
            ? resolveChartFormat(spec.xAxis.format)
            : xType === 'datetime'
              ? defaultTimeFormat(intraday)
              : resolveChartFormat('number'),
        xName = escapeChartText(spec.xAxis?.title ?? fieldName(spec.xField));

    return {
        enabled: spec.tooltip?.enabled !== false,
        shared: false,
        split: false,
        formatter() {
            const p = this.point ?? this,
                id = p.series.options.id,
                rs = bySeriesId.get(id),
                index = p.index,
                record = handlers.getRecord?.(id, index) ?? null,
                ctx = {target: 'tooltip' as const, seriesId: id, record},
                label = labelField ? record?.data[labelField] : null,
                header = isNil(label) || label === '' ? p.series.name : escapeChartText(label),
                marker = `<span style="color:${p.color}">●</span>`,
                rows = [
                    `${marker} <b>${header}</b>`,
                    row(xName, xFormat(p.x, {...ctx, dimension: 'x'}))
                ];
            if (rs) {
                const yName = escapeChartText(fieldName(rs.spec.field)),
                    yFormat = yFormats[id] ?? resolveChartFormat('number');
                rows.push(row(yName, yFormat(p.y, {...ctx, dimension: 'y', axisId: rs.axis})));
                if (rs.type === 'bubble') {
                    const sizeFormat = resolveChartFormat(rs.spec.sizeFormat ?? 'number');
                    rows.push(
                        row(
                            escapeChartText(fieldName(rs.spec.sizeField)),
                            sizeFormat(p.z ?? p.options?.z, {...ctx, dimension: 'size'})
                        )
                    );
                }
            }
            // A labelled point names its series in the header, after the label.
            if (rs && header !== p.series.name)
                rows[0] += ` <span style="opacity:0.7">${p.series.name}</span>`;
            return rows.join('<br/>');
        }
    };
}

function row(name: string, value: string): string {
    return `${name}: <b>${value}</b>`;
}
