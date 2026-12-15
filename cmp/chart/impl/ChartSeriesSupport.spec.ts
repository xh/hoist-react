/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {Colors} from '@xh/hoist/core';
import {LocalDate} from '@xh/hoist/utils/datetime';
import {describe, expect, it} from 'vitest';
import {
    assignColorSlots,
    hasFieldValue,
    keepColorSlots,
    resolveColorSlots,
    splitRows,
    splitSeriesId,
    splitValueKey,
    withSeriesDefaults
} from './ChartSeriesSupport';
import {resolveChartColor, SpecProblems} from './ChartSpecSupport';

// Series helpers shared by the declarative chart models. Split ids and color slots are persisted
// or seen by apps, so their encoding is a contract.
describe('ChartSeriesSupport', () => {
    describe('split series ids', () => {
        it('encodes null, undefined and the empty string as one blank value', () => {
            expect(splitSeriesId('px', null)).toBe('px|');
            expect(splitSeriesId('px', undefined)).toBe('px|');
            expect(splitSeriesId('px', '')).toBe('px|');
        });

        it('encodes values without regard to locale', () => {
            expect(splitValueKey(1234.5)).toBe('1234.5');
            expect(splitValueKey(false)).toBe('false');
            expect(splitValueKey(LocalDate.get('2026-03-31'))).toBe('2026-03-31');
            expect(splitValueKey(new Date(Date.UTC(2026, 2, 31, 12)))).toBe(
                '2026-03-31T12:00:00.000Z'
            );
        });

        it('gives a blank split value a null splitValue', () => {
            const {series} = splitRows(
                [
                    {id: 1, data: {sym: '', v: 1}},
                    {id: 2, data: {sym: null, v: 2}}
                ],
                [{id: 'px', field: 'v', splitBy: 'sym'}]
            );
            expect(series.map(it => [it.id, it.splitValue, it.rows.length])).toEqual([
                ['px|', null, 2]
            ]);
        });
    });

    describe('splitRows', () => {
        it('leaves out rows with no number in the series field', () => {
            const rows = [
                    {id: 1, data: {sym: 'SPX', px: 1, nav: 10}},
                    {id: 2, data: {sym: 'NDX', px: 2, nav: null}},
                    {id: 3, data: {sym: 'SPX', px: NaN, nav: undefined}},
                    {id: 4, data: {sym: 'NDX', px: 4}}
                ],
                {series} = splitRows(rows, [
                    {id: 'fund', field: 'nav'},
                    {id: 'peers', field: 'px', splitBy: 'sym'}
                ]);
            expect(series.map(it => [it.id, it.rows.map(r => r.id)])).toEqual([
                ['fund', [1]],
                ['peers|SPX', [1]],
                ['peers|NDX', [2, 4]]
            ]);
        });

        it('keeps rows that a custom row test accepts, such as waterfall sum rows', () => {
            const rows = [
                    {id: 1, data: {fund: 'A', pnl: 5}},
                    {id: 2, data: {fund: 'A', pnl: null, total: true}},
                    {id: 3, data: {fund: 'B', pnl: null}}
                ],
                {series} = splitRows(
                    rows,
                    [{id: 'pnl', field: 'pnl', splitBy: 'fund'}],
                    (row, t) => hasFieldValue(row, t) || row.data.total === true
                );
            expect(series.map(it => [it.id, it.rows.map(r => r.id)])).toEqual([['pnl|A', [1, 2]]]);
        });

        it('keeps the first values up to splitLimit, and counts values and series per split', () => {
            const rows = [
                    {id: 1, data: {sym: 'SPX', nav: 1}},
                    {id: 2, data: {sym: 'NDX', nav: 2}},
                    {id: 3, data: {sym: 'SPX', nav: 3}},
                    {id: 4, data: {sym: 'RUT', nav: 4}},
                    {id: 5, data: {sym: 'DJI', nav: null}}
                ],
                {series, splitCounts} = splitRows(rows, [
                    {id: 'fund', field: 'nav'},
                    {id: 'peers', field: 'nav', splitBy: 'sym', splitLimit: 2},
                    {id: 'all', field: 'nav', splitBy: 'sym'}
                ]);
            expect(series.map(it => it.id)).toEqual([
                'fund',
                'peers|SPX',
                'peers|NDX',
                'all|SPX',
                'all|NDX',
                'all|RUT'
            ]);
            // DJI has no nav, so it is not a value of either split.
            expect(splitCounts).toEqual({
                peers: {valueCount: 3, seriesCount: 2},
                all: {valueCount: 3, seriesCount: 3}
            });
        });
    });

    describe('color slots', () => {
        it('skips palette slots that a series names explicitly, and pins explicit colors', () => {
            const slots = assignColorSlots(
                [{id: 'a', color: 'series1'}, {id: 'b'}, {id: 'c', color: 'red'}, {id: 'd'}],
                new Map()
            );
            expect(Object.fromEntries(slots)).toEqual({b: 1, d: 2});
        });

        it('frees the palette color a kept slot held, once the series has an explicit color', () => {
            // Slots 0 to 9 were kept. v0 now has an explicit color, and v9 has left the data.
            const slots = new Map([...Array(10).keys()].map(i => [`v${i}`, i])),
                live = [...Array(8).keys()].map(i => ({id: `v${i + 1}`}));
            assignColorSlots([{id: 'v0', color: 'neutral'}, ...live, {id: 'new'}], slots);
            // Colors 0 and 9 are free, and the next slot in order wraps to color 0.
            expect(slots.get('new') % 10).toBe(0);
        });

        it('gives a new series a color that no other series on the chart draws', () => {
            const slots = new Map<string, number>(),
                ids = (list: string[]) => list.map(id => ({id}));
            assignColorSlots(ids(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']), slots);
            // Six values leave, three arrive: the palette wraps, but skips colors still drawn.
            assignColorSlots(ids(['a', 'h', 'x', 'y', 'z']), slots);
            const colorOf = (id: string) => slots.get(id) % 10;
            expect(['a', 'h', 'x', 'y', 'z'].map(colorOf)).toEqual([0, 7, 8, 9, 1]);
        });

        it('resolves color slots without changing the slots a model keeps', () => {
            const kept = new Map([['a', 0]]),
                {keys, slots} = resolveColorSlots(
                    [
                        {id: 'a', templateId: 'a'},
                        {id: 'b', templateId: 'b'}
                    ],
                    {a: {id: 'a'}, b: {id: 'b'}},
                    kept
                );
            expect(keys).toEqual(['a', 'b']);
            expect(Object.fromEntries(slots)).toEqual({a: 0, b: 1});
            expect(Object.fromEntries(kept)).toEqual({a: 0});
        });

        it('gives points the palette slots in place of the series, when a model has them', () => {
            const {keys, liveKeys, slots} = resolveColorSlots(
                [{id: 'pnl', templateId: 'pnl'}],
                {pnl: {id: 'pnl'}},
                new Map(),
                [{id: '|Tech'}, {id: '|Cash', color: 'neutral'}, {id: '|Energy'}]
            );
            expect(keys).toEqual(['pnl']);
            expect(liveKeys).toEqual(['|Tech', '|Cash', '|Energy']);
            expect(Object.fromEntries(slots)).toEqual({'|Tech': 0, '|Energy': 1});
        });

        it('keeps every live slot, and only the newest slots of series that have left', () => {
            const slots = new Map([
                ['old1', 0],
                ['live', 1],
                ['old2', 2],
                ['old3', 3]
            ]);
            expect([...keepColorSlots(slots, ['live'], 2).keys()]).toEqual([
                'live',
                'old2',
                'old3'
            ]);
            expect(keepColorSlots(slots, ['live'], 3)).toBe(slots);
        });

        it('names all ten palette colors, and reports a name outside the palette', () => {
            expect(resolveChartColor('series10')).toBe('var(--xh-chart-color-10)');
            expect(resolveChartColor('series11', 2)).toBe('var(--xh-chart-color-3)');
            const p = new SpecProblems();
            p.checkColor('series10', 'a');
            p.checkColor('series11', 'b');
            p.checkColor('series0', 'c');
            expect(p.list).toEqual([
                expect.stringMatching(/^b: unknown palette color 'series11'/),
                expect.stringMatching(/^c: unknown palette color 'series0'/)
            ]);
        });

        it('resolves a registered color name to its family, over a CSS keyword', () => {
            Colors.register({name: 'chartRates', cssVar: '--app-chart-rates'});
            expect(resolveChartColor('teal')).toBe('var(--xh-teal)');
            expect(resolveChartColor('chartRates')).toBe('var(--app-chart-rates)');
            expect(resolveChartColor('rebeccapurple')).toBe('rebeccapurple');
            expect(resolveChartColor('positive')).toBe('var(--xh-pos-val-color)');
        });
    });

    describe('withSeriesDefaults', () => {
        it('layers defaults by precedence and merges nested objects key by key', () => {
            const ret = withSeriesDefaults<any>(
                {id: 'a', lineWidth: 3, highchartsConfig: {marker: {enabled: true}}},
                {lineWidth: 2, type: 'area', highchartsConfig: {stacking: 'normal'}},
                {type: 'line', dashStyle: 'dot', highchartsConfig: {marker: {radius: 2}}}
            );
            expect(ret).toEqual({
                id: 'a',
                lineWidth: 3,
                type: 'area',
                dashStyle: 'dot',
                highchartsConfig: {stacking: 'normal', marker: {enabled: true, radius: 2}}
            });
        });
    });
});
