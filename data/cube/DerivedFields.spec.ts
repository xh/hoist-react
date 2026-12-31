/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import {
    Aggregator,
    BucketSpec,
    Cube,
    CubeField,
    type CubeFieldSpec,
    KeyedUniqueAggregator,
    type QueryConfig,
    Store,
    type StoreTransaction,
    type View,
    type ViewRowData,
    WeightedAverageAggregator
} from '@xh/hoist/data';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {snapToZero} from '@xh/hoist/utils/js';
import {pick, sortBy} from 'lodash';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * Derived fields in a Cube and its Views. A field with an aggregator derives at each leaf and rolls
 * up, while one without derives on every group row and pivot cell from that row's aggregates. Both
 * must follow their inputs through every update, and be reported as changed - otherwise a grid
 * shows a stale ratio, or keeps a stale sort.
 */
describe('View', () => {
    beforeAll(() => initTestAppAsync());

    describe('derived fields', () => {
        it('sums a derived product, and derives a ratio from each row', () => {
            const view = connectView(createCube(), {includeLeaves: true});

            // Values: 1 = 20, 2 = 60, 3 = 40, 4 = 80. A product of the totals would give A 200.
            expect(rowAt(view, 'A').value).toBe(20 + 60 + 40);
            expect(rowAt(view).value).toBe(200);

            expect(rowAt(view, 'A', '2').bps).toBeCloseTo((6 / 60) * 10000);
            expect(rowAt(view, 'A').bps).toBeCloseTo((9 / 120) * 10000);
            expect(rowAt(view).bps).toBeCloseTo((13 / 200) * 10000);
        });

        it.each([
            ['no aggregator', undefined],
            [`the 'NULL' aggregator`, 'NULL' as const]
        ])('derives at leaves only with %s', (_, aggregator) => {
            const cube = createCube([
                {
                    name: 'side',
                    aggregator,
                    dependsOn: ['qty'],
                    derivedFn: d => (d.qty < 0 ? 'Short' : 'Long')
                }
            ]);
            const view = connectView(cube, {includeLeaves: true});
            expect(rowAt(view, 'A', '1').side).toBe('Long');
            expect(rowAt(view, 'A').side).toBeNull();
        });

        it(`keeps an explicit 'DERIVED' over a default aggregator`, () => {
            const cube = autoDestroy(
                    new Cube({
                        fieldDefaults: {aggregator: 'SUM'},
                        fields: [
                            {name: 'fund', isDimension: true},
                            {name: 'qty'},
                            {name: 'price'},
                            {
                                name: 'pricePerQty',
                                aggregator: 'DERIVED',
                                dependsOn: ['price', 'qty'],
                                derivedFn: d => d.price / d.qty
                            }
                        ],
                        data: TRADES
                    })
                ),
                view = connectView(cube);

            // Fund A: total price 40 over total qty 9 - summing the leaf ratios would give 14.17.
            expect(rowAt(view, 'A').pricePerQty).toBeCloseTo(40 / 9);
        });

        it(`adds the fields a 'DERIVED' field reads to the query`, () => {
            const view = connectView(createCube(), {fields: ['bps']});
            expect(view.fieldNames).toEqual(['bps', 'fund', 'pnl', 'value']);
            expect(rowAt(view, 'A').bps).toBeCloseTo(750);
        });

        it('leaves the inputs of a summed derived field out of the query, yet follows them', async () => {
            const cube = createCube(),
                query = {fields: ['bps']},
                view = connectView(cube, query),
                store = autoDestroy(view.createStore({connect: true}));
            expect(view.fieldNames).toEqual(['bps', 'fund', 'pnl', 'value']);
            expect(rowAt(view, 'A').bps).toBeCloseTo(750);

            await cube.updateDataAsync(tick({id: 1, qty: 4}, 'qty'));
            expectInPlaceUpdate(view, query);
            expect(rowAt(view, 'A').value).toBe(140);
            expect(store.getById(rowAt(view, 'A').id).data.bps).toBeCloseTo((9 / 140) * 10000);
        });

        it('moves a row to its new bucket when only an input to its ratio changes', async () => {
            const cube = createCube([
                    {
                        name: 'vwap',
                        aggregator: 'DERIVED',
                        dependsOn: ['value', 'qty'],
                        derivedFn: d => d.value / d.qty
                    }
                ]),
                view = connectView(cube, {
                    bucketSpecFn: rows =>
                        rows[0].isLeaf
                            ? null
                            : new BucketSpec({
                                  name: 'level',
                                  bucketFn: r => (r.data.vwap > 16 ? 'hi' : 'lo'),
                                  dependentFields: ['vwap']
                              })
                });
            expect(rowAt(view, 'lo', 'A').vwap).toBeCloseTo(120 / 9);

            // Leaf 2 keeps its own VWAP of 20, but now dominates that of its fund.
            await cube.updateDataAsync(tick({id: 2, qty: 300}, 'qty'));
            expect(rowAt(view, 'hi', 'A').vwap).toBeGreaterThan(16);
            expect(rowAt(view, 'lo')).toBeUndefined();
        });

        it('gives current child ratios to an aggregator that opts out of in-place updates', async () => {
            class MaxChildBps extends Aggregator {
                override get dependsOnChildrenOnly() {
                    return false;
                }
                override aggregate(rows) {
                    return Math.max(...rows.map(it => it.data.bps));
                }
            }
            const cube = createCube([{name: 'maxBps', aggregator: new MaxChildBps()}]),
                view = connectView(cube);
            expect(rowAt(view).maxBps).toBeCloseTo(750);

            await cube.updateDataAsync(tick({id: 1, pnl: 50}, 'pnl'));
            expect(rowAt(view).maxBps).toBeCloseTo((58 / 120) * 10000);
        });

        it('uses the functions of a new Cube whose fields have the same names', () => {
            const createCubeWith = derivedFn =>
                    createCube([{name: 'x', aggregator: 'DERIVED', dependsOn: ['pnl'], derivedFn}]),
                view = connectView(createCubeWith(d => d.pnl));
            expect(rowAt(view, 'A').x).toBe(9);

            view.updateQuery({cube: createCubeWith(d => -d.pnl), dimensions: ['fund']});
            expect(rowAt(view, 'A').x).toBe(-9);
        });

        it('updates in place on a tick naming only the inputs, reporting what it changed', async () => {
            const cube = createCube(),
                view = connectView(cube),
                {store, updates} = connectStore(view);

            // Doubles both, so moves the ratio on the group but not on the leaf.
            await cube.updateDataAsync(tick({id: 1, qty: 4, pnl: 2}, 'qty', 'pnl'));

            expectInPlaceUpdate(view);
            expect(rowAt(view, 'A').value).toBe(40 + 60 + 40);
            expect(store.getById(rowAt(view, 'A').id).data.bps).toBeCloseTo((10 / 140) * 10000);
            // A grid keeps its sort if its sort field is not named.
            expect(updates.at(-1).changedFields).toEqual(new Set(['qty', 'pnl', 'value', 'bps']));
        });

        it('filters leaves on a derived field, adding one that a tick moves across it', async () => {
            const cube = createCube(),
                view = connectView(cube, {filter: {field: 'value', op: '>', value: 50}});
            expect(rowAt(view).value).toBe(60 + 80);

            await cube.updateDataAsync(tick({id: 1, price: 40}, 'price'));
            expect(rowAt(view).value).toBe(80 + 60 + 80);
        });

        it('divides by a KeyedUniqueAggregator NAV, counting each fund once', async () => {
            const cube = createCube([
                    {
                        name: 'nav',
                        aggregator: new KeyedUniqueAggregator({
                            keyFields: ['fund'],
                            acrossKeys: 'SUM'
                        })
                    },
                    {
                        name: 'navBps',
                        aggregator: 'DERIVED',
                        dependsOn: ['pnl', 'nav'],
                        derivedFn: d => (d.pnl / d.nav) * 10000
                    }
                ]),
                view = connectView(cube),
                {updates} = connectStore(view);

            // Fund A holds three trades on a NAV of 1000, B one on 3000.
            expect(rowAt(view, 'A')).toMatchObject({nav: 1000, navBps: 90});
            expect(rowAt(view, 'B')).toMatchObject({nav: 3000});
            expect(rowAt(view)).toMatchObject({nav: 4000, navBps: 32.5});

            await cube.updateDataAsync(
                tick(
                    [1, 2, 3].map(id => ({id, nav: 2000})),
                    'nav'
                )
            );
            expectInPlaceUpdate(view);
            expect(rowAt(view)).toMatchObject({nav: 5000, navBps: 26});
            expect(updates.at(-1).changedFields).toEqual(new Set(['nav', 'navBps']));
        });

        it('gives a null ratio, not a huge one, where a snapped denominator nets to zero', async () => {
            const closing = [0.1, 0.2, 0.3].map((qty, i) => trade(i + 1, 'A', 'US', qty, 1, 1)),
                offsetting = [0.1, 0.2, -0.3].map((qty, i) => trade(i + 4, 'B', 'US', qty, 1, 1)),
                cube = createCube(
                    [
                        {
                            name: 'safeBps',
                            aggregator: 'DERIVED',
                            dependsOn: ['pnl', 'value'],
                            derivedFn: d => {
                                const value = snapToZero(d.value);
                                return value ? (d.pnl / value) * 10000 : null;
                            }
                        }
                    ],
                    [...closing, ...offsetting]
                ),
                view = connectView(cube);

            for (const it of closing) await cube.updateDataAsync([{...it, qty: 0}]);

            // The totals keep a remainder, so each ratio relies on the snap.
            for (const fund of ['A', 'B']) {
                expect(rowAt(view, fund).value).not.toBe(0);
                expect(rowAt(view, fund).safeBps).toBeNull();
            }
        });

        it('recomputes on group rows only the derived fields whose inputs changed', async () => {
            const groupCalls = vi.fn(),
                cube = createCube([
                    {
                        name: 'pricePerQty',
                        aggregator: 'DERIVED',
                        dependsOn: ['price', 'qty'],
                        derivedFn: d => {
                            if (d.cubeRowType) groupCalls();
                            return d.price / d.qty;
                        }
                    }
                ]),
                view = connectView(cube);
            groupCalls.mockClear();

            // Before `expectInPlaceUpdate()`, whose fresh query derives on rows of its own.
            await cube.updateDataAsync(tick({id: 1, pnl: 5}, 'pnl'));
            expect(groupCalls).not.toHaveBeenCalled();
            expectInPlaceUpdate(view);

            groupCalls.mockClear();
            await cube.updateDataAsync(tick({id: 1, pnl: 5, qty: 5}, 'qty'));
            expect(groupCalls).toHaveBeenCalled();
            expectInPlaceUpdate(view);
        });

        it('weights an average by a derived field, in place, though it is not queried', async () => {
            const cube = createCube([
                    {
                        name: 'avgPrice',
                        aggregator: new WeightedAverageAggregator('absQty')
                    },
                    {name: 'absQty', dependsOn: ['qty'], derivedFn: d => Math.abs(d.qty)}
                ]),
                query = {fields: ['avgPrice']},
                view = connectView(cube, query),
                {updates} = connectStore(view);

            expect(view.fieldNames).toEqual(['avgPrice', 'fund']);
            expect(rowAt(view, 'A').avgPrice).toBeCloseTo((2 * 10 + 3 * 20 + 4 * 10) / 9);

            // Names neither the average nor its weight - only the input to the weight.
            await cube.updateDataAsync(tick({id: 1, qty: -6}, 'qty'));
            expect(view.diagnostics.update.last.type).toBe('dataOnly');
            expect(rowAt(view, 'A').avgPrice).toBeCloseTo((6 * 10 + 3 * 20 + 4 * 10) / 13);
            expect(updates.at(-1).changedFields).toEqual(new Set(['avgPrice']));
        });

        it('refreshes rows and cells derived from an EXTERNAL value, and reports them', async () => {
            const cube = createCube([
                    {name: 'var95', aggregator: 'EXTERNAL'},
                    {
                        name: 'varPerPnl',
                        aggregator: 'DERIVED',
                        dependsOn: ['var95', 'pnl'],
                        derivedFn: d => (d.var95 != null ? d.var95 / d.pnl : null)
                    }
                ]),
                view = connectView(cube, {
                    pivot: {dimensions: ['region'], measures: ['varPerPnl']}
                }),
                {updates} = connectStore(view);
            expect(rowAt(view, 'A')).toMatchObject({varPerPnl: null, 'US>>varPerPnl': null});

            await cube.updateExternalAggregatesAsync([
                {dims: {fund: 'A'}, values: {var95: 45}},
                {dims: {fund: 'A', region: 'US'}, values: {var95: 14}}
            ]);
            expect(rowAt(view, 'A')).toMatchObject({varPerPnl: 5, 'US>>varPerPnl': 2});
            expect(updates.at(-1).changedFields).toEqual(
                new Set(['var95', 'varPerPnl', 'US>>varPerPnl'])
            );
        });

        it('rejects a connected store that would derive group values again', () => {
            const store = autoDestroy(
                new Store({fields: ['qty', {name: 'x', dependsOn: ['qty'], derivedFn: d => d.qty}]})
            );
            expect(() => connectView(createCube()).setStores(store)).toThrow(
                'must set `projectionOnly: true`'
            );
        });

        it.each<[string, CubeFieldSpec, string]>([
            [
                `aggregator 'DERIVED' without a derivedFn`,
                {name: 'x', aggregator: 'DERIVED'},
                `'DERIVED' without a 'derivedFn'`
            ],
            [
                'a dimension',
                {name: 'x', isDimension: true, dependsOn: [], derivedFn: () => 1},
                'both derived and a dimension'
            ],
            [
                'canAggregateFn on a field derived on group rows',
                {
                    name: 'x',
                    aggregator: 'DERIVED',
                    canAggregateFn: () => true,
                    dependsOn: [],
                    derivedFn: () => 1
                },
                `'canAggregateFn' does not apply`
            ]
        ])('rejects %s at construction', (_, spec, message) => {
            expect(() => new CubeField(spec)).toThrow(message);
        });
    });

    describe('derived pivot measures', () => {
        const pivot = {dimensions: ['region'], measures: ['bps']};

        it('derives each cell from its own aggregates, for inputs that are not measures', () => {
            const view = connectView(createCube(), {pivot}),
                {cellFields} = view.result;
            expect(cellFields.map(it => it.name)).toEqual(['bps', 'EU>>bps', 'US>>bps']);

            expect(rowAt(view, 'A').bps).toBeCloseTo((9 / 120) * 10000);
            expect(rowAt(view, 'A')['US>>bps']).toBeCloseTo((7 / 80) * 10000);
            expect(rowAt(view, 'A')['EU>>bps']).toBeCloseTo((2 / 40) * 10000);
            expect(rowAt(view, 'B')['US>>bps']).toBeNull();
        });

        it('derives cells for a measure that a query change brings in', () => {
            const view = connectView(createCube(), {pivot: {...pivot, measures: ['pnl']}});
            view.updateQuery({pivot});
            expect(rowAt(view, 'A')['US>>bps']).toBeCloseTo((7 / 80) * 10000);
        });

        it('offers derived ratios as Cube measures, but not fields null on group rows', () => {
            const cube = createCube([
                {name: 'side', aggregator: 'NULL', dependsOn: ['qty'], derivedFn: d => d.qty > 0}
            ]);
            expect(cube.measures.map(it => it.name).sort()).toEqual([
                'bps',
                'pnl',
                'price',
                'qty',
                'value'
            ]);
            expect(() =>
                connectView(cube, {pivot: {dimensions: ['region'], measures: ['side']}})
            ).toThrow('must specify an aggregator');
        });

        it('ticks cells in place and reports them', async () => {
            const query = {pivot, includeLeaves: true},
                cube = createCube(),
                view = connectView(cube, query),
                {updates} = connectStore(view);

            await cube.updateDataAsync(tick({id: 1, price: 40}, 'price'));

            expectInPlaceUpdate(view, query);
            expect(rowAt(view, 'A')['US>>bps']).toBeCloseTo((7 / 140) * 10000);
            expect(updates.at(-1).changedFields).toEqual(
                new Set(['price', 'value', 'bps', 'US>>bps'])
            );
        });

        it('gives a cell the dimension values of its row and path, as a group row has', () => {
            // Region and fund share the value 'A', so a change of pivot reuses the cell for it.
            const cube = createCube(
                    [
                        {
                            name: 'label',
                            aggregator: 'DERIVED',
                            dependsOn: ['fund', 'region'],
                            derivedFn: d => `${d.fund}/${d.region}`
                        }
                    ],
                    [trade(1, 'A', 'US', 1, 1, 1), trade(2, 'B', 'A', 1, 1, 1)]
                ),
                view = connectView(cube, {pivot: {dimensions: ['region'], measures: ['label']}});
            expect(rowAt(view, 'B').label).toBe('B/null');
            expect(rowAt(view, 'B')['A>>label']).toBe('B/A');
            expect(rowAt(view)['A>>label']).toBe('null/A');

            view.updateQuery({pivot: {dimensions: ['fund'], measures: ['label']}});
            expect(rowAt(view)['A>>label']).toBe('A/null');
        });
    });
});

//------------------
// Test data
//------------------
const QUERY: QueryConfig = {
    dimensions: ['fund'],
    includeRoot: true,
    omitRedundantNodes: false
};

/** Two funds and two regions. Fund B has no US trades. */
const TRADES = [
    trade(1, 'A', 'US', 2, 10, 1),
    trade(2, 'A', 'US', 3, 20, 6),
    trade(3, 'A', 'EU', 4, 10, 2),
    trade(4, 'B', 'EU', 4, 20, 4)
];

function trade(
    id: number,
    fund: string,
    region: string,
    qty: number,
    price: number,
    pnl: number
): PlainObject {
    return {id, fund, region, qty, price, pnl, avgPrice: price, nav: fund === 'A' ? 1000 : 3000};
}

/** An update that changes the given values on rows of TRADES, naming only the given fields. */
function tick(changes: PlainObject | PlainObject[], ...names: string[]): StoreTransaction {
    const update = [changes].flat().map(it => ({...TRADES.find(t => t.id === it.id), ...it}));
    return {update, changedFields: new Set(names)};
}

function createCube(extraFields: CubeFieldSpec[] = [], data: PlainObject[] = TRADES): Cube {
    return autoDestroy(
        new Cube({
            fields: [
                {name: 'fund', isDimension: true},
                {name: 'region', isDimension: true},
                {name: 'qty', aggregator: 'SUM'},
                {name: 'price', aggregator: 'SUM'},
                {name: 'pnl', aggregator: 'SUM'},
                {
                    name: 'value',
                    aggregator: 'SUM',
                    dependsOn: ['qty', 'price'],
                    derivedFn: d => d.qty * d.price
                },
                {
                    name: 'bps',
                    aggregator: 'DERIVED',
                    dependsOn: ['pnl', 'value'],
                    derivedFn: d => (d.value ? (d.pnl / d.value) * 10000 : null)
                },
                ...extraFields
            ],
            data
        })
    );
}

function connectView(cube: Cube, query: Partial<QueryConfig> = {}): View {
    return autoDestroy(cube.createView({query: {...QUERY, ...query}, connect: true}));
}

/** Connect a Store to a View, recording each incremental update it receives. */
function connectStore(view: View): {store: Store; updates: StoreTransaction[]} {
    const store = autoDestroy(
            new Store({fields: view.fieldNames.map(name => ({name})), projectionOnly: true})
        ),
        updates: StoreTransaction[] = [],
        updateData = store.updateData.bind(store);
    view.setStores(store);
    vi.spyOn(store, 'updateData').mockImplementation((t: StoreTransaction) => {
        updates.push(t);
        return updateData(t);
    });
    return {store, updates};
}

function autoDestroy<T extends {destroy(): void}>(obj: T): T {
    onTestFinished(() => obj.destroy());
    return obj;
}

/** The row at a path of dimension labels below the grand total - the total itself if none. */
function rowAt(view: View, ...labels: string[]): ViewRowData {
    let [row] = view.result.rows;
    for (const label of labels) row = row?.children?.find(it => it.cubeLabel === label);
    return row;
}

/** Assert the View applied its last update in place, leaving the rows a fresh query would give. */
function expectInPlaceUpdate(view: View, query: Partial<QueryConfig> = {}) {
    // ViewDiagnostics is @internal - read only the path taken.
    expect(view.diagnostics.update.last.type).toBe('dataOnly');

    const names = [...view.fieldNames, ...view.result.cellFields.map(it => it.name)];
    expect(normalizeRows(view.result.rows, names)).toEqual(
        normalizeRows(view.cube.executeQuery({...QUERY, ...query}), names)
    );
}

function normalizeRows(rows: ViewRowData[], names: string[]): PlainObject[] {
    if (!rows) return null;
    return sortBy(rows, 'id').map(row => ({
        ...pick(row, ['id', 'cubeRowType', 'cubeLabel', ...names]),
        children: normalizeRows(row.children, names)
    }));
}
