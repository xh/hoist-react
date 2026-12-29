/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import {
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
import {pick, sortBy} from 'lodash';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * Derived fields in a Cube and its Views. A field with an aggregator derives at each leaf and rolls
 * up, while one without derives on every row from that row's aggregates. Group values and pivot
 * cells must follow their inputs through every incremental path, and be reported as changed -
 * otherwise a grid shows a stale ratio, or keeps a stale sort. In-place updates are checked
 * against a fresh query, the reference for every incremental path.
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

        it('derives a product from group totals if given no aggregator', () => {
            // Documented pitfall - total qty times total price. A product needs `SUM`.
            const cube = createCube(TRADES, [
                {name: 'badValue', dependsOn: ['qty', 'price'], derivedFn: d => d.qty * d.price}
            ]);
            expect(rowAt(connectView(cube), 'A').badValue).toBe(9 * 40);
        });

        it('derives a field from another derived field at every level', () => {
            const cube = createCube(TRADES, [
                {name: 'pct', dependsOn: ['bps'], derivedFn: d => d.bps / 100}
            ]);
            const view = connectView(cube, {includeLeaves: true, fields: ['pct']});
            expect(rowAt(view, 'A').pct).toBeCloseTo(7.5);
            expect(rowAt(view, 'A', '2').pct).toBeCloseTo(10);
        });

        it(`derives at leaves only with the 'NULL' aggregator`, () => {
            const cube = createCube(TRADES, [
                {
                    name: 'side',
                    aggregator: 'NULL',
                    dependsOn: ['qty'],
                    derivedFn: d => (d.qty < 0 ? 'Short' : 'Long')
                }
            ]);
            const view = connectView(cube, {includeLeaves: true});
            expect(rowAt(view, 'A', '1').side).toBe('Long');
            expect(rowAt(view, 'A').side).toBeNull();
        });

        it('passes null and zero denominators to the function', () => {
            const cube = createCube([
                trade(1, 'A', 'US', 0, 10, 5),
                trade(2, 'B', 'US', null, null, 5),
                trade(3, 'C', 'US', 1, 10, null)
            ]);
            const view = connectView(cube);
            expect(rowAt(view, 'A')).toMatchObject({value: 0, bps: null});
            expect(rowAt(view, 'B')).toMatchObject({value: null, bps: null});
            expect(rowAt(view, 'C')).toMatchObject({value: 10, bps: 0});
        });

        it('adds the fields a derived field reads to the query, transitively', () => {
            const view = connectView(createCube(), {fields: ['bps']});
            expect(view.fieldNames).toEqual(['bps', 'fund', 'pnl', 'price', 'qty', 'value']);
            expect(rowAt(view, 'A').bps).toBeCloseTo(750);
        });

        it('uses the functions of a new Cube whose fields have the same names', () => {
            const cube = createCube(),
                other = createCube(TRADES, [], {bpsScale: 100}),
                view = connectView(cube);
            view.updateQuery({cube: other});
            expect(rowAt(view, 'A').bps).toBeCloseTo(7.5);
        });

        it.each<[string, CubeFieldSpec, string]>([
            [
                'a dimension',
                {name: 'x', isDimension: true, dependsOn: [], derivedFn: () => 1},
                'both derived and a dimension'
            ],
            [
                'canAggregateFn on a field derived on group rows',
                {name: 'x', canAggregateFn: () => true, dependsOn: [], derivedFn: () => 1},
                `'canAggregateFn' does not apply`
            ]
        ])('rejects %s at construction', (_, spec, message) => {
            expect(() => new CubeField(spec)).toThrow(message);
        });
    });

    describe('derived fields on connected stores', () => {
        const fields = [
            'qty',
            'price',
            {name: 'value', dependsOn: ['qty', 'price'], derivedFn: d => d.qty * d.price}
        ];

        it('publishes its own values to a projectionOnly store sharing the field specs', () => {
            const view = connectView(createCube()),
                store = autoDestroy(new Store({fields, projectionOnly: true}));
            view.setStores(store);
            // The product of the totals is 360.
            expect(store.getById(rowAt(view, 'A').id).data.value).toBe(120);
        });

        it('rejects a store that would derive group values again', () => {
            const view = connectView(createCube()),
                store = autoDestroy(new Store({fields}));
            expect(() => view.setStores(store)).toThrow('must set `projectionOnly: true`');
        });

        it('publishes derived values to a store that parses plain fields', () => {
            const view = connectView(createCube()),
                store = autoDestroy(
                    new Store({
                        fields: ['value', 'double'],
                        processRawData: raw => ({...raw, value: raw.value, double: raw.value * 2})
                    })
                );
            view.setStores(store);
            expect(store.getById(rowAt(view, 'A').id).data).toMatchObject({
                value: 120,
                double: 240
            });
        });
    });

    describe('derived fields on updates', () => {
        it.each([
            ['hidden', false],
            ['exposed', true]
        ])(
            'updates in place on a tick naming only an input, with %s leaves',
            async (_, includeLeaves) => {
                const query = {includeLeaves},
                    cube = createCube(),
                    view = connectView(cube, query),
                    {store, updates} = connectStore(view);

                await cube.updateDataAsync(tick({id: 1, price: 40}, 'price'));

                expectInPlaceUpdate(view, query);
                expect(rowAt(view, 'A').value).toBe(80 + 60 + 40);
                expect(store.getById(rowAt(view, 'A').id).data.bps).toBeCloseTo(500);

                // A grid keeps its sort if its sort field is not named - so each must be, but no
                // field that did not move.
                const names = updates.at(-1).changedFields;
                expect(names).toEqual(new Set(['price', 'value', 'bps']));
            }
        );

        it('does not report derived fields whose inputs did not move', async () => {
            const cube = createCube(),
                view = connectView(cube),
                {updates} = connectStore(view);

            await cube.updateDataAsync(tick({id: 1, pnl: 7}, 'pnl'));
            expectInPlaceUpdate(view);
            expect(updates.at(-1).changedFields).toEqual(new Set(['pnl', 'bps']));
        });

        it('updates in place on edits through modifyRecordsAsync()', async () => {
            const cube = createCube(),
                view = connectView(cube);

            await cube.modifyRecordsAsync({id: 1, qty: 10});
            expectInPlaceUpdate(view);
            expect(rowAt(view, 'A').value).toBe(100 + 60 + 40);

            await expect(cube.modifyRecordsAsync({id: 1, value: 5})).rejects.toThrow('read-only');
        });

        it('filters leaves on a derived field, regrouping as ticks move them across it', async () => {
            const query: Partial<QueryConfig> = {filter: {field: 'value', op: '>', value: 50}},
                cube = createCube(),
                view = connectView(cube, query);
            expect(rowAt(view).value).toBe(60 + 80);

            await cube.updateDataAsync(tick({id: 1, price: 40}, 'price'));
            expectMatchesFresh(view, query);
            expect(rowAt(view).value).toBe(80 + 60 + 80);

            await cube.updateDataAsync(tick({id: 1, price: 50}, 'price'));
            expectInPlaceUpdate(view, query);
        });

        it('keeps reused rows current across query changes and full rebuilds', async () => {
            const cube = createCube(),
                view = connectView(cube);

            await cube.updateDataAsync({add: [trade(5, 'A', 'EU', 1, 100, 1)]});
            expectMatchesFresh(view);

            view.updateQuery({dimensions: ['region', 'fund']});
            expectMatchesFresh(view, {dimensions: ['region', 'fund']});
        });
    });

    describe('derived fields with other aggregators', () => {
        it('divides by a KeyedUniqueAggregator NAV, counting each fund once', async () => {
            const cube = createCube(TRADES, NAV_FIELDS),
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

        it('weights an average by a derived field, in place, though it is not queried', async () => {
            const cube = createCube(TRADES, [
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

        it('refreshes fields derived from an EXTERNAL value, and reports them', async () => {
            const cube = createCube(TRADES, VAR_FIELDS);
            await cube.loadExternalAggregatesAsync(varEntries(10, 20));

            const view = connectView(cube),
                {store, updates} = connectStore(view);
            expect(rowAt(view, 'A').varPerPnl).toBeCloseTo(10 / 9);

            await cube.updateExternalAggregatesAsync([{dims: {fund: 'A'}, values: {var95: 45}}]);
            const row = rowAt(view, 'A');
            expect(row.varPerPnl).toBe(5);
            expect(store.getById(row.id).data.varPerPnl).toBe(5);
            expect(updates.at(-1).changedFields).toEqual(new Set(['var95', 'varPerPnl']));

            await cube.updateDataAsync(tick({id: 1, pnl: 3}, 'pnl'));
            expectInPlaceUpdate(view);
            expect(rowAt(view, 'A').varPerPnl).toBeCloseTo(45 / 11);
        });
    });

    describe('derived pivot measures', () => {
        const pivot = {dimensions: ['region'], measures: ['bps']};

        it('derives each cell from its own aggregates, for inputs that are not measures', () => {
            const view = connectView(createCube(), {pivot});

            expect(view.result.cellFields.map(it => it.name)).toEqual([
                'bps',
                'EU>>bps',
                'US>>bps'
            ]);
            expect(rowAt(view, 'A')['US>>bps']).toBeCloseTo((7 / 80) * 10000);
            expect(rowAt(view, 'A')['EU>>bps']).toBeCloseTo((2 / 40) * 10000);
            expect(rowAt(view)['US>>bps']).toBeCloseTo((7 / 80) * 10000);
            expect(rowAt(view, 'B')['US>>bps']).toBeNull();
            expect(rowAt(view, 'A').bps).toBeCloseTo(750);
        });

        it('offers derived ratios as Cube measures, but not fields null on group rows', () => {
            const cube = createCube(TRADES, [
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

        it.each([
            ['hidden', false],
            ['exposed', true]
        ])('ticks cells in place and reports them, with %s leaves', async (_, includeLeaves) => {
            const query = {pivot, includeLeaves},
                cube = createCube(),
                view = connectView(cube, query),
                {store, updates} = connectStore(view);

            await cube.updateDataAsync(tick({id: 1, price: 40}, 'price'));
            expectInPlaceUpdate(view, query);
            const row = rowAt(view, 'A');
            expect(row['US>>bps']).toBeCloseTo((7 / 140) * 10000);
            expect(store.getById(row.id).data['US>>bps']).toBe(row['US>>bps']);
            expect(updates.at(-1).changedFields).toEqual(
                new Set(['price', 'value', 'bps', 'US>>bps'])
            );
        });

        it('gives an exposed leaf its own value in the cells it belongs to', () => {
            const view = connectView(createCube(), {pivot, includeLeaves: true}),
                leaf = rowAt(view, 'A', '2');
            expect(leaf['US>>bps']).toBeCloseTo(1000);
            expect(leaf['EU>>bps']).toBeNull();
        });

        it('counts each NAV once per cell, and derives cells at every pivot depth', async () => {
            const query: Partial<QueryConfig> = {
                    pivot: {dimensions: ['region', 'fund'], measures: ['navBps', 'bps']}
                },
                cube = createCube(TRADES, NAV_FIELDS),
                view = connectView(cube, query);

            expect(rowAt(view)['US>>navBps']).toBeCloseTo((7 / 1000) * 10000);
            expect(rowAt(view)['EU>>navBps']).toBeCloseTo((6 / 4000) * 10000);
            expect(rowAt(view)['EU>>B>>navBps']).toBeCloseTo((4 / 3000) * 10000);

            await cube.updateDataAsync(tick({id: 4, pnl: 8}, 'pnl'));
            expectInPlaceUpdate(view, query);
            await cube.updateDataAsync({add: [trade(5, 'B', 'US', 1, 100, 1)]});
            expectMatchesFresh(view, query);
        });

        it('refreshes cells derived from an EXTERNAL value, and reports them', async () => {
            const cube = createCube(TRADES, VAR_FIELDS);
            await cube.loadExternalAggregatesAsync(varEntries(10, 20));
            const view = connectView(cube, {
                    pivot: {dimensions: ['region'], measures: ['varPerPnl']}
                }),
                {updates} = connectStore(view);
            expect(rowAt(view, 'A')['US>>varPerPnl']).toBeNull();

            await cube.updateExternalAggregatesAsync([
                {dims: {fund: 'A', region: 'US'}, values: {var95: 14}}
            ]);
            expect(rowAt(view, 'A')['US>>varPerPnl']).toBe(2);
            expect(updates.at(-1).changedFields).toContain('US>>varPerPnl');
        });

        it('gives a cell the dimension values of its row and path, as a group row has', () => {
            const cube = createCube(TRADES, [
                    {
                        name: 'label',
                        dependsOn: ['fund', 'region', 'pnl'],
                        derivedFn: d => `${d.fund}/${d.region}/${d.pnl}`
                    }
                ]),
                view = connectView(cube, {
                    pivot: {dimensions: ['region'], measures: ['label']}
                });
            expect(rowAt(view, 'A').label).toBe('A/null/9');
            expect(rowAt(view, 'A')['US>>label']).toBe('A/US/7');

            // The same rows, cells and path keys, reached through a different pivot dimension.
            view.updateQuery({pivot: {dimensions: ['fund'], measures: ['label']}});
            expect(rowAt(view)['A>>label']).toBe('A/null/9');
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

const NAV_FIELDS: CubeFieldSpec[] = [
    {
        name: 'nav',
        aggregator: new KeyedUniqueAggregator({keyFields: ['fund'], acrossKeys: 'SUM'})
    },
    {
        name: 'navBps',
        dependsOn: ['pnl', 'nav'],
        derivedFn: d => (d.nav ? (d.pnl / d.nav) * 10000 : null)
    }
];

const VAR_FIELDS: CubeFieldSpec[] = [
    {name: 'var95', aggregator: 'EXTERNAL'},
    {
        name: 'varPerPnl',
        dependsOn: ['var95', 'pnl'],
        derivedFn: d => (d.var95 != null && d.pnl ? d.var95 / d.pnl : null)
    }
];

function varEntries(fundA: number, fundB: number) {
    return [
        {dims: {}, values: {var95: fundA + fundB}},
        {dims: {fund: 'A'}, values: {var95: fundA}},
        {dims: {fund: 'B'}, values: {var95: fundB}}
    ];
}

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

function createCube(
    data: PlainObject[] = TRADES,
    extraFields: CubeFieldSpec[] = [],
    {bpsScale = 10000} = {}
): Cube {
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
                    derivedFn: d => (d.qty == null || d.price == null ? null : d.qty * d.price)
                },
                {
                    name: 'bps',
                    dependsOn: ['pnl', 'value'],
                    derivedFn: d => (d.value ? (d.pnl / d.value) * bpsScale : null)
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

/** Assert the View's rows, cells included, equal those of a fresh query of the same Cube. */
function expectMatchesFresh(view: View, query: Partial<QueryConfig> = {}) {
    const names = [...view.fieldNames, ...view.result.cellFields.map(it => it.name)];
    expect(normalizeRows(view.result.rows, names)).toEqual(
        normalizeRows(view.cube.executeQuery({...QUERY, ...query}), names)
    );
}

/** Assert the View applied its last update in place, and that its rows match a fresh query. */
function expectInPlaceUpdate(view: View, query: Partial<QueryConfig> = {}) {
    // ViewDiagnostics is @internal - read only the path taken.
    expect(view.diagnostics.update.last.type).toBe('dataOnly');
    expectMatchesFresh(view, query);
}

function normalizeRows(rows: ViewRowData[], names: string[]): PlainObject[] {
    if (!rows) return null;
    return sortBy(rows, 'id').map(row => ({
        ...pick(row, ['id', 'cubeRowType', 'cubeLabel', ...names]),
        children: normalizeRows(row.children, names)
    }));
}
