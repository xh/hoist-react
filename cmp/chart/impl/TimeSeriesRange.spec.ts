/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {describe, expect, it} from 'vitest';
import {
    findRangePresetIndex,
    rangeFromExtremes,
    rangePresetLabel,
    buildRangeContext,
    resolveTimeSeriesRange
} from './TimeSeriesRange';

// A time series range is stored state - a preset token, a DateRangeSelection or a TimeSeriesWindow - and
// must resolve the same way on every load, against the data rather than today's date.
describe('TimeSeriesRange', () => {
    // Daily data from 2024-01-02 through 2026-06-30, at local midnight.
    const extent = {min: day(2024, 1, 2), max: day(2026, 6, 30)};

    describe('resolveTimeSeriesRange', () => {
        it('resolves a preset token against the last date in the data', () => {
            expect(resolveTimeSeriesRange('ytd', extent)).toEqual({
                min: day(2026, 1, 1),
                max: extent.max
            });
            expect(resolveTimeSeriesRange('mtd', extent)).toEqual({
                min: day(2026, 6, 1),
                max: extent.max
            });
        });

        it('resolves a DateRangeSelection', () => {
            expect(
                resolveTimeSeriesRange({kind: 'relative', count: 1, unit: 'years'}, extent)
            ).toEqual({min: day(2025, 7, 1), max: extent.max});
            expect(
                resolveTimeSeriesRange(
                    {kind: 'custom', start: '2025-03-01', end: '2025-03-31'},
                    extent
                )
            ).toEqual({min: day(2025, 3, 1), max: day(2025, 4, 1) - 1});
        });

        it('resolves a time window', () => {
            const start = new Date(2026, 5, 29, 9, 30).toISOString(),
                end = new Date(2026, 5, 29, 16).toISOString();
            expect(resolveTimeSeriesRange({kind: 'window', start, end}, extent)).toEqual({
                min: Date.parse(start),
                max: Date.parse(end)
            });
        });

        it('clamps to the data, and gives null for a window that covers all of it', () => {
            expect(
                resolveTimeSeriesRange({kind: 'relative', count: 5, unit: 'years'}, extent)
            ).toBeNull();
            expect(resolveTimeSeriesRange('all', extent)).toBeNull();
            expect(resolveTimeSeriesRange(null, extent)).toBeNull();
        });

        it('gives null for an invalid range or no data', () => {
            expect(resolveTimeSeriesRange('lastFortnight', extent)).toBeNull();
            expect(resolveTimeSeriesRange('ytd', null)).toBeNull();
        });
    });

    describe('rangeFromExtremes', () => {
        it('reads a zoom on daily data as a custom selection of whole days', () => {
            expect(
                rangeFromExtremes(day(2025, 3, 1) + 3600_000, day(2025, 3, 31), extent, false)
            ).toEqual({kind: 'custom', start: '2025-03-02', end: '2025-03-31'});
        });

        it('reads a zoom on intraday data as a time window', () => {
            const min = new Date(2026, 5, 29, 9, 30).getTime(),
                max = new Date(2026, 5, 29, 16).getTime();
            expect(rangeFromExtremes(min, max, extent, true)).toEqual({
                kind: 'window',
                start: new Date(min).toISOString(),
                end: new Date(max).toISOString()
            });
        });

        it('reads a window over all data as null', () => {
            expect(rangeFromExtremes(extent.min, extent.max, extent, false)).toBeNull();
        });
    });

    describe('presets', () => {
        it('labels range buttons briefly', () => {
            const ctx = buildRangeContext(extent);
            expect(
                [
                    'ytd',
                    'prev3Months',
                    {kind: 'relative', count: 3, unit: 'years'},
                    {kind: 'year', year: 2025},
                    'all'
                ].map(it => rangePresetLabel(it as any, ctx))
            ).toEqual(['YTD', '3M', '3Y', '2025', 'All']);
        });

        it('matches a range to its preset, in either form', () => {
            const presets = ['mtd', {kind: 'preset', token: 'ytd'}, 'all'] as any[];
            expect(findRangePresetIndex(presets, 'ytd')).toBe(1);
            expect(findRangePresetIndex(presets, {kind: 'preset', token: 'mtd'})).toBe(0);
            expect(findRangePresetIndex(presets, 'qtd')).toBeNull();
        });

        it('matches no range to the all preset, since both show all data', () => {
            expect(findRangePresetIndex(['mtd', 'all'], null)).toBe(1);
            expect(findRangePresetIndex(['mtd', 'ytd'], null)).toBeNull();
        });
    });
});

function day(y: number, m: number, d: number) {
    return new Date(y, m - 1, d).getTime();
}
