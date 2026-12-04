/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import {
    Cube,
    type QueryConfig,
    type View,
    type ViewRowData,
    WeightedAverageAggregator
} from '@xh/hoist/data';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * Query `sortBy` and `limit`: the order of each parent's rows, and the top N kept under each.
 * Charts and lists read `View.result.rows` in this order, and a cut decides which rows they show.
 */
describe('View sortBy and limit', () => {
    beforeAll(() => initTestAppAsync());

    describe('sortBy', () => {
        it('orders the rows under every parent, and the top-level rows', () => {
            const view = createView({dimensions: ['region', 'sector'], sortBy: 'qty|desc'});

            expect(labels(view.result.rows)).toEqual(['EU', 'US', 'Asia']);
            expect(labels(rowAt(view, 'US').children)).toEqual(['Energy', 'Tech', 'Finance']);
        });

        it('sorts by the value of a dimension', () => {
            const view = createView({dimensions: ['region', 'sector'], sortBy: 'region'});

            expect(labels(view.result.rows)).toEqual(['Asia', 'EU', 'US']);
        });

        it('breaks ties with later sorters, and keeps grouping order for a full tie', () => {
            // Region rows carry no sector, so the first sorter ties them all.
            const view = createView({
                dimensions: ['region', 'sector'],
                sortBy: ['sector', 'qty|desc']
            });
            expect(labels(view.result.rows)).toEqual(['EU', 'US', 'Asia']);
            expect(labels(rowAt(view, 'US').children)).toEqual(['Energy', 'Finance', 'Tech']);

            const unsorted = createView({dimensions: ['region'], sortBy: 'sector'});
            expect(labels(unsorted.result.rows)).toEqual(['US', 'EU', 'Asia']);
        });

        it('sorts by absolute value with abs', () => {
            const cube = createCube([
                    trade(1, 'US', 'Tech', 50),
                    trade(2, 'US', 'Energy', -300),
                    trade(3, 'US', 'Finance', 200)
                ]),
                view = createView({dimensions: ['sector'], sortBy: 'qty|desc|abs'}, cube);

            expect(labels(view.result.rows)).toEqual(['Energy', 'Finance', 'Tech']);
        });

        // A grid puts nulls first in ascending order, but a bottom N must not keep rows with no value.
        it.each([
            ['qty', ['Tech', 'Finance']],
            ['qty|desc', ['Finance', 'Tech']]
        ])('puts rows with a null value last, and cuts them first, for %s', (sortBy, kept) => {
            const cube = createCube([
                    trade(1, 'US', 'Tech', 50),
                    trade(2, 'US', 'Energy', null),
                    trade(3, 'US', 'Finance', 200)
                ]),
                query: QueryConfig = {dimensions: ['sector'], sortBy};

            expect(labels(createView(query, cube).result.rows)).toEqual([...kept, 'Energy']);
            expect(labels(createView({...query, limit: {sector: 2}}, cube).result.rows)).toEqual(
                kept
            );
        });

        it('orders leaves too', () => {
            const view = createView({
                dimensions: ['region'],
                includeLeaves: true,
                sortBy: 'qty'
            });

            expect(rowAt(view, 'US').children.map(it => it.qty)).toEqual([50, 75, 100, 200]);
        });
    });

    describe('limit', () => {
        it('keeps the top rows of a dimension under each parent', () => {
            const view = createView({
                dimensions: ['region', 'sector'],
                sortBy: 'qty|desc',
                limit: {sector: 1}
            });

            expect(labels(view.result.rows)).toEqual(['EU', 'US', 'Asia']);
            expect(view.result.rows.map(it => labels(it.children))).toEqual([
                ['Energy'],
                ['Energy'],
                ['Finance']
            ]);
        });

        it('cuts the top-level rows, and the rows under a grand total', () => {
            const query: QueryConfig = {
                dimensions: ['region', 'sector'],
                sortBy: 'qty|desc',
                limit: {region: 2}
            };
            expect(labels(createView(query).result.rows)).toEqual(['EU', 'US']);

            const [root] = createView({...query, includeRoot: true}).result.rows;
            expect(labels(root.children)).toEqual(['EU', 'US']);
        });

        it('keeps counting cut rows in the aggregates of their parents', () => {
            const view = createView({
                    dimensions: ['region', 'sector'],
                    includeRoot: true,
                    sortBy: 'qty|desc',
                    limit: {region: 1, sector: 1}
                }),
                [root] = view.result.rows;

            expect(root.qty).toBe(1115);
            expect(root.children[0]).toMatchObject({cubeLabel: 'EU', qty: 500});
        });

        it('ignores a limit on a dimension the query does not group by', () => {
            const view = createView({dimensions: ['region'], sortBy: 'qty', limit: {sector: 1}});

            expect(labels(view.result.rows)).toEqual(['Asia', 'US', 'EU']);
        });

        it('throws for a limit with no sortBy, rather than keeping rows in grouping order', () => {
            expect(() => createView({dimensions: ['region'], limit: {region: 1}})).toThrow(
                'sortBy'
            );
        });
    });

    describe('updates', () => {
        it('re-sorts and re-cuts when updateQuery changes sortBy or limit', () => {
            const view = createView({dimensions: ['region'], sortBy: 'qty|desc'}),
                {result} = view;

            view.updateQuery({sortBy: 'qty|desc'});
            expect(view.result).toBe(result);

            view.updateQuery({sortBy: 'qty'});
            expect(labels(view.result.rows)).toEqual(['Asia', 'US', 'EU']);

            view.updateQuery({limit: {region: 1}});
            expect(labels(view.result.rows)).toEqual(['Asia']);
        });

        it('rebuilds when a value change moves a row into or out of the top N', async () => {
            const query: QueryConfig = {
                    dimensions: ['region', 'sector'],
                    sortBy: 'qty|desc',
                    limit: {sector: 1}
                },
                cube = createCube(),
                view = createView(query, cube, true);

            // US Tech rises from 150 to 250, past US Energy at 200.
            await cube.updateDataAsync([trade(1, 'US', 'Tech', 200, 190, 'AAPL')]);

            expect(view.diagnostics.update.last.type).toBe('fullUpdate');
            expect(labels(rowAt(view, 'US').children)).toEqual(['Tech']);
            expect(rowAt(view, 'US').qty).toBe(525);
            expectMatchesFresh(view, query);
        });

        it('rebuilds when a change to an aggregator input reorders rows', async () => {
            const cube = autoDestroy(
                    new Cube({
                        fields: [
                            {name: 'region', isDimension: true},
                            {name: 'qty', type: 'int', aggregator: 'SUM'},
                            {
                                name: 'price',
                                type: 'number',
                                aggregator: new WeightedAverageAggregator('qty')
                            }
                        ],
                        data: [
                            {id: 1, region: 'US', qty: 1, price: 100},
                            {id: 2, region: 'US', qty: 1, price: 10},
                            {id: 3, region: 'EU', qty: 1, price: 50}
                        ]
                    })
                ),
                query: QueryConfig = {dimensions: ['region'], sortBy: 'price|desc'},
                view = createView(query, cube, true);
            expect(labels(view.result.rows)).toEqual(['US', 'EU']);

            // Only the weight changes: US falls from 55 to 19.
            await cube.updateDataAsync([{id: 2, region: 'US', qty: 9, price: 10}]);

            expect(labels(view.result.rows)).toEqual(['EU', 'US']);
        });

        it('stays incremental for a change to a field it does not sort on', async () => {
            const query: QueryConfig = {dimensions: ['region'], sortBy: 'qty|desc'},
                cube = createCube(),
                view = createView(query, cube, true);

            await cube.updateDataAsync([trade(1, 'US', 'Tech', 100, 999, 'AAPL')]);

            expect(view.diagnostics.update.last.type).toBe('dataOnly');
            expectMatchesFresh(view, query);
        });
    });
});

//------------------
// Helpers
//------------------
const TRADES = [
    trade(1, 'US', 'Tech', 100, 190, 'AAPL'),
    trade(2, 'US', 'Tech', 50, 410, 'MSFT'),
    trade(3, 'US', 'Energy', 200, 110, 'XOM'),
    trade(4, 'US', 'Finance', 75, 200, 'JPM'),
    trade(5, 'EU', 'Tech', 80, 180, 'SAP'),
    trade(6, 'EU', 'Energy', 120, 30, 'SHEL'),
    trade(7, 'EU', 'Energy', 300, 6, 'BP'),
    trade(8, 'Asia', 'Tech', 60, 90, 'SONY'),
    trade(9, 'Asia', 'Finance', 40, 60, 'HSBC'),
    trade(10, 'Asia', 'Finance', 90, 10, 'MUFG')
];

function trade(
    id: number,
    region: string,
    sector: string,
    qty: number,
    price: number = 100,
    symbol: string = `S${id}`
): PlainObject {
    return {id, region, sector, symbol, qty, price};
}

function createCube(data: PlainObject[] = TRADES): Cube {
    return autoDestroy(
        new Cube({
            fields: [
                {name: 'region', isDimension: true},
                {name: 'sector', isDimension: true},
                {name: 'symbol', isDimension: true},
                {name: 'qty', type: 'int', aggregator: 'SUM'},
                {name: 'price', type: 'int', aggregator: 'AVG'}
            ],
            data
        })
    );
}

function createView(query: QueryConfig, cube: Cube = createCube(), connect = false): View {
    return autoDestroy(cube.createView({query, connect}));
}

function autoDestroy<T extends {destroy(): void}>(obj: T): T {
    onTestFinished(() => obj.destroy());
    return obj;
}

function labels(rows: ViewRowData[]): string[] {
    return rows.map(it => it.cubeLabel);
}

function rowAt(view: View, label: string): ViewRowData {
    return view.result.rows.find(it => it.cubeLabel === label);
}

/** Assert a View's rows, in order, equal those of a View built from scratch for the same query. */
function expectMatchesFresh(view: View, query: QueryConfig) {
    const fresh = createView(query, view.cube);
    expect(project(view.result.rows)).toEqual(project(fresh.result.rows));
}

function project(rows: ViewRowData[]): PlainObject[] {
    return rows?.map(({id, qty, price, children}) => ({
        id,
        qty,
        price,
        children: project(children)
    }));
}
