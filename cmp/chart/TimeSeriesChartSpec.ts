/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {isNil} from 'lodash';
import type {PlainObject} from '@xh/hoist/core';
import {dateRangePresets, parseDateRangeSelection} from '@xh/hoist/cmp/daterange';
import type {DateRangeSelection} from '@xh/hoist/cmp/daterange';
import {type ChartFieldLike, DASH_STYLES, indexFields, SpecProblems} from './impl/ChartSpecSupport';
import {isValidTimeSeriesRange} from './impl/TimeSeriesRange';
import {DEFAULT_PANE_ID} from './impl/TimeSeriesOptions';
import type {
    ChartColor,
    ChartDashStyle,
    ChartFormatLike,
    ChartLegendSpec,
    ChartTooltipSpec,
    ValueAxisSpec,
    ValueLineSpec
} from './Types';

/**
 * The definition of a time series chart. Plain JSON, apart from `format`, which code may also
 * give as a function. See {@link TimeSeriesChartModel}, whose config extends this interface.
 */
export interface TimeSeriesChartSpec {
    title?: string;
    subtitle?: string;
    legend?: ChartLegendSpec;
    tooltip?: ChartTooltipSpec;

    /** Field holding each row's time: a `Date`, a `LocalDate` or epoch ms. */
    timeField: string;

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
}

export type TimeSeriesRebase = 'percent' | 'index100';

/**
 * A visible time window. One of:
 *  - a preset token, such as 'ytd' or 'all' (see `dateRangePresets`).
 *  - a {@link DateRangeSelection}, such as `{kind: 'relative', count: 3, unit: 'years'}`.
 *  - a {@link TimeSeriesWindow}, for a window finer than a day.
 *
 * Presets and relative selections resolve against the last date in the data, so 'ytd' on
 * older data means that data's year.
 */
export type TimeSeriesRange = string | DateRangeSelection | TimeSeriesWindow;

/** An exact time window, as ISO date-times. */
export interface TimeSeriesWindow {
    kind: 'window';
    start: string;
    end: string;
}

export interface TimeSeriesPaneSpec {
    id: string;
    /** Relative height. Default 1. Panes are scaled to fill the chart. */
    size?: number;
    /** Shown as the title of the pane's first axis, when that axis has none. */
    title?: string;
}

/** A value axis of a time series chart. */
export interface TimeSeriesAxisSpec extends ValueAxisSpec {
    /** Id of the pane that holds this axis. Default the first pane. */
    pane?: string;
}

/** Series types of a time series chart. */
export const TIME_SERIES_TYPES = [
    'line',
    'spline',
    'step',
    'area',
    'areaspline',
    'column'
] as const;

export type TimeSeriesType = (typeof TIME_SERIES_TYPES)[number];

/** One time series - or, with `splitBy`, a template for one series per value. */
export interface TimeSeriesSpec {
    /** Unique id. Must not contain '|'. */
    id: string;
    /** Default the `displayName` of `field`, or the split value for a split series. */
    name?: string;
    /** Default 'line'. */
    type?: TimeSeriesType;
    /** Value field, read from the chart's store. */
    field: string;

    /**
     * Make one series per distinct value of this field, e.g. 'symbol'. This spec becomes the
     * template, and each series gets the id `<id>|<value>`. Rows are partitioned, never
     * aggregated.
     */
    splitBy?: string;
    /** Cap on the series a split generates. Default 20. Extra values are dropped and logged. */
    splitLimit?: number;

    /** Id of the pane. Default the pane of `axis`, else the first pane. */
    pane?: string;
    /** Id of the value axis. Default the first axis of the series' pane. */
    axis?: string;
    /** Default 'auto'. */
    color?: ChartColor;
    /** 'sign' colors values at or above zero `positive` and values below zero `negative`. */
    colorBy?: 'sign';
    lineWidth?: number;
    dashStyle?: ChartDashStyle;
    /** True to leave this series unchanged by `rebase`, e.g. volume or a spread. */
    excludeFromRebase?: boolean;
    /** Format for tooltip values. Default the format of the series' axis. */
    format?: ChartFormatLike;
    /** True to hide the series until a user shows it. */
    hidden?: boolean;
    /**
     * Id of another series to follow: this series shows and hides with it, and has no legend
     * item. When both split by the same field, each split value follows its own, so a symbol's
     * volume bars follow its price line.
     */
    linkedTo?: string;
    /** Highcharts series options, deep-merged last. */
    highchartsConfig?: PlainObject;
}

export interface TimeSeriesCrosshairSpec {
    /** Default true. */
    enabled?: boolean;
}

export interface TimeMarkerSpec {
    /** ISO date or date-time. */
    date: string;
    label?: string;
    /** Default 'neutral'. */
    color?: ChartColor;
}

export interface TimeBandSpec {
    /** ISO date or date-time. */
    from: string;
    /** ISO date or date-time. */
    to: string;
    label?: string;
    /** Default 'neutral'. Drawn translucent. */
    color?: ChartColor;
}

/**
 * A series as drawn: its spec with `seriesDefaults` applied, plus any split value, the user's
 * state and the resolved layout and color.
 *
 * Public, for reading: the type of `resolvedSeries` and `visibleSeries` on a
 * {@link TimeSeriesChartModel}, which an app may read to build its own legend or controls.
 */
export interface ResolvedTimeSeries {
    /** Series id. `<templateId>|<splitValue>` for a split series. */
    id: string;
    /** Id of the spec this series comes from. */
    templateId: string;
    /** The split value, or null for a fixed series. */
    splitValue: any;
    /** Display name, as plain text. */
    name: string;
    /** The template spec, with `seriesDefaults` applied. */
    spec: TimeSeriesSpec;
    pane: string;
    axis: string;
    /** CSS color. */
    color: string;
    /** Id of the series this one follows, by its spec's `linkedTo`, or null. */
    linkedTo: string;
    /** True if hidden, by the user's state or else by the spec - or as the series it follows. */
    hidden: boolean;
}

/** Keys of {@link TimeSeriesChartSpec} - the definition of a time series chart. */
export const TIME_SERIES_CHART_SPEC_KEYS = [
    'title',
    'subtitle',
    'legend',
    'tooltip',
    'timeField',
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

/** Keys of {@link TimeSeriesSpec}. */
const TIME_SERIES_SPEC_KEYS = [
    'id',
    'name',
    'type',
    'field',
    'splitBy',
    'splitLimit',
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
 * Pure, and needs no model, so a host can check a spec before it builds a chart.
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
        p.checkRef(series.pane, knownPanes, 'pane', `${path}.pane`);
        p.checkRef(series.axis, knownAxes, 'axis', `${path}.axis`);
        p.checkColor(series.color, `${path}.color`);
        p.checkEnum(series.colorBy, ['sign'], `${path}.colorBy`);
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
