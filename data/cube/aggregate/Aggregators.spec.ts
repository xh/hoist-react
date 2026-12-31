/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import {
    type AggregationContext,
    Aggregator,
    type AggregatorToken,
    BucketSpec,
    CompoundFilter,
    Cube,
    type CubeFieldSpec,
    FieldFilter,
    type QueryConfig,
    SumAggregator,
    SumIfSameAggregator,
    type View,
    type ViewRow,
    type ViewRowData,
    WeightedAverageAggregator as BuiltInWeightedAverage
} from '@xh/hoist/data';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {isArray, pick, sortBy, sumBy} from 'lodash';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * How built-in and custom aggregators roll leaf values up the rows of a Cube View. Apps show these
 * values as group and grand totals, where null handling decides between a blank and a misleading
 * zero. Apps also write their own aggregators - weighted averages, percent of total - against the
 * subclass contract tested here.
 */
describe('Aggregator', () => {
    beforeAll(() => initTestAppAsync());

    describe('built-in', () => {
        it('SUM totals non-null values, and is null where there are none', () => {
            expect(aggregateValues('SUM')).toMatchObject({
                'US/Tech': 10,
                US: 14,
                EU: null,
                Total: 23
            });
        });

        it('SUM_STRICT is null where any value beneath is null', () => {
            expect(aggregateValues('SUM_STRICT')).toMatchObject({
                'Asia/Tech': 3,
                Asia: 9,
                'US/Tech': null,
                US: null,
                Total: null
            });
        });

        it('AVG averages non-null values over all leaves beneath, not over child averages', () => {
            expect(aggregateValues('AVG')).toMatchObject({
                'US/Tech': 10,
                US: 7,
                EU: null,
                Asia: 3,
                Total: 4.6
            });
        });

        it('AVG_STRICT is null where any value beneath is null', () => {
            expect(aggregateValues('AVG_STRICT')).toMatchObject({
                'Asia/Tech': 1.5,
                Asia: 3,
                'US/Tech': null,
                US: null,
                Total: null
            });
        });

        it('MIN and MAX ignore null values', () => {
            expect(aggregateValues('MIN')).toMatchObject({
                'US/Tech': 10,
                US: 4,
                EU: null,
                Total: 1
            });
            expect(aggregateValues('MAX')).toMatchObject({US: 10, EU: null, Asia: 6, Total: 10});
        });

        it('MEDIAN takes the median of non-null values over all leaves, not of child medians', () => {
            // Medians of child medians would give Asia 3.75 and Total 5.375.
            expect(aggregateValues('MEDIAN')).toMatchObject({
                'US/Tech': 10,
                US: 7,
                EU: null,
                'Asia/Tech': 1.5,
                Asia: 2,
                Total: 4
            });
        });

        it('LEAF_COUNT counts the leaves beneath a row, CHILD_COUNT its direct children', () => {
            expect(aggregateValues('LEAF_COUNT')).toMatchObject({US: 3, EU: 2, Total: 8});
            expect(aggregateValues('CHILD_COUNT')).toMatchObject({US: 2, EU: 1, Total: 3});
        });

        it('NULL leaves a field unaggregated, the same as no aggregator', () => {
            // Fixed in 92.0.0 (#5048) - NULL ran an aggregator and offered the field as a measure.
            const {cube, view} = createValuesView('NULL');
            expect(cube.measures).toEqual([]);
            expect(valuesByPath(view, 'value')).toMatchObject({US: null, EU: null, Total: null});
        });

        it('rejects an unknown token', () => {
            expect(() => createValuesView('sum' as AggregatorToken)).toThrow(
                "Unknown aggregator 'sum' for CubeField 'value'."
            );
        });

        it('UNIQUE publishes the value shared by all rows beneath, or null', () => {
            const cube = autoDestroy(
                new Cube({
                    fields: [
                        // Apps give dimensions UNIQUE to label parent rows with a shared value.
                        {name: 'region', isDimension: true, aggregator: 'UNIQUE'},
                        {name: 'sector', isDimension: true, aggregator: 'UNIQUE'},
                        {name: 'tradeDate', type: 'date', aggregator: 'UNIQUE'}
                    ],
                    data: [
                        {id: 1, region: 'US', sector: 'Tech', tradeDate: new Date(2026, 0, 5)},
                        {id: 2, region: 'US', sector: 'Energy', tradeDate: new Date(2026, 0, 5)},
                        {id: 3, region: 'EU', sector: 'Tech', tradeDate: new Date(2026, 0, 5)}
                    ]
                })
            );

            const [root] = cube.executeQuery(QUERY),
                [us, eu] = root.children;
            expect(us).toMatchObject({region: 'US', sector: null});
            expect(eu).toMatchObject({region: 'EU', sector: 'Tech'});
            expect(root).toMatchObject({region: null, sector: null});

            // Fixed in 59.5.0 (#3548) - equal dates held in separate objects compared unequal.
            expect(root.tradeDate).toEqual(new Date(2026, 0, 5));
        });
    });

    describe('SumIfSameAggregator', () => {
        it('sums only where all leaves with a value share the match field, at any depth', () => {
            const view = autoDestroy(createAmountsCube().createView({query: QUERY}));

            // Both US groups are mixed, so publish a null currency. Comparing those published
            // values would wrongly find the US children in agreement.
            expect(valuesByPath(view, 'amount')).toMatchObject({
                'US/Tech': null,
                'US/Energy': null,
                US: null,
                'EU/Tech': 7,
                EU: 7,
                Asia: 5,
                LatAm: null,
                Total: null
            });
        });

        it('recomputes when only the match field changes', async () => {
            const cube = createAmountsCube(),
                view = autoDestroy(cube.createView({query: QUERY, connect: true}));

            await cube.updateDataAsync([{...AMOUNTS[1], currency: 'USD'}]);
            expectReplaced(view, 'amount');
            expect(valuesByPath(view, 'amount')).toMatchObject({'US/Tech': 15, US: null});

            await cube.updateDataAsync([{...AMOUNTS[3], currency: 'USD'}]);
            expectReplaced(view, 'amount');
            expect(valuesByPath(view, 'amount')).toMatchObject({'US/Energy': 5, US: 20});
        });

        it('recomputes when an amount change resolves a mix', async () => {
            const cube = createAmountsCube(),
                view = autoDestroy(cube.createView({query: QUERY, connect: true}));

            // Nulling the only EUR amount in each US group leaves them all USD.
            await cube.updateDataAsync([{...AMOUNTS[1], amount: null}]);
            expectReplaced(view, 'amount');
            expect(valuesByPath(view, 'amount')).toMatchObject({'US/Tech': 10, US: null});

            await cube.updateDataAsync([{...AMOUNTS[3], amount: null}]);
            expectReplaced(view, 'amount');
            expect(valuesByPath(view, 'amount')).toMatchObject({'US/Energy': 4, US: 14});
        });

        it('treats a null in the match field as a value of its own', () => {
            const view = autoDestroy(
                createAmountsCube([
                    {id: 1, region: 'US', sector: 'Tech', currency: 'USD', amount: 10},
                    {id: 2, region: 'US', sector: 'Tech', currency: null, amount: 5},
                    {id: 3, region: 'EU', sector: 'Tech', currency: null, amount: 2},
                    {id: 4, region: 'EU', sector: 'Energy', currency: null, amount: 3}
                ]).createView({query: QUERY})
            );
            expect(valuesByPath(view, 'amount')).toMatchObject({US: null, EU: 5, Total: null});
        });

        it('reads the match field from source records, so it need not be queried', () => {
            const view = autoDestroy(
                createAmountsCube().createView({
                    query: {...QUERY, fields: ['region', 'sector', 'amount'], includeLeaves: true}
                })
            );
            expect(valuesByPath(view, 'amount')).toMatchObject({US: null, EU: 7, Asia: 5});
        });
        it('chooses a new value to track when the last leaf holding it changes', async () => {
            const cube = createAmountsCube([
                    {id: 1, region: 'US', sector: 'Tech', currency: 'USD', amount: 10},
                    {id: 2, region: 'US', sector: 'Tech', currency: 'USD', amount: 5},
                    {id: 3, region: 'US', sector: 'Tech', currency: 'EUR', amount: 2}
                ]),
                view = autoDestroy(cube.createView({query: QUERY, connect: true}));

            // US/Tech tracks USD, held by two leaves - moving both leaves it with only EUR.
            await cube.updateDataAsync([
                {id: 1, region: 'US', sector: 'Tech', currency: 'EUR', amount: 10}
            ]);
            expect(valuesByPath(view, 'amount')).toMatchObject({'US/Tech': null, US: null});

            await cube.updateDataAsync([
                {id: 2, region: 'US', sector: 'Tech', currency: 'EUR', amount: 5}
            ]);
            expectReplaced(view, 'amount');
            expect(valuesByPath(view, 'amount')).toMatchObject({'US/Tech': 17, US: 17, Total: 17});

            // A null amount drops a leaf, rather than leaving its currency behind.
            await cube.updateDataAsync([
                {id: 3, region: 'US', sector: 'Tech', currency: 'USD', amount: null}
            ]);
            expect(valuesByPath(view, 'amount')).toMatchObject({'US/Tech': 15, Total: 15});
        });

        it('tracks random batches of amount and currency changes, plain and pivoted', async () => {
            const rand = seededRandom(7),
                currencies = ['USD', 'EUR', 'JPY', null],
                randAmount = () => (rand(5) ? rand(10) : null),
                // Mostly USD, so groups often share a currency and the tracked one often moves.
                randCurrency = () => (rand(3) ? 'USD' : currencies[rand(4)]),
                current = Array.from({length: 60}, (_, id) => ({
                    id,
                    region: ['US', 'EU', 'Asia'][id % 3],
                    sector: ['Tech', 'Energy'][id % 2],
                    book: ['A', 'B', 'C'][(id % 5) % 3],
                    currency: randCurrency(),
                    amount: randAmount()
                })),
                cube = autoDestroy(
                    new Cube({
                        fields: [
                            {name: 'region', isDimension: true},
                            {name: 'sector', isDimension: true},
                            {name: 'book', isDimension: true},
                            {name: 'currency'},
                            {
                                name: 'amount',
                                type: 'number',
                                aggregator: new SumIfSameAggregator('currency')
                            }
                        ],
                        data: current
                    })
                ),
                queries: QueryConfig[] = [
                    QUERY,
                    {...QUERY, pivot: {dimensions: ['book'], measures: ['amount']}}
                ],
                views = queries.map(query => autoDestroy(cube.createView({query, connect: true})));

            for (let batch = 0; batch < 100; batch++) {
                const ids = new Set(Array.from({length: 1 + rand(15)}, () => rand(60)));
                ids.forEach(id => {
                    const change = rand(3);
                    current[id] = {
                        ...current[id],
                        ...(change !== 1 ? {amount: randAmount()} : {}),
                        ...(change !== 0 ? {currency: randCurrency()} : {})
                    };
                });
                await cube.updateDataAsync([...ids].map(id => current[id]));
                views.forEach((view, idx) => {
                    const names = ['amount', ...view.result.cellFields.map(cf => cf.name)];
                    expect(normalizeRows(view.result.rows, names)).toEqual(
                        normalizeRows(cube.executeQuery(queries[idx]), names)
                    );
                });
            }
        });
    });

    describe('custom subclass', () => {
        it('composes a weighted average from the state of each child', () => {
            const cube = createPositionsCube(new WeightedAverageAggregator('qty')),
                view = autoDestroy(cube.createView({query: QUERY}));

            // A plain average of these prices would be 22.5.
            expect(valuesByPath(view, 'price')).toMatchObject({
                'US/Tech': 25,
                US: 21,
                EU: 45,
                Total: 25
            });

            // Rows reused across a regroup must recompute their state.
            view.updateQuery({dimensions: ['sector', 'region']});
            expect(valuesByPath(view, 'price')).toMatchObject({
                Tech: 29,
                'Tech/US': 25,
                Energy: 5,
                Total: 25
            });
        });

        it('recomputes when only the weight it reads changes', async () => {
            // Opting out of dependsOnChildrenOnly is what makes this work - left to default, an
            // update to qty alone would leave the weighted price stale.
            const cube = createPositionsCube(new WeightedAverageAggregator('qty')),
                view = autoDestroy(cube.createView({query: QUERY, connect: true}));

            await cube.updateDataAsync([
                {id: 2, region: 'US', sector: 'Tech', qty: 100, price: 30}
            ]);
            expect(valuesByPath(view, 'price')).toMatchObject({
                'US/Tech': 20,
                US: 15,
                Total: 22.5
            });
        });

        it('walks all leaves beneath a row via forEachLeaf, and updates in place', async () => {
            // Most app aggregators override aggregate() alone - the inherited replace() calls it.
            const cube = autoDestroy(
                    new Cube({
                        fields: [
                            {name: 'region', isDimension: true},
                            {name: 'sector', isDimension: true},
                            {name: 'pnl', aggregator: new GrossAggregator()}
                        ],
                        data: [
                            {id: 1, region: 'US', sector: 'Tech', pnl: 5},
                            {id: 2, region: 'US', sector: 'Tech', pnl: -3},
                            {id: 3, region: 'US', sector: 'Energy', pnl: -4},
                            {id: 4, region: 'EU', sector: 'Tech', pnl: 2}
                        ]
                    })
                ),
                view = autoDestroy(cube.createView({query: QUERY, connect: true}));

            expect(valuesByPath(view, 'pnl')).toMatchObject({'US/Tech': 8, US: 12, Total: 14});

            await cube.updateDataAsync([{id: 2, region: 'US', sector: 'Tech', pnl: 1}]);
            expect(view.diagnostics.update.last.type).toBe('dataOnly');
            expect(valuesByPath(view, 'pnl')).toMatchObject({'US/Tech': 6, US: 10, Total: 12});
        });

        it('must opt out of dependsOnChildrenOnly to read filteredRecords', () => {
            // Since v87.0.0, Views do not maintain filteredRecords for children-only aggregators.
            class RecordCountAggregator extends Aggregator {
                override aggregate(rows: ViewRow[], fieldName: string, ctx: AggregationContext) {
                    return ctx.filteredRecords.length;
                }
            }
            const cube = createPositionsCube(new RecordCountAggregator());

            expect(() => cube.createView({query: QUERY})).toThrow(
                "The aggregator for the 'price' field read `filteredRecords`"
            );
        });

        it('reads filteredRecords to keep a percent of total current', async () => {
            const cube = autoDestroy(
                    new Cube({
                        fields: [
                            {name: 'region', isDimension: true},
                            {name: 'sector', isDimension: true},
                            {name: 'qtyPct', aggregator: new PctOfTotalAggregator()}
                        ],
                        // Leaves carry quantities - parent rows publish their share of the total.
                        data: [
                            {id: 1, region: 'US', sector: 'Tech', qtyPct: 300},
                            {id: 2, region: 'US', sector: 'Energy', qtyPct: 100},
                            {id: 3, region: 'EU', sector: 'Tech', qtyPct: 100},
                            {id: 4, region: 'EU', sector: 'Energy', qtyPct: 500}
                        ]
                    })
                ),
                view = autoDestroy(cube.createView({query: QUERY, connect: true}));

            expect(valuesByPath(view, 'qtyPct')).toMatchObject({
                'US/Tech': 30,
                US: 40,
                EU: 60,
                Total: 100
            });

            // Rows left with the same leaves must still recompute against the new total.
            view.setFilter({field: 'sector', op: '=', value: 'Tech'});
            expect(valuesByPath(view, 'qtyPct')).toMatchObject({
                'US/Tech': 75,
                US: 75,
                EU: 25,
                Total: 100
            });

            await cube.updateDataAsync([{id: 3, region: 'EU', sector: 'Tech', qtyPct: 300}]);
            expect(valuesByPath(view, 'qtyPct')).toMatchObject({
                'US/Tech': 50,
                US: 50,
                EU: 50,
                Total: 100
            });
        });
    });

    describe('dependsOnFilter', () => {
        it('re-aggregates reused rows when the filter pins a new value', () => {
            const cube = createPositionsCube(new PinnedRegionAggregator()),
                view = autoDestroy(cube.createView({query: QUERY}));
            expect(valuesByPath(view, 'price')).toMatchObject({US: 'all', 'US/Tech': 'all'});

            // US rows keep the same leaves, so are reused.
            view.setFilter({field: 'region', op: '=', value: 'US'});
            expect(valuesByPath(view, 'price')).toMatchObject({US: 'US', 'US/Tech': 'US'});
        });

        it('leaves reused rows alone when a clause that pins nothing changes', () => {
            const aggregator = new PinnedRegionAggregator(),
                cube = createPositionsCube(aggregator),
                view = autoDestroy(cube.createView({query: QUERY}));
            view.setFilter([
                {field: 'region', op: '=', value: 'US'},
                {field: 'qty', op: '>', value: 0}
            ]);

            aggregator.calls = 0;
            view.setFilter([
                {field: 'region', op: '=', value: 'US'},
                {field: 'qty', op: '>', value: 50}
            ]);
            expect(aggregator.calls).toBe(0);
            expect(valuesByPath(view, 'price')).toMatchObject({US: 'US', 'US/Tech': 'US'});
        });
    });

    describe('incremental update', () => {
        // A connected View applies a value-only tick through each aggregator's replace() rather
        // than re-aggregating. These pin that replace() lands exactly where a rebuild would.
        it('SUM becomes null when its last value is nulled, and holds a genuine zero', async () => {
            const {cube, view} = createValuesView('SUM');

            await cube.updateDataAsync([valueUpdate(1, null)]);
            expectReplaced(view);
            expect(valuesByPath(view, 'value')).toMatchObject({'US/Tech': null, US: 4, Total: 13});

            await cube.updateDataAsync([valueUpdate(3, 0)]);
            expectReplaced(view);
            expect(valuesByPath(view, 'value')).toMatchObject({'US/Energy': 0, US: 0, Total: 9});
        });

        it.each<[string, CubeFieldSpec['aggregator']]>([
            ['SUM', 'SUM'],
            ['SUM_STRICT', 'SUM_STRICT'],
            ['AVG', 'AVG'],
            ['AVG_STRICT', 'AVG_STRICT'],
            ['WeightedAverageAggregator', new BuiltInWeightedAverage('qty')],
            ['SumIfSameAggregator', new SumIfSameAggregator('currency')]
        ])('%s recovers once a NaN or Infinity is gone', async (_, aggregator) => {
            const row = (id: number, value: number, qty = 1) => ({
                    id,
                    region: id < 4 ? 'US' : 'EU',
                    sector: id < 3 ? 'Tech' : 'Energy',
                    currency: 'USD',
                    qty,
                    value
                }),
                cube = autoDestroy(
                    new Cube({
                        fields: [
                            {name: 'region', isDimension: true},
                            {name: 'sector', isDimension: true},
                            {name: 'currency'},
                            {name: 'qty', type: 'number'},
                            {name: 'value', type: 'number', aggregator}
                        ],
                        data: [row(1, 5), row(2, 2), row(3, 4), row(4, 7)]
                    })
                ),
                view = autoDestroy(cube.createView({query: QUERY, connect: true})),
                start = valuesByPath(view, 'value');

            for (const bad of [NaN, Infinity, -Infinity]) {
                await cube.updateDataAsync([row(1, bad)]);
                expect(valuesByPath(view, 'value')).toMatchObject({'US/Tech': bad, Total: bad});

                // A tick to another leaf leaves the total as it is, and is not lost.
                await cube.updateDataAsync([row(2, 3)]);
                expect(valuesByPath(view, 'value')).toMatchObject({'US/Tech': bad, Total: bad});

                await cube.updateDataAsync([row(1, 5), row(2, 2)]);
                expectReplaced(view);
                expect(valuesByPath(view, 'value')).toEqual(start);
            }
        });

        it('WeightedAverageAggregator recovers once a NaN weight is gone', async () => {
            const cube = autoDestroy(
                    new Cube({
                        fields: [
                            {name: 'region', isDimension: true},
                            {name: 'sector', isDimension: true},
                            {name: 'qty', type: 'number'},
                            {
                                name: 'price',
                                type: 'number',
                                aggregator: new BuiltInWeightedAverage('qty')
                            }
                        ],
                        data: POSITIONS
                    })
                ),
                view = autoDestroy(cube.createView({query: QUERY, connect: true})),
                start = valuesByPath(view, 'price');

            await cube.updateDataAsync([{...POSITIONS[0], qty: NaN}]);
            expect(valuesByPath(view, 'price')).toMatchObject({'US/Tech': null, Total: null});

            await cube.updateDataAsync([POSITIONS[0]]);
            expect(valuesByPath(view, 'price')).toEqual(start);
        });

        it.each<[AggregatorToken, number]>([
            ['MAX', 20],
            ['MIN', 0]
        ])('%s recovers once a NaN is replaced or cleared', async (aggregator, extreme) => {
            const {cube, view} = createValuesView(aggregator);

            for (const next of [extreme, null]) {
                // A NaN that replaces the current extreme on the first leaf becomes the result.
                await cube.updateDataAsync([valueUpdate(1, extreme)]);
                await cube.updateDataAsync([valueUpdate(2, 5), valueUpdate(1, NaN)]);
                expect(valuesByPath(view, 'value')).toMatchObject({'US/Tech': NaN, Total: NaN});

                await cube.updateDataAsync([valueUpdate(1, next)]);
                expectReplaced(view);
                expect(valuesByPath(view, 'value')).toMatchObject({'US/Tech': next ?? 5});
            }
        });

        it('SUM re-adds its rows only when a NaN is replaced, not while one remains', async () => {
            const {cube, view} = createValuesView('SUM');
            await cube.updateDataAsync([valueUpdate(1, NaN)]);

            const aggregate = vi.spyOn(SumAggregator.prototype, 'aggregate');
            onTestFinished(() => aggregate.mockRestore());

            await cube.updateDataAsync([valueUpdate(2, 5)]);
            expect(aggregate).not.toHaveBeenCalled();
            expect(valuesByPath(view, 'value')).toMatchObject({'US/Tech': NaN, Total: NaN});
        });

        it('SUM_STRICT re-aggregates at every level as the nulls beneath it are filled', async () => {
            const {cube, view} = createValuesView('SUM_STRICT');

            await cube.updateDataAsync([valueUpdate(2, 5)]);
            expectReplaced(view);
            expect(valuesByPath(view, 'value')).toMatchObject({'US/Tech': 15, US: 19, Total: null});

            await cube.updateDataAsync([valueUpdate(4, 1), valueUpdate(5, 2)]);
            expectReplaced(view);
            expect(valuesByPath(view, 'value')).toMatchObject({EU: 3, Total: 31});
        });

        it('AVG re-averages over all leaves beneath, not over child averages', async () => {
            const {cube, view} = createValuesView('AVG');

            await cube.updateDataAsync([valueUpdate(3, 10)]);
            expectReplaced(view);
            expect(valuesByPath(view, 'value')).toMatchObject({'US/Tech': 10, US: 10, Total: 5.8});
        });

        it('MEDIAN re-takes the median over all leaves beneath', async () => {
            const {cube, view} = createValuesView('MEDIAN');

            await cube.updateDataAsync([valueUpdate(3, 10)]);
            expectReplaced(view);
            expect(valuesByPath(view, 'value')).toMatchObject({US: 10, Total: 6});

            // Asia/Tech holds its median of 1.5, but the values behind it move - Asia must follow.
            await cube.updateDataAsync([valueUpdate(6, 0), valueUpdate(7, 3)]);
            expectReplaced(view);
            expect(valuesByPath(view, 'value')).toMatchObject({'Asia/Tech': 1.5, Asia: 3});
        });

        it('MEDIAN re-aggregates a parent when a child holds its median over new leaves', async () => {
            const {cube, view} = createValuesView('MEDIAN');

            // US/Tech holds its median of 10, but US now takes the median of 10, 10 and 4.
            await cube.updateDataAsync({add: [{id: 9, region: 'US', sector: 'Tech', value: 10}]});
            expect(valuesByPath(view, 'value')).toMatchObject({'US/Tech': 10, US: 10, Total: 5});
            expect(valuesByPath(view, 'value')).toEqual(
                valuesByPath(cube.executeQuery(QUERY), 'value')
            );
        });

        it('MEDIAN leaves out the leaves of a row whose canAggregateFn returns false', async () => {
            // As AVG and the other built-ins do - the row publishes null, and its parent skips it.
            const cube = autoDestroy(
                    new Cube({
                        fields: [
                            {name: 'region', isDimension: true},
                            {name: 'sector', isDimension: true},
                            {
                                name: 'value',
                                type: 'number',
                                aggregator: 'MEDIAN',
                                canAggregateFn: (dim, val, applied) =>
                                    !(dim === 'sector' && val === 'Tech' && applied.region === 'US')
                            }
                        ],
                        data: VALUES
                    })
                ),
                view = autoDestroy(cube.createView({query: QUERY, connect: true}));

            expect(valuesByPath(view, 'value')).toMatchObject({'US/Tech': null, US: 4, Total: 3});

            await cube.updateDataAsync([valueUpdate(1, 100)]);
            expectReplaced(view);
            expect(valuesByPath(view, 'value')).toMatchObject({US: 4, Total: 3});

            await cube.updateDataAsync([valueUpdate(3, 8)]);
            expectReplaced(view);
            expect(valuesByPath(view, 'value')).toMatchObject({US: 8, Total: 4});
        });

        it('MEDIAN leaves rows unchanged when the values beneath them are unchanged', async () => {
            // Bucket rows re-aggregate on every rebuild, so would publish new state each time.
            const cube = autoDestroy(
                    new Cube({
                        fields: [
                            {name: 'region', isDimension: true},
                            {name: 'sector', isDimension: true},
                            {name: 'value', type: 'number', aggregator: 'MEDIAN'}
                        ],
                        data: VALUES
                    })
                ),
                view = autoDestroy(
                    cube.createView({
                        query: {
                            ...QUERY,
                            includeLeaves: true,
                            bucketSpecFn: rows =>
                                rows[0]?.isLeaf
                                    ? new BucketSpec({
                                          name: 'size',
                                          bucketFn: row => (row.data.value > 5 ? 'big' : 'small')
                                      })
                                    : null
                        },
                        connect: true
                    })
                ),
                usDigests = () => {
                    const us = view.result.rows[0].children.find(it => it.cubeLabel === 'US'),
                        ret = {};
                    const walk = (row: ViewRowData) => {
                        if (row.cubeRowType === 'leaf') return;
                        ret[row.id] = row.cubeRowDigest;
                        row.children?.forEach(walk);
                    };
                    walk(us);
                    return ret;
                };

            const before = usDigests();
            await cube.updateDataAsync({add: [{id: 9, region: 'EU', sector: 'Tech', value: 1}]});
            expect(usDigests()).toEqual(before);
        });

        it('MEDIAN tracks random batches of ticks, plain and pivoted', async () => {
            // Small integers with nulls, so ties and moves to and from null are common.
            const rand = seededRandom(1),
                randValue = () => (rand(6) ? rand(10) : null),
                data = Array.from({length: 60}, (_, id) => ({
                    id,
                    region: ['US', 'EU', 'Asia'][id % 3],
                    sector: ['Tech', 'Energy'][id % 2],
                    book: ['A', 'B', 'C'][(id % 5) % 3],
                    value: randValue()
                })),
                cube = autoDestroy(
                    new Cube({
                        fields: [
                            {name: 'region', isDimension: true},
                            {name: 'sector', isDimension: true},
                            {name: 'book', isDimension: true},
                            {name: 'value', type: 'number', aggregator: 'MEDIAN'}
                        ],
                        data
                    })
                ),
                queries: QueryConfig[] = [
                    QUERY,
                    {...QUERY, pivot: {dimensions: ['book'], measures: ['value']}}
                ],
                views = queries.map(query => autoDestroy(cube.createView({query, connect: true})));

            for (let batch = 0; batch < 50; batch++) {
                const ids = new Set(Array.from({length: 1 + rand(15)}, () => rand(60)));
                await cube.updateDataAsync([...ids].map(id => ({...data[id], value: randValue()})));
                views.forEach((view, idx) => {
                    const names = ['value', ...view.result.cellFields.map(cf => cf.name)];
                    expect(normalizeRows(view.result.rows, names)).toEqual(
                        normalizeRows(cube.executeQuery(queries[idx]), names)
                    );
                });
            }
        });

        it('LEAF_COUNT and CHILD_COUNT are unchanged by a value tick', async () => {
            const {cube, view} = createValuesView('LEAF_COUNT');

            await cube.updateDataAsync([valueUpdate(1, 99)]);
            expectReplaced(view);
            expect(valuesByPath(view, 'value')).toMatchObject({US: 3, Total: 8});
        });

        it('UNIQUE re-collapses on a tick, comparing values deeply', async () => {
            const cube = autoDestroy(
                    new Cube({
                        fields: [
                            {name: 'region', isDimension: true},
                            {name: 'sector', isDimension: true},
                            {name: 'tag', type: 'json', aggregator: 'UNIQUE'}
                        ],
                        data: [
                            {id: 1, region: 'US', sector: 'Tech', tag: {a: 1}},
                            {id: 2, region: 'US', sector: 'Tech', tag: {a: 1}}
                        ]
                    })
                ),
                view = autoDestroy(cube.createView({query: QUERY, connect: true}));

            await cube.updateDataAsync([{id: 2, region: 'US', sector: 'Tech', tag: {a: 2}}]);
            expectReplaced(view, 'tag');
            expect(valuesByPath(view, 'tag')).toMatchObject({'US/Tech': null, Total: null});

            await cube.updateDataAsync([{id: 2, region: 'US', sector: 'Tech', tag: {a: 1}}]);
            expectReplaced(view, 'tag');
            expect(valuesByPath(view, 'tag')).toMatchObject({'US/Tech': {a: 1}, Total: {a: 1}});
        });
    });
});

//------------------
// Test data
//------------------
// Grouped by region and sector, with a grand total.
const QUERY: QueryConfig = {dimensions: ['region', 'sector'], includeRoot: true};

// Values with nulls placed to exercise each aggregator's null handling.
const VALUES = [
    {id: 1, region: 'US', sector: 'Tech', value: 10},
    {id: 2, region: 'US', sector: 'Tech', value: null},
    {id: 3, region: 'US', sector: 'Energy', value: 4},
    {id: 4, region: 'EU', sector: 'Tech', value: null},
    {id: 5, region: 'EU', sector: 'Tech', value: null},
    {id: 6, region: 'Asia', sector: 'Tech', value: 1},
    {id: 7, region: 'Asia', sector: 'Tech', value: 2},
    {id: 8, region: 'Asia', sector: 'Energy', value: 6}
];

// Positions held at a price.
const POSITIONS = [
    {id: 1, region: 'US', sector: 'Tech', qty: 100, price: 10},
    {id: 2, region: 'US', sector: 'Tech', qty: 300, price: 30},
    {id: 3, region: 'US', sector: 'Energy', qty: 100, price: 5},
    {id: 4, region: 'EU', sector: 'Tech', qty: 100, price: 45}
];

// Amounts in mixed currencies - both US groups mix them, and EU has an unpriced leaf.
const AMOUNTS = [
    {id: 1, region: 'US', sector: 'Tech', currency: 'USD', amount: 10},
    {id: 2, region: 'US', sector: 'Tech', currency: 'EUR', amount: 5},
    {id: 3, region: 'US', sector: 'Energy', currency: 'USD', amount: 4},
    {id: 4, region: 'US', sector: 'Energy', currency: 'EUR', amount: 1},
    {id: 5, region: 'EU', sector: 'Tech', currency: 'EUR', amount: 7},
    {id: 6, region: 'EU', sector: 'Tech', currency: 'USD', amount: null},
    {id: 7, region: 'Asia', sector: 'Tech', currency: 'JPY', amount: 2},
    {id: 8, region: 'Asia', sector: 'Energy', currency: 'JPY', amount: 3},
    {id: 9, region: 'LatAm', sector: 'Tech', currency: 'BRL', amount: null}
];

/** The aggregator from the Cube README - a weighted average, composed from aggregator state. */
class WeightedAverageAggregator extends Aggregator {
    readonly weightField: string;

    constructor(weightField: string) {
        super();
        this.weightField = weightField;
    }

    override get dependsOnChildrenOnly() {
        return false;
    }

    override aggregate(rows: ViewRow[], fieldName: string, context: AggregationContext) {
        let weighted = 0,
            weight = 0;

        for (const row of rows) {
            const state = row.isLeaf ? null : context.getAggState<WeightedState>(row);
            if (state) {
                weighted += state.weighted;
                weight += state.weight;
            } else {
                const val = row.data[fieldName],
                    w = row.data[this.weightField];
                if (val != null && w != null) {
                    weighted += val * w;
                    weight += w;
                }
            }
        }

        context.setAggState<WeightedState>({weighted, weight});
        return weight ? weighted / weight : null;
    }
}

interface WeightedState {
    weighted: number;
    weight: number;
}

/** Gross exposure - the sum of absolute values, walking every leaf beneath each row. */
class GrossAggregator extends Aggregator {
    override aggregate(rows: ViewRow[], fieldName: string) {
        let ret = 0;
        this.forEachLeaf(rows, leaf => {
            ret += Math.abs(leaf.data[fieldName] ?? 0);
        });
        return ret;
    }
}

/** The region the View's filter pins, else 'all' - counting its calls. */
class PinnedRegionAggregator extends Aggregator {
    calls = 0;

    override get dependsOnFilter() {
        return true;
    }

    override aggregate(rows: ViewRow[], fieldName: string, context: AggregationContext) {
        this.calls++;
        const {filter} = context.view.query,
            clauses = CompoundFilter.isCompoundFilter(filter) ? filter.filters : [filter],
            pin = clauses.find(it => FieldFilter.isFieldFilter(it) && it.field === 'region');
        return (pin as FieldFilter)?.value ?? 'all';
    }
}

/** Percent of the View's total - after the pattern in Toolbox's Cube test page. */
class PctOfTotalAggregator extends Aggregator {
    override get dependsOnChildrenOnly() {
        return false;
    }

    override aggregate(rows: ViewRow[], fieldName: string, context: AggregationContext) {
        // Cache the total in appData, which is fresh for each pass over the View.
        const {appData, filteredRecords} = context,
            total = (appData[fieldName] ??= sumBy(filteredRecords, it => it.data[fieldName]));

        let ret = 0;
        this.forEachLeaf(rows, leaf => {
            ret += leaf.data[fieldName];
        });
        return (ret / total) * 100;
    }
}

/** Aggregate VALUES with the given aggregator, returning its result at each row by path. */
function aggregateValues(aggregator: AggregatorToken): PlainObject {
    return valuesByPath(createValuesView(aggregator).view, 'value');
}

/** A connected View over VALUES, with `value` aggregated by the given aggregator. */
function createValuesView(aggregator: AggregatorToken): {cube: Cube; view: View} {
    const cube = autoDestroy(
            new Cube({
                fields: [
                    {name: 'region', isDimension: true},
                    {name: 'sector', isDimension: true},
                    {name: 'value', type: 'number', aggregator}
                ],
                data: VALUES
            })
        ),
        view = autoDestroy(cube.createView({query: QUERY, connect: true}));
    return {cube, view};
}

/** The VALUES record with the given id, carrying a new value. */
function valueUpdate(id: number, value: number): PlainObject {
    return {...VALUES.find(it => it.id === id), value};
}

/** Assert the last tick ran through replace(), landing where a fresh aggregation would. */
function expectReplaced(view: View, field = 'value') {
    expect(view.diagnostics.update.last.type).toBe('dataOnly');
    expect(valuesByPath(view, field)).toEqual(valuesByPath(view.cube.executeQuery(QUERY), field));
}

function createPositionsCube(priceAggregator: Aggregator): Cube {
    const fields: CubeFieldSpec[] = [
        {name: 'region', isDimension: true},
        {name: 'sector', isDimension: true},
        {name: 'qty', type: 'int', aggregator: 'SUM'},
        {name: 'price', type: 'int', aggregator: priceAggregator}
    ];
    return autoDestroy(new Cube({fields, data: POSITIONS}));
}

function createAmountsCube(data: PlainObject[] = AMOUNTS): Cube {
    return autoDestroy(
        new Cube({
            fields: [
                {name: 'region', isDimension: true},
                {name: 'sector', isDimension: true},
                // Apps typically label groups with a UNIQUE currency - null where mixed.
                {name: 'currency', aggregator: 'UNIQUE'},
                {name: 'amount', type: 'number', aggregator: new SumIfSameAggregator('currency')}
            ],
            data
        })
    );
}

/** A field's value at each row of a grand-total result, keyed by path - e.g. 'US/Tech'. */
function valuesByPath(source: View | ViewRowData[], field: string): PlainObject {
    const rows = isArray(source) ? source : source.result.rows,
        ret = {},
        visit = (row: ViewRowData, path: string) => {
            ret[path] = row[field];
            row.children?.forEach(it =>
                visit(it, path === 'Total' ? it.cubeLabel : `${path}/${it.cubeLabel}`)
            );
        };
    visit(rows[0], 'Total');
    return ret;
}

function autoDestroy<T extends {destroy(): void}>(obj: T): T {
    onTestFinished(() => obj.destroy());
    return obj;
}

/** Rows as nested plain objects of the named fields, ordered by id - for comparing results. */
function normalizeRows(rows: ViewRowData[], fieldNames: string[]): PlainObject[] {
    if (!rows) return null;
    return sortBy(rows, 'id').map(row => ({
        ...pick(row, ['id', ...fieldNames]),
        children: normalizeRows(row.children, fieldNames)
    }));
}

/** A seeded generator of integers in [0, n) - repeatable, unlike `Math.random`. */
function seededRandom(seed: number): (n: number) => number {
    return n => {
        seed = (seed * 16807) % 2147483647;
        return seed % n;
    };
}
