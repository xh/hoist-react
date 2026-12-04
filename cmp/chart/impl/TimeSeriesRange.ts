/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {clamp, isEqual, isNil, isPlainObject, isString} from 'lodash';
import {
    type DateRangeContext,
    type DateRangeSelection,
    dateRangePresets,
    getDateRangeLabel,
    parseDateRangeSelection,
    resolveDateRange
} from '@xh/hoist/cmp/daterange';
import {LocalDate} from '@xh/hoist/utils/datetime';
import type {TimeSeriesRange, TimeSeriesWindow} from '@xh/hoist/cmp/chart/TimeSeriesChartTypes';
import {toEpochMs} from './ChartSpecSupport';

/** The first and last time in the data, as epoch ms. @internal */
export interface TimeExtent {
    min: number;
    max: number;
}

/**
 * The context that range presets resolve against. The anchor is the last date in the data, so
 * 'ytd' on older data means that data's year.
 * @internal
 */
export function buildRangeContext(extent: TimeExtent): DateRangeContext {
    const maxDate = extent ? LocalDate.from(extent.max) : LocalDate.today();
    return {
        anchorDate: maxDate,
        today: LocalDate.today(),
        minDate: extent ? LocalDate.from(extent.min) : null,
        maxDate,
        isBusinessDay: it => it.isWeekday,
        businessDayMode: false,
        presets: dateRangePresets
    };
}

/**
 * Resolve a range to a window in epoch ms, within the data's extent. Null for all data, for an
 * invalid range, or when there is no data.
 * @internal
 */
export function resolveTimeSeriesRange(range: TimeSeriesRange, extent: TimeExtent): TimeExtent {
    if (isNil(range) || !extent) return null;

    let min: number, max: number;
    if (isTimeSeriesWindow(range)) {
        min = toEpochMs(range.start);
        max = toEpochMs(range.end);
        if (min == null || max == null) return null;
    } else {
        const sel = parseDateRangeSelection(range, dateRangePresets);
        if (!sel) return null;
        const {start, end} = resolveDateRange(sel, buildRangeContext(extent)).current;
        min = start ? start.timestamp : extent.min;
        max = end ? end.nextDay().timestamp - 1 : extent.max;
    }

    min = clamp(min, extent.min, extent.max);
    max = clamp(max, extent.min, extent.max);
    if (min > max) return null;
    return min <= extent.min && max >= extent.max ? null : {min, max};
}

/**
 * The range state for a window a user chose on the chart. Null if it shows all data. Daily data
 * gives a custom selection of whole days. Intraday data, or a window inside one day, gives a
 * {@link TimeSeriesWindow}.
 * @internal
 */
export function rangeFromExtremes(
    min: number,
    max: number,
    extent: TimeExtent,
    intraday: boolean
): TimeSeriesRange {
    if (!extent || isNil(min) || isNil(max)) return null;
    if (min <= extent.min && max >= extent.max) return null;

    if (!intraday) {
        let start = LocalDate.from(min);
        // A window that starts after midnight shows no point from its first day.
        if (start.timestamp < min) start = start.nextDay();
        const end = LocalDate.from(max);
        if (start <= end) return {kind: 'custom', start: start.isoString, end: end.isoString};
    }
    return {
        kind: 'window',
        start: new Date(min).toISOString(),
        end: new Date(max).toISOString()
    };
}

/** Short label for a range button. @internal */
export function rangePresetLabel(preset: string | DateRangeSelection, ctx: DateRangeContext) {
    const sel = parseDateRangeSelection(preset, dateRangePresets);
    if (!sel) return String(preset);
    if (sel.kind === 'preset' && !sel.offset && SHORT_PRESET_LABELS[sel.token]) {
        return SHORT_PRESET_LABELS[sel.token];
    }
    if (sel.kind === 'relative' && !sel.offset) {
        return `${sel.count}${UNIT_LETTERS[sel.unit]}`;
    }
    return getDateRangeLabel(sel, ctx);
}

/** Index of the preset equal to a range, or null. A null range matches 'all'. @internal */
export function findRangePresetIndex(
    presets: (string | DateRangeSelection)[],
    range: TimeSeriesRange
): number {
    if (!presets) return null;
    const target = normalizeRange(range ?? 'all'),
        idx = presets.findIndex(it => isEqual(normalizeRange(it), target));
    return idx < 0 ? null : idx;
}

/**
 * True if a range resolves against the data's last date, so it shows recent data on a later
 * load: null for all data, a preset, or a relative selection. False for an absolute window.
 * @internal
 */
export function isRelativeRange(range: unknown): boolean {
    if (isNil(range)) return true;
    const sel = isTimeSeriesWindow(range) ? null : parseDateRangeSelection(range, dateRangePresets);
    return sel?.kind === 'preset' || sel?.kind === 'relative';
}

/** True if a value is a valid {@link TimeSeriesRange}. @internal */
export function isValidTimeSeriesRange(range: unknown): boolean {
    if (isTimeSeriesWindow(range)) {
        const {start, end} = range;
        return (
            isString(start) && isString(end) && toEpochMs(start) != null && toEpochMs(end) != null
        );
    }
    return parseDateRangeSelection(range, dateRangePresets) != null;
}

/** A range button of a {@link TimeSeriesChart}: its label, its preset, and if it is on. @internal */
export interface RangePresetButton {
    label: string;
    preset: string | DateRangeSelection;
    selected: boolean;
}

/** @internal */
export function isTimeSeriesWindow(range: unknown): range is TimeSeriesWindow {
    return isPlainObject(range) && (range as TimeSeriesWindow).kind === 'window';
}

//------------------
// Implementation
//------------------
function normalizeRange(range: TimeSeriesRange) {
    return isTimeSeriesWindow(range) ? range : parseDateRangeSelection(range, dateRangePresets);
}

const SHORT_PRESET_LABELS: Record<string, string> = {
    prev7Days: '7D',
    prev30Days: '30D',
    prev90Days: '90D',
    prev3Months: '3M',
    prev6Months: '6M',
    prev12Months: '12M'
};

const UNIT_LETTERS = {days: 'D', weeks: 'W', months: 'M', quarters: 'Q', years: 'Y'};
