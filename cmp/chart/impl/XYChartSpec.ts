/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {isFinite, isNil, isString} from 'lodash';
import type {XYChartConfig} from '@xh/hoist/cmp/chart/XYChartModel';
import type {
    ChartMarkerSymbol,
    XAxisSpec,
    XYSeriesSpec,
    XYSeriesType
} from '@xh/hoist/cmp/chart/XYChartTypes';
import {
    type ChartFieldLike,
    DASH_STYLES,
    indexFields,
    SpecProblems,
    toEpochMs
} from './ChartSpecSupport';

/**
 * The definition of an XY chart: the keys of {@link XYChartConfig} that describe the chart,
 * without the store, callbacks and other keys that stay in code.
 * @internal
 */
export type XYChartSpec = Omit<
    XYChartConfig,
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

/** Keys of {@link XYChartSpec}. @internal */
export const XY_CHART_SPEC_KEYS = [
    'title',
    'subtitle',
    'legend',
    'tooltip',
    'xField',
    'xAxis',
    'labelField',
    'axes',
    'series',
    'valueLines',
    'xLines',
    'highchartsConfig'
] as const satisfies readonly (keyof XYChartSpec)[];

// Fails to compile if a key of XYChartSpec is missing from the list above.
type MissingSpecKeys = Exclude<keyof XYChartSpec, (typeof XY_CHART_SPEC_KEYS)[number]>;
const specKeysComplete: [MissingSpecKeys] extends [never] ? true : never = true;
void specKeysComplete;

/** Every {@link XYSeriesType}, for validation. @internal */
export const XY_SERIES_TYPES = [
    'scatter',
    'bubble',
    'line',
    'spline'
] as const satisfies readonly XYSeriesType[];

/** Every {@link ChartMarkerSymbol}, for validation. @internal */
export const MARKER_SYMBOLS = [
    'circle',
    'square',
    'diamond',
    'triangle',
    'triangle-down'
] as const satisfies readonly ChartMarkerSymbol[];

// Fails to compile if a member of either type is missing from its list above.
type MissingSeriesTypes = Exclude<XYSeriesType, (typeof XY_SERIES_TYPES)[number]>;
type MissingSymbols = Exclude<ChartMarkerSymbol, (typeof MARKER_SYMBOLS)[number]>;
const typesComplete: [MissingSeriesTypes | MissingSymbols] extends [never] ? true : never = true;
void typesComplete;

/** Keys of {@link XYSeriesSpec}. @internal */
export const XY_SERIES_SPEC_KEYS = [
    'id',
    'name',
    'type',
    'field',
    'sizeField',
    'splitBy',
    'splitLimit',
    'splitColors',
    'axis',
    'color',
    'marker',
    'lineWidth',
    'dashStyle',
    'format',
    'sizeFormat',
    'showLabels',
    'hidden',
    'linkedTo',
    'highchartsConfig'
] as const satisfies readonly (keyof XYSeriesSpec)[];

/** Id of the value axis an XY spec gets when it declares none. @internal */
export const DEFAULT_XY_AXIS_ID = 'main';

/**
 * The type of an XY chart's x axis: its spec's `type`, else 'datetime' for a field of type
 * 'date' or 'localDate', else 'linear'.
 * @internal
 */
export function resolveXAxisType(xAxis: XAxisSpec, xFieldType: string): XAxisSpec['type'] {
    if (xAxis?.type) return xAxis.type;
    return xFieldType === 'date' || xFieldType === 'localDate' ? 'datetime' : 'linear';
}

/**
 * An x value of the spec - an axis bound or a line - as a number: epoch ms on a 'datetime'
 * axis. Null if it cannot be read.
 * @internal
 */
export function toXValue(v: number | string, type: XAxisSpec['type']): number {
    if (isNil(v)) return null;
    if (type === 'datetime') return toEpochMs(v);
    return isFinite(v) ? (v as number) : null;
}

/** @internal */
export interface ValidateXYChartSpecOptions {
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
 * Check an XY chart spec. Returns a list of problems, each prefixed by its path, such as
 * `series[1].field: unknown field 'retrun'`. Empty if the spec is valid.
 *
 * Pure, and needs no model, so framework code can check a spec before it builds a chart.
 * @internal
 */
export function validateXYChartSpec(
    spec: XYChartSpec,
    opts: ValidateXYChartSpecOptions = {}
): string[] {
    const p = new SpecProblems(),
        fields = indexFields(opts.fields),
        allowHc = opts.allowHighchartsConfig !== false;
    if (!p.checkObject(spec, XY_CHART_SPEC_KEYS, '')) return p.list;

    const s = spec as XYChartSpec;
    p.checkString(s.title, 'title');
    p.checkString(s.subtitle, 'subtitle');
    p.checkLegend(s.legend, 'legend');
    p.checkTooltip(s.tooltip, 'tooltip');
    if (s.tooltip?.mode === 'shared') p.add('tooltip.mode', `must be 'single' in an XY chart`);

    // X axis
    p.checkField(s.xField, 'xField', fields, true);
    p.checkFieldType(s.xField, X_FIELD_TYPES, 'xField', fields);
    const xFieldType = isString(s.xField) ? (fields?.get(s.xField) ?? null) : null,
        xType = resolveXAxisType(s.xAxis, xFieldType);
    if (!isNil(s.xAxis) && p.checkObject(s.xAxis, X_AXIS_KEYS, 'xAxis')) {
        const {title, format, type, min, max} = s.xAxis;
        p.checkString(title, 'xAxis.title');
        p.checkEnum(type, ['linear', 'logarithmic', 'datetime'], 'xAxis.type');
        p.checkFormat(format, 'xAxis.format', xType === 'datetime' ? 'date' : 'number');
        checkXValue(p, min, xType, 'xAxis.min', true);
        checkXValue(p, max, xType, 'xAxis.max', true);
    }
    p.checkField(s.labelField, 'labelField', fields);

    // Value axes
    const axisIds = p.checkIdList(s.axes, 'axes', (axis, path) => p.checkValueAxis(axis, path));
    const knownAxes = axisIds.size ? axisIds : new Set([DEFAULT_XY_AXIS_ID]);

    // Series
    if (isNil(s.series)) p.add('series', 'is required');
    p.checkIdList(s.series, 'series', (series, path) => {
        p.checkObject(series, XY_SERIES_SPEC_KEYS, path);
        const ss = series as XYSeriesSpec,
            type = ss.type ?? 'scatter',
            isBubble = type === 'bubble',
            isLine = type === 'line' || type === 'spline';
        p.checkString(ss.name, `${path}.name`);
        p.checkEnum(ss.type, XY_SERIES_TYPES, `${path}.type`);
        p.checkField(ss.field, `${path}.field`, fields, true);
        p.checkFieldType(ss.field, VALUE_FIELD_TYPES, `${path}.field`, fields);
        p.checkField(ss.sizeField, `${path}.sizeField`, fields);
        p.checkFieldType(ss.sizeField, VALUE_FIELD_TYPES, `${path}.sizeField`, fields);
        p.checkField(ss.splitBy, `${path}.splitBy`, fields);
        p.checkNumber(ss.splitLimit, `${path}.splitLimit`, {positive: true});
        p.checkColorMap(ss.splitColors, `${path}.splitColors`, {
            key: 'splitBy',
            present: !isNil(ss.splitBy)
        });
        p.checkRef(ss.axis, knownAxes, 'axis', `${path}.axis`);
        p.checkColor(ss.color, `${path}.color`);
        if (!isNil(ss.marker) && p.checkObject(ss.marker, MARKER_KEYS, `${path}.marker`)) {
            p.checkEnum(ss.marker.symbol, MARKER_SYMBOLS, `${path}.marker.symbol`);
            p.checkNumber(ss.marker.radius, `${path}.marker.radius`, {positive: true});
        }
        p.checkNumber(ss.lineWidth, `${path}.lineWidth`);
        p.checkEnum(ss.dashStyle, DASH_STYLES, `${path}.dashStyle`);
        p.checkFormat(ss.format, `${path}.format`);
        p.checkFormat(ss.sizeFormat, `${path}.sizeFormat`);
        p.checkBoolean(ss.showLabels, `${path}.showLabels`);
        p.checkBoolean(ss.hidden, `${path}.hidden`);
        p.checkHighchartsConfig(ss.highchartsConfig, `${path}.highchartsConfig`, allowHc);

        if (isBubble && isNil(ss.sizeField)) p.add(`${path}.sizeField`, 'is required for a bubble');
        if (!isBubble) {
            ['sizeField', 'sizeFormat'].forEach(key => {
                if (!isNil(ss[key])) p.add(`${path}.${key}`, 'applies to bubble series only');
            });
        }
        if (!isLine) {
            ['lineWidth', 'dashStyle'].forEach(key => {
                if (!isNil(ss[key])) {
                    p.add(`${path}.${key}`, 'applies to line and spline series only');
                }
            });
        }
        if (isBubble && !isNil(ss.marker?.radius)) {
            p.add(`${path}.marker.radius`, 'not used by a bubble, which sizes its points');
        }
        if (ss.showLabels && isNil(s.labelField)) {
            p.add(`${path}.showLabels`, 'needs the chart to set labelField');
        }
    });
    p.checkLinkedSeries(s.series, 'series');

    // Reference lines
    p.checkList(s.valueLines, 'valueLines', (line, path) =>
        p.checkValueLine(line, path, knownAxes)
    );
    p.checkList(s.xLines, 'xLines', (line, path) => {
        if (!p.checkObject(line, X_LINE_KEYS, path)) return;
        if (isNil(line.value)) p.add(`${path}.value`, 'is required');
        checkXValue(p, line.value, xType, `${path}.value`);
        p.checkString(line.label, `${path}.label`);
        p.checkColor(line.color, `${path}.color`);
        p.checkEnum(line.dashStyle, DASH_STYLES, `${path}.dashStyle`);
    });

    p.checkHighchartsConfig(s.highchartsConfig, 'highchartsConfig', allowHc);

    return p.list;
}

//------------------
// Implementation
//------------------
const X_FIELD_TYPES = ['number', 'int', 'date', 'localDate', 'auto'],
    VALUE_FIELD_TYPES = ['number', 'int', 'auto'],
    X_AXIS_KEYS = ['title', 'format', 'type', 'min', 'max'],
    X_LINE_KEYS = ['value', 'label', 'color', 'dashStyle'],
    MARKER_KEYS = ['symbol', 'radius'];

/**
 * Report an x value that the axis cannot read: a number, or an ISO date on a date axis. A bound
 * of a log axis must be above zero, as the axis cannot draw it.
 */
function checkXValue(
    p: SpecProblems,
    v: unknown,
    type: XAxisSpec['type'],
    path: string,
    isBound = false
) {
    if (isNil(v)) return;
    if (type === 'datetime') {
        if (!isFinite(v)) p.checkDate(v, path);
    } else {
        p.checkNumber(v, path, {positive: isBound && type === 'logarithmic'});
    }
}
