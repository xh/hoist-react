/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import {
    Cube,
    KeyedUniqueAggregator,
    type QueryConfig,
    type View,
    type ViewRowData
} from '@xh/hoist/data';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * `KeyedUniqueAggregator` rolls up a value that belongs to a coarser key than the leaves carry it
 * on, such as a fund's NAV copied onto each of its positions. Summing it would count a fund once
 * per position, so a row grouped by the key shows the key's value, and any other row combines each
 * key once or shows null.
 */
describe('KeyedUniqueAggregator', () => {
    beforeAll(() => initTestAppAsync());

    describe('a single key', () => {
        it('shows its value on rows grouped by the key and the rows under them', () => {
            const view = connectView(createCube(), {
                dimensions: ['fund', 'sector'],
                includeRoot: true
            });

            expect(navByPath(view)).toEqual({
                Total: null,
                A: 1000,
                'A/Energy': 1000,
                'A/Tech': 1000,
                B: 500,
                'B/Tech': 500,
                C: 300,
                'C/Energy': 300
            });
        });

        it('leaves a row not grouped by the key null, though its leaves share one key', () => {
            const view = connectView(createCube(), {dimensions: ['style'], includeRoot: true});

            expect(navByPath(view)).toEqual({Total: null, Growth: null, Value: null});
        });

        it('shows its value on any row whose leaves share it, with recognizeUniqueKey', () => {
            const view = connectView(createCube({recognizeUniqueKey: true}), {
                dimensions: ['style'],
                includeRoot: true
            });

            expect(navByPath(view)).toEqual({Total: null, Growth: null, Value: 500});
        });

        it('shows its value on a View filtered to one key, with recognizeUniqueKey', () => {
            const query: QueryConfig = {
                dimensions: ['sector'],
                includeRoot: true,
                filter: {field: 'fund', op: '=', value: 'A'}
            };

            expect(navByPath(connectView(createCube(), query))).toEqual({
                Total: null,
                Energy: null,
                Tech: null
            });
            expect(navByPath(connectView(createCube({recognizeUniqueKey: true}), query))).toEqual({
                Total: 1000,
                Energy: 1000,
                Tech: 1000
            });
        });

        it('tells keys apart by the key fields, not by their values', async () => {
            const cube = createCube({recognizeUniqueKey: true}),
                view = connectView(cube, {dimensions: ['sector'], includeRoot: true});

            await cube.updateDataAsync([position(5, 'C', 'Energy', 1000)]);

            expect(navByPath(view).Energy).toBeNull();
        });
    });

    describe('values within a key', () => {
        it('show null for a key whose leaves disagree', async () => {
            const cube = createCube({crossKeyAggregator: 'SUM'}),
                view = connectView(cube, {dimensions: ['fund', 'sector'], includeRoot: true});

            await cube.updateDataAsync([position(2, 'A', 'Energy', 999)]);

            expect(navByPath(view)).toMatchObject({
                Total: null,
                A: null,
                'A/Energy': 999,
                'A/Tech': 1000,
                B: 500
            });
        });

        it('skip leaves with a null value', async () => {
            const cube = createCube({crossKeyAggregator: 'SUM'}),
                view = connectView(cube, {dimensions: ['fund'], includeRoot: true});

            await cube.updateDataAsync([position(2, 'A', 'Energy', null)]);

            expect(navByPath(view)).toEqual({Total: 1800, A: 1000, B: 500, C: 300});
        });
    });

    describe('several keys', () => {
        it('show null without a crossKeyAggregator', () => {
            const view = connectView(createCube(), {dimensions: ['fund'], includeRoot: true});

            expect(navByPath(view)).toEqual({Total: null, A: 1000, B: 500, C: 300});
        });

        it('combine each key once with crossKeyAggregator, at the root and every other level', () => {
            const view = connectView(createCube({crossKeyAggregator: 'SUM'}), {
                dimensions: ['sector', 'fund'],
                includeRoot: true
            });

            expect(navByPath(view)).toEqual({
                Total: 1800,
                Energy: 1300,
                'Energy/A': 1000,
                'Energy/C': 300,
                Tech: 1500,
                'Tech/A': 1000,
                'Tech/B': 500
            });
        });

        it('combine only the keys a filter leaves', () => {
            const view = connectView(createCube({crossKeyAggregator: 'SUM'}), {
                dimensions: ['style'],
                includeRoot: true,
                filter: {field: 'sector', op: '=', value: 'Tech'}
            });

            expect(navByPath(view)).toEqual({Total: 1500, Growth: 1000, Value: 500});
        });

        it.each([
            ['MIN', 300],
            ['MAX', 1000]
        ] as const)('combine with %s', (crossKeyAggregator, expected) => {
            const view = connectView(createCube({crossKeyAggregator}), {
                dimensions: ['fund'],
                includeRoot: true
            });

            expect(navByPath(view).Total).toBe(expected);
        });
    });

    it('follows an update to the value in place', async () => {
        const cube = createCube({crossKeyAggregator: 'SUM'}),
            view = connectView(cube, {dimensions: ['fund'], includeRoot: true});

        await cube.updateDataAsync([position(3, 'B', 'Tech', 600), position(4, 'B', 'Tech', 600)]);

        expect(view.diagnostics.update.last.type).toBe('dataOnly');
        expect(navByPath(view)).toEqual({Total: 1900, A: 1000, B: 600, C: 300});
    });
});

//------------------
// Test data
//------------------
const NAV = {A: 1000, B: 500, C: 300},
    STYLE = {A: 'Growth', B: 'Value', C: 'Growth'};

const POSITIONS = [
    position(1, 'A', 'Tech'),
    position(2, 'A', 'Energy'),
    position(3, 'B', 'Tech'),
    position(4, 'B', 'Tech'),
    position(5, 'C', 'Energy')
];

// A position, with its fund's NAV and style copied onto it as a join would.
function position(id: number, fund: string, sector: string, nav = NAV[fund]): PlainObject {
    return {id, fund, sector, style: STYLE[fund], nav};
}

function createCube(
    opts: ConstructorParameters<typeof KeyedUniqueAggregator>[0] | PlainObject = {}
): Cube {
    const cube = new Cube({
        fields: [
            {name: 'fund', isDimension: true},
            {name: 'sector', isDimension: true},
            {name: 'style', isDimension: true},
            {
                name: 'nav',
                type: 'number',
                aggregator: new KeyedUniqueAggregator({keyFields: ['fund'], ...opts})
            }
        ],
        data: POSITIONS
    });
    onTestFinished(() => cube.destroy());
    return cube;
}

function connectView(cube: Cube, query: QueryConfig): View {
    const ret = cube.createView({query, connect: true});
    onTestFinished(() => ret.destroy());
    return ret;
}

// NAV by the path of labels to each row, as 'Total', 'A' or 'A/Tech'.
function navByPath(view: View): PlainObject {
    const ret = {},
        walk = (rows: ViewRowData[], path: string[]) =>
            rows?.forEach(row => {
                if (row.isCubeLeaf) return;
                const label = row.cubeLabel === 'Total' ? [] : [...path, row.cubeLabel];
                ret[label.length ? label.join('/') : 'Total'] = row.nav;
                walk(row.children, label);
            });
    walk(view.result.rows, []);
    return ret;
}
