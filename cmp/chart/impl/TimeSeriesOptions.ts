/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {isEmpty, isNil, max, sumBy} from 'lodash';
import type {PlainObject} from '@xh/hoist/core';
import type {StoreRecord} from '@xh/hoist/data';
import {mergeDeep, snapToZero} from '@xh/hoist/utils/js';
import type {
    ResolvedTimeSeries,
    TimeSeriesAxisSpec,
    TimeSeriesPaneSpec,
    TimeSeriesRebase,
    TimeSeriesSpec
} from '@xh/hoist/cmp/chart/TimeSeriesChartTypes';
import type {ChartFormatFn} from '@xh/hoist/cmp/chart/Types';
import {defaultTimeFormat, fmtRebasedValue, resolveChartFormat} from './ChartFormats';
import {
    axisBounds,
    buildChartLegend,
    buildExporting,
    buildValueLines,
    legendItemCount,
    PLOT_LINE_Z_INDEX,
    seriesFormats,
    tooltipRow
} from './ChartOptionsSupport';
import {
    escapeChartText,
    mergeHighchartsConfig,
    resolveChartColor,
    toEpochMs,
    toHighchartsDashStyle
} from './ChartSpecSupport';
import type {TimeSeriesChartSpec} from './TimeSeriesChartSpec';
import type {TimeExtent} from './TimeSeriesRange';

/** A point as passed to Highcharts: `[time, value]`. @internal */
export type TimePoint = [number, number];

/** Panes and axes of a spec, with defaults filled in. @internal */
export interface TimeSeriesLayout {
    panes: TimeSeriesPaneSpec[];
    axes: (TimeSeriesAxisSpec & {pane: string})[];
}

/** Callbacks from the live chart to its model. @internal */
export interface TimeSeriesChartHandlers {
    onLegendItemClick?: (seriesId: string) => void;
    onPointClick?: (seriesId: string, index: number, time: number, value: number) => void;
    onAfterSetExtremes?: (e: {min: number; max: number; trigger: string}) => void;
    /** The store record behind a point, by series id and point index. */
    getRecord?: (seriesId: string, index: number) => StoreRecord;
}

/** Everything the Highcharts options depend on. @internal */
export interface TimeSeriesBuildInput {
    spec: Partial<TimeSeriesChartSpec>;
    series: ResolvedTimeSeries[];
    /** Points by series id, sorted by time. */
    points: Record<string, TimePoint[]>;
    extent: TimeExtent;
    /** The window to show, as epoch ms, or null for all data. */
    range?: TimeExtent;
    intraday: boolean;
    rebase: TimeSeriesRebase;
    showNavigator: boolean;
    handlers?: TimeSeriesChartHandlers;
}

/** Id of the pane a spec gets when it declares none. @internal */
export const DEFAULT_PANE_ID = 'main';

/** Trigger name for extremes the model sets itself. @internal */
export const MODEL_TRIGGER = 'xhChartModel';

/**
 * Panes and axes with defaults filled in: one pane `main` if none, and an axis for each pane
 * that has none, with the pane's id.
 * @internal
 */
export function resolveTimeSeriesLayout(spec: Partial<TimeSeriesChartSpec>): TimeSeriesLayout {
    const panes = isEmpty(spec.panes) ? [{id: DEFAULT_PANE_ID}] : spec.panes,
        firstPane = panes[0].id,
        paneIds = new Set(panes.map(it => it.id)),
        // An axis on an unknown pane goes in the first pane - validation reports it.
        axes = (spec.axes ?? []).map(it => ({
            ...it,
            pane: paneIds.has(it.pane) ? it.pane : firstPane
        }));
    panes.forEach(pane => {
        if (!axes.some(it => it.pane === pane.id)) axes.push({id: pane.id, pane: pane.id});
    });
    return {panes, axes};
}

/**
 * The pane and axis of a series: its `axis` if known, else the first axis of its `pane`, else the
 * first axis of the first pane.
 * @internal
 */
export function resolveSeriesAxis(
    spec: Pick<TimeSeriesSpec, 'axis' | 'pane'>,
    layout: TimeSeriesLayout
): {pane: string; axis: string} {
    const axis =
        layout.axes.find(it => it.id === spec.axis) ??
        layout.axes.find(it => it.pane === spec.pane) ??
        layout.axes.find(it => it.pane === layout.panes[0].id);
    return {pane: axis.pane, axis: axis.id};
}

/**
 * The type a value axis draws as. A 'logarithmic' axis draws as linear while a 'percent' rebase is
 * on and the axis holds a rebased series, as a log scale cannot show the falls below zero.
 * @internal
 */
export function resolveValueAxisType(
    axis: TimeSeriesAxisSpec,
    series: ResolvedTimeSeries[],
    rebase: TimeSeriesRebase
): 'linear' | 'logarithmic' {
    if (axis.type !== 'logarithmic') return 'linear';
    const isPercent =
        rebase === 'percent' && series.some(s => s.axis === axis.id && !s.spec.excludeFromRebase);
    return isPercent ? 'linear' : 'logarithmic';
}

/**
 * Series options for the rebase state: native compare for 'visibleStart', or values rebased here
 * for a fixed `rebaseFrom` date, which Highcharts Stock does not offer. `custom.xhRebase` marks
 * the series as rebased for the label and tooltip formatters.
 * @internal
 */
export function rebaseSeriesOptions(
    series: ResolvedTimeSeries,
    rebase: TimeSeriesRebase,
    rebaseFrom: string,
    points: TimePoint[]
): PlainObject {
    const mode = rebase && !series.spec.excludeFromRebase ? rebase : null,
        fixedFrom = mode && rebaseFrom && rebaseFrom !== 'visibleStart' ? rebaseFrom : null;

    if (!mode) {
        return {compare: null, custom: {xhRebase: null, xhRebaseFrom: null}};
    }
    if (fixedFrom) {
        return {
            compare: null,
            custom: {xhRebase: mode, xhRebaseFrom: fixedFrom},
            data: rebasePoints(points, mode, toEpochMs(fixedFrom))
        };
    }
    return {
        compare: 'percent',
        compareBase: mode === 'index100' ? 100 : 0,
        compareStart: true,
        custom: {xhRebase: mode, xhRebaseFrom: null}
    };
}

/**
 * Points rebased on the first point at or after `fromMs` - or on the last point, if every point
 * is earlier. Percent values come out in percent units, as Highcharts Stock gives them.
 *
 * Skips a base that is zero, or a rounding remainder next to the largest value of the series. The
 * tolerance is relative, so that a series of very small values still rebases.
 * @internal
 */
export function rebasePoints(
    points: TimePoint[],
    mode: TimeSeriesRebase,
    fromMs: number
): TimePoint[] {
    const tolerance = max(points.map(([, y]) => Math.abs(y ?? 0))) * 1e-9,
        valid = points.filter(([, y]) => !isNil(y) && snapToZero(y, tolerance) !== 0),
        basePoint = valid.find(([x]) => x >= fromMs) ?? valid[valid.length - 1];
    if (!basePoint) return points;
    const base = Math.abs(basePoint[1]);
    return points.map(([x, y]) => [
        x,
        isNil(y) ? y : mode === 'index100' ? (100 * y) / base : (100 * (y - basePoint[1])) / base
    ]);
}

/**
 * Highcharts Stock series options for the resolved series, in draw order.
 * @internal
 */
export function buildTimeSeriesSeries(input: TimeSeriesBuildInput): PlainObject[] {
    const {series, points, rebase} = input,
        {rebaseFrom} = input.spec;
    return series.map(s => {
        const {spec} = s,
            data = points[s.id] ?? [],
            ret: PlainObject = {
                id: s.id,
                name: escapeChartText(s.name),
                type: spec.type === 'step' ? 'line' : (spec.type ?? 'line'),
                yAxis: s.axis,
                color: s.color,
                visible: !s.hidden,
                data,
                ...rebaseSeriesOptions(s, rebase, rebaseFrom, data)
            };
        if (s.linkedTo) ret.showInLegend = false;
        if (spec.type === 'step') ret.step = 'left';
        if (spec.type === 'area' || spec.type === 'areaspline') ret.fillOpacity = 0.2;
        if (!isNil(spec.lineWidth)) ret.lineWidth = spec.lineWidth;
        if (spec.dashStyle) ret.dashStyle = toHighchartsDashStyle(spec.dashStyle);
        if (spec.colorBy === 'sign') {
            ret.color = resolveChartColor(spec.color ?? 'positive');
            ret.negativeColor = resolveChartColor('negative');
            ret.threshold = 0;
        }
        return spec.highchartsConfig ? mergeDeep(ret, spec.highchartsConfig) : ret;
    });
}

/**
 * Highcharts Stock options for a time series chart, without its series.
 * @internal
 */
export function buildTimeSeriesOptions(input: TimeSeriesBuildInput): PlainObject {
    const {spec, series, intraday, range, rebase, showNavigator, handlers = {}} = input,
        layout = resolveTimeSeriesLayout(spec),
        axisFormat = spec.timeAxisFormat ? resolveChartFormat(spec.timeAxisFormat) : null;

    const ret: PlainObject = {
        chart: {
            zooming: {type: 'x'},
            panning: {enabled: true, type: 'x'},
            panKey: 'shift'
        },
        title: {text: escapeChartText(spec.title)},
        subtitle: {text: escapeChartText(spec.subtitle)},
        exporting: buildExporting(spec.title),
        legend: buildChartLegend(
            spec.legend,
            legendItemCount(series) > 1,
            handlers.onLegendItemClick
        ),
        tooltip: buildTooltip(spec, series, layout, intraday, handlers.getRecord),
        // One-item array, so an app's `highchartsConfig.xAxis` array merges by index.
        xAxis: [
            {
                ordinal: spec.collapseGaps !== false,
                // The window shows on the first paint. The model then holds it as the axis'
                // extremes, and clears these, so a reset zoom shows all data.
                min: range?.min ?? null,
                max: range?.max ?? null,
                crosshair:
                    spec.crosshair?.enabled === false ? false : {dashStyle: 'Dash', width: 1},
                plotLines: buildTimeMarkers(spec),
                plotBands: buildTimeBands(spec),
                // Without a format, Highcharts picks a label format for each zoom level.
                ...(axisFormat
                    ? {
                          labels: {
                              formatter() {
                                  return axisFormat(this.value, {target: 'axis', dimension: 'x'});
                              }
                          }
                      }
                    : {}),
                events: handlers.onAfterSetExtremes
                    ? {
                          afterSetExtremes(e) {
                              handlers.onAfterSetExtremes({
                                  min: e.min,
                                  max: e.max,
                                  trigger: e.trigger
                              });
                          }
                      }
                    : {}
            }
        ],
        yAxis: buildValueAxes(spec, series, layout, rebase),
        navigator: {
            enabled: !!showNavigator,
            series: {dataGrouping: {enabled: false}}
        },
        scrollbar: {enabled: false},
        // Range presets are drawn by the TimeSeriesChart component, as Hoist buttons.
        rangeSelector: {enabled: false},
        plotOptions: {
            series: {
                dataGrouping: {enabled: false},
                marker: {enabled: false},
                ...(handlers.onPointClick
                    ? {
                          cursor: 'pointer',
                          point: {
                              events: {
                                  click() {
                                      handlers.onPointClick(
                                          this.series.options.id,
                                          this.index,
                                          this.x,
                                          this.y
                                      );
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
function buildTooltip(
    spec: Partial<TimeSeriesChartSpec>,
    series: ResolvedTimeSeries[],
    layout: TimeSeriesLayout,
    intraday: boolean,
    getRecord: TimeSeriesChartHandlers['getRecord']
): PlainObject {
    const {tooltip} = spec,
        shared = tooltip?.mode !== 'single',
        formats = seriesFormats(series, layout.axes),
        timeFormat: ChartFormatFn = spec.timeFormat
            ? resolveChartFormat(spec.timeFormat)
            : defaultTimeFormat(intraday);

    // In a shared tooltip, rows of a later pane follow a line with that pane's title, if any.
    const paneTitles: Record<string, string> = {},
        paneOf: Record<string, string> = {};
    layout.panes.forEach((pane, idx) => {
        if (idx > 0 && pane.title) paneTitles[pane.id] = escapeChartText(pane.title);
    });
    series.forEach(s => (paneOf[s.id] = s.pane));

    return {
        enabled: tooltip?.enabled !== false,
        shared,
        split: false,
        formatter() {
            const points: any[] = this.points ?? [this],
                rows: string[] = [];
            let lastPane: string = null;
            points.forEach(p => {
                const {series: s} = p,
                    id = s.options.id,
                    pane = paneOf[id],
                    mode = s.options.custom?.xhRebase,
                    value = mode
                        ? fmtRebasedValue(p.change ?? p.y, mode)
                        : (formats[id] ?? resolveChartFormat('number'))(p.y, {
                              target: 'tooltip',
                              dimension: 'y',
                              seriesId: id,
                              axisId: s.yAxis?.options?.id,
                              record: getRecord?.(id, p.index) ?? null
                          });
                if (shared && pane !== lastPane && paneTitles[pane]) {
                    rows.push(`<span style="opacity:0.7">${paneTitles[pane]}</span>`);
                }
                lastPane = pane;
                rows.push(tooltipRow(p, value));
            });
            const header = timeFormat(this.x, {target: 'tooltip', dimension: 'x'});
            return [`<span>${header}</span>`, ...rows].join('<br/>');
        }
    };
}

function buildValueAxes(
    spec: Partial<TimeSeriesChartSpec>,
    series: ResolvedTimeSeries[],
    layout: TimeSeriesLayout,
    rebase: TimeSeriesRebase
): PlainObject[] {
    const {panes, axes} = layout,
        total = sumBy(panes, it => it.size ?? 1),
        gap = panes.length > 1 ? 3 : 0,
        paneBoxes: Record<string, {top: string; height: string}> = {};

    let top = 0;
    panes.forEach((pane, idx) => {
        const size = (100 * (pane.size ?? 1)) / total,
            offset = idx > 0 ? gap : 0;
        paneBoxes[pane.id] = {top: `${top + offset}%`, height: `${size - offset}%`};
        top += size;
    });

    return axes.map(axis => {
        const pane = panes.find(it => it.id === axis.pane),
            isFirstInPane = axes.find(it => it.pane === axis.pane) === axis,
            title = axis.title ?? (isFirstInPane ? pane?.title : null),
            // An axis without a format takes the format of its first series.
            format = resolveChartFormat(
                axis.format ?? series.find(s => s.axis === axis.id)?.spec.format ?? 'number'
            ),
            left = axis.side === 'left',
            type = resolveValueAxisType(axis, series, rebase),
            isFirstOnSide =
                axes.find(it => it.pane === axis.pane && (it.side === 'left') === left) === axis;
        return {
            id: axis.id,
            ...paneBoxes[axis.pane],
            opposite: !left,
            // Highcharts offsets each axis on a side by those before it, even in other panes. The
            // first axis on a side of a pane sits on the plot edge.
            ...(isFirstOnSide ? {offset: 0} : {}),
            // Ticks close enough that a short pane gets a tight range, not one padded out to a
            // coarse tick.
            tickPixelInterval: 40,
            type,
            ...axisBounds(axis, type === 'logarithmic'),
            title: {text: escapeChartText(title)},
            labels: {
                align: left ? 'right' : 'left',
                x: left ? -6 : 6,
                formatter() {
                    const mode = axisRebaseMode(this.axis);
                    return mode
                        ? fmtRebasedValue(this.value, mode, 1)
                        : format(this.value, {target: 'axis', dimension: 'y', axisId: axis.id});
                }
            },
            plotLines: buildValueLines(spec.valueLines, axis.id, axes[0].id)
        };
    });
}

/** Rebase mode of the visible rebased series on a live axis, if any. */
function axisRebaseMode(axis: any): TimeSeriesRebase {
    const rebased = axis?.series?.find(s => s.visible && s.options.custom?.xhRebase);
    return rebased ? rebased.options.custom.xhRebase : null;
}

function buildTimeMarkers(spec: Partial<TimeSeriesChartSpec>) {
    return (
        (spec.timeMarkers ?? [])
            // Labels step down in turn, so markers close together keep each label readable.
            .map((it, idx) => ({
                value: toEpochMs(it.date),
                color: resolveChartColor(it.color ?? 'neutral'),
                dashStyle: 'Dash',
                width: 1,
                zIndex: PLOT_LINE_Z_INDEX,
                label: {text: escapeChartText(it.label), rotation: 0, y: 12 + (idx % 3) * 14, x: 4}
            }))
            .filter(it => it.value != null)
    );
}

function buildTimeBands(spec: Partial<TimeSeriesChartSpec>) {
    return (spec.timeBands ?? [])
        .map(it => ({
            from: toEpochMs(it.from),
            to: toEpochMs(it.to),
            color: `color-mix(in srgb, ${resolveChartColor(it.color ?? 'neutral')} 15%, transparent)`,
            // Above the value axes' alternate grid bands, which sit at zIndex 0, and below series.
            zIndex: 1,
            // Let the label run past a narrow band rather than wrap or truncate within it.
            label: {
                text: escapeChartText(it.label),
                align: 'left',
                x: 4,
                y: 12,
                style: {whiteSpace: 'nowrap', textOverflow: 'none'}
            }
        }))
        .filter(it => it.from != null && it.to != null);
}
