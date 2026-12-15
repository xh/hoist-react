/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {isNil} from 'lodash';
import {dateRangePresets, parseDateRangeSelection} from '@xh/hoist/cmp/daterange';
import type {TimeSeriesChartConfig} from '@xh/hoist/cmp/chart/TimeSeriesChartModel';
import type {TimeSeriesSpec, TimeSeriesType} from '@xh/hoist/cmp/chart/TimeSeriesChartTypes';
import {type ChartFieldLike, DASH_STYLES, indexFields, SpecProblems} from './ChartSpecSupport';
import {DEFAULT_PANE_ID} from './TimeSeriesOptions';
import {isValidTimeSeriesRange} from './TimeSeriesRange';

/**
 * The definition of a time series chart: the keys of {@link TimeSeriesChartConfig} that
 * describe the chart, without the store, callbacks and other keys that stay in code.
 * @internal
 */
export type TimeSeriesChartSpec = Omit<
    TimeSeriesChartConfig,
    | 'store'
    | 'seriesDefaults'
    | 'persistWith'
    | 'contextMenu'
    | 'onPointClick'
    | 'emptyText'
    | 'hideEmptyTextBeforeLoad'
    | 'appData'
    | 'xhName'
>;

/** Keys of {@link TimeSeriesChartSpec}. @internal */
export const TIME_SERIES_CHART_SPEC_KEYS = [
    'title',
    'subtitle',
    'legend',
    'tooltip',
    'timeField',
    'timeFormat',
    'timeAxisFormat',
    'collapseGaps',
    'panes',
    'axes',
    'series',
    'rebase',
    'rebaseFrom',
    'range',
    'rangePresets',
    'showNavigator',
    'crosshair',
    'timeMarkers',
    'timeBands',
    'valueLines',
    'highchartsConfig'
] as const satisfies readonly (keyof TimeSeriesChartSpec)[];

// Fails to compile if a key of TimeSeriesChartSpec is missing from the list above.
type MissingSpecKeys = Exclude<
    keyof TimeSeriesChartSpec,
    (typeof TIME_SERIES_CHART_SPEC_KEYS)[number]
>;
const specKeysComplete: [MissingSpecKeys] extends [never] ? true : never = true;
void specKeysComplete;

/** Every {@link TimeSeriesType}, for validation. @internal */
export const TIME_SERIES_TYPES = [
    'line',
    'spline',
    'step',
    'area',
    'areaspline',
    'column'
] as const satisfies readonly TimeSeriesType[];

// Fails to compile if a member of TimeSeriesType is missing from the list above.
type MissingSeriesTypes = Exclude<TimeSeriesType, (typeof TIME_SERIES_TYPES)[number]>;
const seriesTypesComplete: [MissingSeriesTypes] extends [never] ? true : never = true;
void seriesTypesComplete;

/** Keys of {@link TimeSeriesSpec}. */
const TIME_SERIES_SPEC_KEYS = [
    'id',
    'name',
    'type',
    'field',
    'splitBy',
    'splitLimit',
    'splitColors',
    'pane',
    'axis',
    'color',
    'colorBy',
    'lineWidth',
    'dashStyle',
    'excludeFromRebase',
    'format',
    'hidden',
    'linkedTo',
    'highchartsConfig'
] as const satisfies readonly (keyof TimeSeriesSpec)[];

/** @internal */
export interface ValidateTimeSeriesChartSpecOptions {
    /**
     * Fields available to the spec, as names or `{name, type}`. When given, field references
     * are checked, and so are field types where known.
     */
    fields?: ChartFieldLike[];

    /**
     * False to report any `highchartsConfig`, at the top level or on a series, as a problem.
     * Default true. A `highchartsConfig` can set any Highcharts option, including HTML
     * formatters, URLs and script loading, so check a spec from a source the app does not trust
     * with false.
     */
    allowHighchartsConfig?: boolean;
}

/**
 * Check a time series chart spec. Returns a list of problems, each prefixed by its path, such
 * as `series[1].field: unknown field 'navv'`. Empty if the spec is valid.
 *
 * Pure, and needs no model, so framework code can check a spec before it builds a chart.
 * @internal
 */
export function validateTimeSeriesChartSpec(
    spec: TimeSeriesChartSpec,
    opts: ValidateTimeSeriesChartSpecOptions = {}
): string[] {
    const p = new SpecProblems(),
        fields = indexFields(opts.fields),
        allowHc = opts.allowHighchartsConfig !== false;
    if (!p.checkObject(spec, TIME_SERIES_CHART_SPEC_KEYS, '')) return p.list;

    const s = spec as TimeSeriesChartSpec;
    p.checkString(s.title, 'title');
    p.checkString(s.subtitle, 'subtitle');
    p.checkLegend(s.legend, 'legend');
    p.checkTooltip(s.tooltip, 'tooltip');
    p.checkField(s.timeField, 'timeField', fields, true);
    p.checkFieldType(s.timeField, TIME_FIELD_TYPES, 'timeField', fields);
    p.checkFormat(s.timeFormat, 'timeFormat', 'date');
    p.checkFormat(s.timeAxisFormat, 'timeAxisFormat', 'date');
    p.checkBoolean(s.collapseGaps, 'collapseGaps');

    // Panes and axes
    const paneIds = p.checkIdList(s.panes, 'panes', (pane, path) => {
        p.checkObject(pane, PANE_KEYS, path);
        p.checkNumber(pane.size, `${path}.size`, {positive: true});
        p.checkString(pane.title, `${path}.title`);
    });
    const knownPanes = paneIds.size ? paneIds : new Set([DEFAULT_PANE_ID]);
    const axisIds = p.checkIdList(s.axes, 'axes', (axis, path) => {
        p.checkValueAxis(axis, path, ['pane']);
        p.checkRef(axis.pane, knownPanes, 'pane', `${path}.pane`);
    });
    // Panes with no declared axis get one with the pane's own id.
    const knownAxes = new Set([...axisIds, ...knownPanes]);

    // Series
    if (isNil(s.series)) p.add('series', 'is required');
    p.checkIdList(s.series, 'series', (series, path) => {
        p.checkObject(series, TIME_SERIES_SPEC_KEYS, path);
        p.checkString(series.name, `${path}.name`);
        p.checkEnum(series.type, TIME_SERIES_TYPES, `${path}.type`);
        p.checkField(series.field, `${path}.field`, fields, true);
        p.checkFieldType(series.field, VALUE_FIELD_TYPES, `${path}.field`, fields);
        p.checkField(series.splitBy, `${path}.splitBy`, fields);
        p.checkNumber(series.splitLimit, `${path}.splitLimit`, {positive: true});
        p.checkColorMap(series.splitColors, `${path}.splitColors`, {
            key: 'splitBy',
            present: !isNil(series.splitBy)
        });
        p.checkRef(series.pane, knownPanes, 'pane', `${path}.pane`);
        p.checkRef(series.axis, knownAxes, 'axis', `${path}.axis`);
        p.checkColor(series.color, `${path}.color`);
        p.checkEnum(series.colorBy, ['sign'], `${path}.colorBy`);
        if (series.colorBy === 'sign' && !isNil(series.splitColors)) {
            p.add(`${path}.splitColors`, "not used with colorBy 'sign'");
        }
        p.checkNumber(series.lineWidth, `${path}.lineWidth`);
        p.checkEnum(series.dashStyle, DASH_STYLES, `${path}.dashStyle`);
        p.checkBoolean(series.excludeFromRebase, `${path}.excludeFromRebase`);
        p.checkFormat(series.format, `${path}.format`);
        p.checkBoolean(series.hidden, `${path}.hidden`);
        p.checkHighchartsConfig(series.highchartsConfig, `${path}.highchartsConfig`, allowHc);
    });
    p.checkLinkedSeries(s.series, 'series');

    // Rebase and range
    p.checkEnum(s.rebase, ['percent', 'index100'], 'rebase');
    if (!isNil(s.rebaseFrom) && s.rebaseFrom !== 'visibleStart') {
        p.checkDate(s.rebaseFrom, 'rebaseFrom');
    }
    if (!isNil(s.range) && !isValidTimeSeriesRange(s.range)) {
        p.add('range', `invalid range ${JSON.stringify(s.range)}`);
    }
    p.checkList(s.rangePresets, 'rangePresets', (preset, path) => {
        if (!parseDateRangeSelection(preset, dateRangePresets)) {
            p.add(path, `invalid range preset ${JSON.stringify(preset)}`);
        }
    });
    p.checkBoolean(s.showNavigator, 'showNavigator');

    if (!isNil(s.crosshair) && p.checkObject(s.crosshair, ['enabled'], 'crosshair')) {
        p.checkBoolean(s.crosshair.enabled, 'crosshair.enabled');
    }

    // Annotations
    p.checkList(s.timeMarkers, 'timeMarkers', (marker, path) => {
        if (!p.checkObject(marker, ['date', 'label', 'color'], path)) return;
        p.checkDate(marker.date, `${path}.date`, true);
        p.checkString(marker.label, `${path}.label`);
        p.checkColor(marker.color, `${path}.color`);
    });
    p.checkList(s.timeBands, 'timeBands', (band, path) => {
        if (!p.checkObject(band, ['from', 'to', 'label', 'color'], path)) return;
        p.checkDate(band.from, `${path}.from`, true);
        p.checkDate(band.to, `${path}.to`, true);
        p.checkString(band.label, `${path}.label`);
        p.checkColor(band.color, `${path}.color`);
    });
    p.checkList(s.valueLines, 'valueLines', (line, path) =>
        p.checkValueLine(line, path, knownAxes)
    );

    p.checkHighchartsConfig(s.highchartsConfig, 'highchartsConfig', allowHc);

    return p.list;
}

//------------------
// Implementation
//------------------
const PANE_KEYS = ['id', 'size', 'title'],
    TIME_FIELD_TYPES = ['date', 'localDate', 'int', 'number', 'auto'],
    VALUE_FIELD_TYPES = ['number', 'int', 'auto'];
