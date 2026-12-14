/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {isNil, keyBy} from 'lodash';
import type {PlainObject} from '@xh/hoist/core';
import type {FormatRef} from '@xh/hoist/format';
import type {
    ChartFormatFn,
    ChartLegendSpec,
    ValueAxisSpec,
    ValueLineSpec
} from '@xh/hoist/cmp/chart/Types';
import {resolveChartFormat} from './ChartFormats';
import {escapeChartText, resolveChartColor, toHighchartsDashStyle} from './ChartSpecSupport';

/** The parts of a resolved series that the shared option builders read. @internal */
export interface ResolvedSeriesLike {
    id: string;
    axis: string;
    spec: {format?: FormatRef | ChartFormatFn};
}

/**
 * Highcharts legend options. A legend click calls `onItemClick` with the series id, and leaves
 * the series' visibility to the model. Pass null to let Highcharts toggle items itself.
 * @internal
 */
export function buildChartLegend(
    legend: ChartLegendSpec,
    defaultEnabled: boolean,
    onItemClick: (seriesId: string) => void
): PlainObject {
    const position = legend?.position ?? 'bottom',
        vertical = position === 'left' || position === 'right';
    return {
        enabled: legend?.enabled ?? defaultEnabled,
        align: vertical ? position : 'center',
        verticalAlign: vertical ? 'middle' : position,
        layout: vertical ? 'vertical' : 'horizontal',
        events: onItemClick
            ? {
                  itemClick(e) {
                      onItemClick(e.legendItem?.options?.id);
                      return false;
                  }
              }
            : {}
    };
}

/** Count of the series that show in the legend: those that follow no other series. @internal */
export function legendItemCount(series: {linkedTo?: string}[]): number {
    return series.filter(it => !it.linkedTo).length;
}

/**
 * The `min` and `max` of an axis, for Highcharts. A log axis gets no bound at or below zero,
 * which it cannot draw: Highcharts throws on one. Validation reports it.
 * @internal
 */
export function axisBounds(
    axis: {min?: number; max?: number},
    isLog: boolean
): {min: number; max: number} {
    const bound = (v: number) => (isNil(v) || (isLog && v <= 0) ? null : v);
    return {min: bound(axis.min), max: bound(axis.max)};
}

/**
 * Highcharts plot lines for the value lines on one axis. A line with no `axis` goes on the
 * first axis. Lines draw over the series, and their labels alternate between the left and right
 * ends, so two lines close together keep both labels readable.
 * @internal
 */
export function buildValueLines(
    lines: ValueLineSpec[],
    axisId: string,
    firstAxisId: string
): PlainObject[] {
    return (lines ?? [])
        .filter(it => (it.axis ?? firstAxisId) === axisId)
        .map((it, idx) => {
            const right = idx % 2 === 1;
            return {
                value: it.value,
                color: resolveChartColor(it.color ?? 'neutral'),
                dashStyle: toHighchartsDashStyle(it.dashStyle ?? 'dash'),
                width: 1,
                zIndex: PLOT_LINE_Z_INDEX,
                label: {
                    text: escapeChartText(it.label),
                    align: right ? 'right' : 'left',
                    x: right ? -4 : 4
                }
            };
        });
}

/** Above the series, which sit at zIndex 3 or lower. @internal */
export const PLOT_LINE_Z_INDEX = 5;

/**
 * Highcharts exporting options: a download takes its file name from the chart's title, as
 * written, rather than from the escaped text Highcharts draws.
 * @internal
 */
export function buildExporting(title: string): PlainObject {
    const filename = title?.replace(/[\\/:*?"<>|]+/g, '-').trim();
    return filename ? {filename} : {};
}

/**
 * Tooltip format of each series, by id: its own, else its axis', else 'number'.
 * @internal
 */
export function seriesFormats(
    series: ResolvedSeriesLike[],
    axes: ValueAxisSpec[]
): Record<string, ChartFormatFn> {
    const axesById = keyBy(axes, 'id'),
        ret: Record<string, ChartFormatFn> = {};
    series.forEach(s => {
        ret[s.id] = resolveChartFormat(s.spec.format ?? axesById[s.axis]?.format ?? 'number');
    });
    return ret;
}

/**
 * One row of a tooltip: the point's color marker, its series name and its formatted value.
 * @internal
 */
export function tooltipRow(point: any, value: string): string {
    return `<span style="color:${point.color}">●</span> ${point.series.name}: <b>${value}</b>`;
}
