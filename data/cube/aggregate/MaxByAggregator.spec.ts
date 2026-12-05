/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import {
    Cube,
    type CubeFieldSpec,
    MaxByAggregator,
    MinByAggregator,
    type QueryConfig,
    type View,
    type ViewRowData
} from '@xh/hoist/data';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {maxBy, minBy, uniq, uniqBy} from 'lodash';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * `MaxByAggregator` and `MinByAggregator` choose one value per group by a second, ordering field -
 * such as the latest price of each symbol. A choice of the wrong leaf shows a stale price as
 * current, with nothing to flag it.
 */
describe('MaxByAggregator and MinByAggregator', () => {
    beforeAll(() => initTestAppAsync());

    it('take the value of the leaf with the greatest and the least sort value', () => {
        const view = connectView(createCube());

        expect(values(view)).toEqual({
            Total: {max: 102, min: 200},
            AAPL: {max: 102, min: 100},
            MSFT: {max: 205, min: 200}
        });
    });

    it('skip leaves with no value or no sort value', () => {
        const view = connectView(
            createCube([...PRICES, {id: 7, symbol: 'MSFT', date: null, time: 1, price: 999}])
        );

        // MSFT has no price on 09-03, and the undated 999 never counts.
        expect(values(view).MSFT).toEqual({max: 205, min: 200});
    });

    it('order by several fields in turn, where only the first must have a value', async () => {
        const byDateAndTime = {
            max: new MaxByAggregator(['date', 'time']),
            min: new MinByAggregator(['date', 'time'])
        };
        const cube = createCube(
                [
                    {id: 1, symbol: 'AAPL', date: '2026-09-01', time: 2, price: 100},
                    {id: 2, symbol: 'AAPL', date: '2026-09-01', time: 1, price: 101},
                    {id: 3, symbol: 'AAPL', date: '2026-09-02', time: 1, price: 102},
                    {id: 4, symbol: 'AAPL', date: '2026-09-02', time: 3, price: 103},
                    {id: 5, symbol: 'AAPL', date: '2026-09-02', time: null, price: 997},
                    {id: 6, symbol: 'AAPL', date: '2026-09-01', time: null, price: 998},
                    {id: 7, symbol: 'AAPL', date: null, time: 5, price: 999}
                ],
                byDateAndTime
            ),
            view = connectView(cube);

        // A leaf with no time loses ties on its date in both directions, and a leaf with no date
        // is skipped.
        expect(values(view).AAPL).toEqual({max: 103, min: 101});

        // Alone on the latest date, a leaf with no time is chosen.
        await cube.updateDataAsync(
            withPicks(
                [{id: 8, symbol: 'AAPL', date: '2026-09-03', time: null, price: 104}],
                byDateAndTime
            )
        );
        expect(values(view).AAPL).toEqual({max: 104, min: 101});
    });

    it('order by a function of the leaf, which must declare the fields it reads', async () => {
        const RANKS = {low: 1, mid: 2, high: 3},
            byRank = (data: PlainObject) => RANKS[data.status],
            cube = createCube(
                [
                    {id: 1, symbol: 'AAPL', status: 'mid', price: 100},
                    {id: 2, symbol: 'AAPL', status: 'high', price: 101},
                    {id: 3, symbol: 'AAPL', status: 'low', price: 102}
                ],
                {
                    max: new MaxByAggregator(byRank, {dependsOn: ['status']}),
                    min: new MinByAggregator(byRank, {dependsOn: ['status']})
                }
            ),
            view = connectView(cube);

        expect(values(view).AAPL).toEqual({max: 101, min: 102});

        await cube.updateDataAsync(
            withPicks([
                {id: 1, symbol: 'AAPL', status: 'high', price: 100},
                {id: 2, symbol: 'AAPL', status: 'low', price: 101},
                {id: 3, symbol: 'AAPL', status: 'mid', price: 102}
            ])
        );
        expect(view.diagnostics.update.last.type).toBe('dataOnly');
        expect(values(view).AAPL).toEqual({max: 100, min: 101});

        expect(() => new MaxByAggregator(byRank)).toThrow('dependsOn');
    });

    it('give the value of tied leaves that agree, and null where they disagree', async () => {
        const cube = createCube([
                {id: 1, symbol: 'AAPL', date: '2026-09-01', price: 100},
                {id: 2, symbol: 'AAPL', date: '2026-09-02', price: 101},
                {id: 3, symbol: 'AAPL', date: '2026-09-02', price: 101},
                {id: 4, symbol: 'MSFT', date: '2026-09-02', price: 200}
            ]),
            view = connectView(cube);

        // Two AAPL leaves hold the same latest price. Both symbols were last priced on 09-02 at
        // different prices, so the total has no one latest price.
        expect(values(view)).toMatchObject({Total: {max: null}, AAPL: {max: 101}});

        // A later price for one symbol breaks the tie.
        await cube.updateDataAsync(
            withPicks([{id: 4, symbol: 'MSFT', date: '2026-09-03', price: 201}])
        );
        expect(values(view).Total.max).toBe(201);

        // Tied leaves that come to agree give their value again.
        await cube.updateDataAsync(
            withPicks([{id: 4, symbol: 'MSFT', date: '2026-09-02', price: 101}])
        );
        expect(values(view).Total.max).toBe(101);
    });

    it('read the sort fields from the source record, so a query need not include them', () => {
        const view = connectView(createCube(), {
            dimensions: ['symbol'],
            fields: ['max', 'min'],
            includeRoot: true
        });

        expect(values(view).AAPL).toEqual({max: 102, min: 100});
    });

    it('follow updates to a value or to a sort field without rebuilding', async () => {
        const cube = createCube(),
            view = connectView(cube);

        await cube.updateDataAsync(
            withPicks([
                {id: 2, symbol: 'AAPL', date: '2026-08-01', price: 110},
                {id: 6, symbol: 'MSFT', date: '2026-09-04', price: 210}
            ])
        );

        expect(view.diagnostics.update.last.type).toBe('dataOnly');
        expect(values(view)).toEqual({
            Total: {max: 210, min: 110},
            AAPL: {max: 101, min: 110},
            MSFT: {max: 210, min: 200}
        });
    });

    it('match a full aggregation after any run of updates', async () => {
        const random = seededRandom(7),
            int = (n: number) => Math.floor(random() * n),
            randomLeaf = (id: number) => ({
                id,
                symbol: 'S' + (id % 4),
                book: 'B' + int(2),
                // Few distinct dates and prices, so that leaves often tie and are often null.
                date: int(6) ? `2026-09-0${1 + int(4)}` : null,
                price: int(6) ? 100 + int(3) : null
            }),
            leaves = new Map<number, PlainObject>();

        for (let id = 0; id < 24; id++) leaves.set(id, randomLeaf(id));
        const cube = createCube([...leaves.values()]),
            view = connectView(cube, {dimensions: ['symbol', 'book'], includeRoot: true});

        // Leaves that change book move between groups, so rounds mix full and incremental updates.
        let dataOnly = 0;
        for (let round = 0; round < 200; round++) {
            const changes = uniqBy(
                Array.from({length: 1 + int(3)}, () => randomLeaf(int(24))),
                'id'
            );
            changes.forEach(it => leaves.set(it.id, it));
            await cube.updateDataAsync(withPicks(changes));
            if (view.diagnostics.update.last.type === 'dataOnly') dataOnly++;
            expectChoices(view.result.rows[0], [...leaves.values()]);
        }
        expect(dataOnly).toBeGreaterThan(50);
    });

    it('require something to order by', () => {
        expect(() => new MaxByAggregator(null)).toThrow("requires 'by'");
        expect(() => new MinByAggregator([])).toThrow("requires 'by'");
    });
});

//------------------
// Test data
//------------------
const PRICES: PlainObject[] = [
    {id: 1, symbol: 'AAPL', date: '2026-09-01', price: 100},
    {id: 2, symbol: 'AAPL', date: '2026-09-03', price: 102},
    {id: 3, symbol: 'AAPL', date: '2026-09-02', price: 101},
    {id: 4, symbol: 'MSFT', date: '2026-08-31', price: 200},
    {id: 5, symbol: 'MSFT', date: '2026-09-03', price: null},
    {id: 6, symbol: 'MSFT', date: '2026-09-02', price: 205}
];

const BY_DATE = {max: new MaxByAggregator('date'), min: new MinByAggregator('date')};

// A cube of prices, with a field per aggregator that chooses among them.
function createCube(data: PlainObject[] = PRICES, aggregators: PlainObject = BY_DATE): Cube {
    const cube = new Cube({
        fields: [
            {name: 'symbol', isDimension: true},
            {name: 'date', type: 'string'},
            {name: 'time', type: 'number'},
            {name: 'book', isDimension: true},
            {name: 'status', type: 'string'},
            {name: 'price', type: 'number'},
            ...Object.entries(aggregators).map(([name, aggregator]): CubeFieldSpec => ({
                name,
                type: 'number',
                aggregator
            }))
        ],
        data: withPicks(data, aggregators)
    });
    onTestFinished(() => cube.destroy());
    return cube;
}

function connectView(
    cube: Cube,
    query: QueryConfig = {dimensions: ['symbol'], includeRoot: true}
): View {
    const ret = cube.createView({query, connect: true});
    onTestFinished(() => ret.destroy());
    return ret;
}

// Each row with its price as the value every aggregator chooses from.
function withPicks(rows: PlainObject[], aggregators: PlainObject = BY_DATE): PlainObject[] {
    return rows.map(row => {
        const ret = {...row};
        Object.keys(aggregators).forEach(name => (ret[name] = row.price));
        return ret;
    });
}

function rowsByLabel(view: View): Record<string, ViewRowData> {
    const [root] = view.result.rows,
        ret = {};
    [root, ...(root.children ?? [])].forEach(row => (ret[row.cubeLabel] = row));
    return ret;
}

// `{label: {max, min}}` for the grand total and each symbol.
function values(view: View): PlainObject {
    const ret = {};
    Object.entries(rowsByLabel(view)).forEach(([label, row]) => {
        ret[label] = {max: row.max, min: row.min};
    });
    return ret;
}

// Check a row's choices, and those of every row below it, against the leaves of its group: the
// price of the leaves tied for the latest or earliest date if they agree, and null if they do not.
function expectChoices(row: ViewRowData, leaves: PlainObject[]) {
    const valid = leaves.filter(it => it.price != null && it.date != null),
        expected = (date: string) => {
            const prices = uniq(valid.filter(it => it.date === date).map(it => it.price));
            return prices.length === 1 ? prices[0] : null;
        };

    expect({label: row.cubeLabel, max: row.max, min: row.min}).toEqual({
        label: row.cubeLabel,
        max: expected(maxBy(valid, 'date')?.date),
        min: expected(minBy(valid, 'date')?.date)
    });

    row.children?.forEach(child =>
        expectChoices(
            child,
            leaves.filter(it => it[child.cubeDimension] === child.cubeLabel)
        )
    );
}

// Deterministic random numbers in [0, 1), so that a failure can be reproduced.
function seededRandom(seed: number): () => number {
    return () => {
        seed = (seed * 1664525 + 1013904223) % 4294967296;
        return seed / 4294967296;
    };
}
