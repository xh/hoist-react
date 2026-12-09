/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import {
    type CanAggregateFn,
    Cube,
    type QueryConfig,
    type View,
    type ViewRowData
} from '@xh/hoist/data';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {pick, sortBy, sumBy} from 'lodash';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * A View whose query sets `pivot` slices each group row's aggregates across a second axis of
 * dimensions, publishing one synthetic field per (pivot path, measure) on the row. These tests
 * pin the contract a CubeGrid relies on: which fields appear and what they are named, that a row's
 * total equals the sum of its top-level cells, that ticks keep cells current in place, and that
 * structural changes rebuild rather than leave stale cells behind. Expected values are accumulated
 * directly from the trades, never through the View.
 */
describe('View', () => {
    beforeAll(() => initTestAppAsync());

    describe('pivot', () => {
        it('publishes a cell field per path and measure, with row summaries on the bare name', () => {
            const view = pivotView(createCube(TRADES));

            expect(view.result.paths.map(p => p.value)).toEqual(['Energy', 'Tech']);
            expect(view.result.cellFields.map(cf => cf.name)).toEqual([
                'sum',
                'avg',
                'Energy>>sum',
                'Energy>>avg',
                'Tech>>sum',
                'Tech>>avg'
            ]);

            const us = rowAt(view, 'US');
            expect(us).toMatchObject({
                sum: 1 + 2 + 3,
                'Tech>>sum': 1 + 2,
                'Tech>>avg': 1.5,
                'Energy>>sum': 3
            });
            expect(rowAt(view)).toMatchObject({sum: 10, 'Tech>>sum': 7, 'Energy>>sum': 3});
        });

        it('gives every row a total equal to the sum of its top-level cells', () => {
            const view = pivotView(createCube(TRADES));

            [rowAt(view), ...rowAt(view).children].forEach(row => {
                expect(cellSum(view, row, 'sum')).toBe(row.sum);
            });
        });

        it('builds no cell where no leaf lands', () => {
            const view = pivotView(createCube(TRADES));

            // EU has no Energy trades - the slot is null rather than zero. Every group row carries a
            // slot for every cell field, keeping row data on one V8 shape.
            expect(rowAt(view, 'EU')).toMatchObject({sum: 4, 'Tech>>sum': 4, 'Energy>>sum': null});
        });

        it.each([
            ['hidden', false],
            ['exposed', true]
        ])(
            'keeps group rows on one shape when an update adds a pivot path, with leaves %s',
            async (_, includeLeaves) => {
                const cube = createCube(TRADES),
                    view = pivotView(cube, {includeLeaves});

                await cube.updateDataAsync({add: [trade(5, 'EU', 'Retail', 'A', 5)]});

                const keys = Object.keys(rowAt(view));
                expect(keys).toContain('Retail>>sum');
                groupRows(view).forEach(row => expect(Object.keys(row)).toEqual(keys));
                expectMatchesFresh(view, {...QUERY, includeLeaves});
            }
        );

        it('nests paths and subtotals for a second pivot dimension', () => {
            const view = pivotView(createCube(TRADES), {
                pivot: {dimensions: ['sector', 'book'], measures: ['sum']}
            });

            const [energy, tech] = view.result.paths;
            expect(tech.children.map(p => p.value)).toEqual(['A', 'B']);
            expect(energy.children.map(p => p.value)).toEqual(['A']);

            expect(rowAt(view, 'US')).toMatchObject({
                'Tech>>sum': 3,
                'Tech>>A>>sum': 1,
                'Tech>>B>>sum': 2,
                'Energy>>A>>sum': 3
            });
            expect(rowAt(view)).toMatchObject({
                'Tech>>sum': 7,
                'Tech>>A>>sum': 5,
                'Tech>>B>>sum': 2
            });
        });

        it('keeps blank pivot values as their own path unless excluded', () => {
            const trades = [...TRADES, trade(9, 'US', null, 'A', 100)],
                withBlank = pivotView(createCube(trades)),
                without = pivotView(createCube(trades), {
                    pivot: {
                        dimensions: ['sector'],
                        measures: ['sum'],
                        excludeEmptyPivotValues: true
                    }
                });

            const empty = withBlank.result.paths.find(p => p.isEmpty);
            expect(empty).toMatchObject({value: null, isEmpty: true});
            expect(rowAt(withBlank, 'US')[`${empty.key}>>sum`]).toBe(100);
            expect(rowAt(withBlank, 'US').sum).toBe(106);

            // Excluded records leave the group totals too, so totals still equal the sum of cells.
            expect(without.result.paths.some(p => p.isEmpty)).toBe(false);
            expect(rowAt(without, 'US').sum).toBe(6);
        });

        it('exposes a leaf with its own cell populated and every other path null', () => {
            const view = pivotView(createCube(TRADES), {includeLeaves: true}),
                leaf = rowAt(view, 'US').children.find(it => it.id === '1');

            expect(leaf).toMatchObject({sum: 1, 'Tech>>sum': 1, 'Energy>>sum': null});
        });

        it('exposes a leaf with every ancestor-path cell populated under a nested pivot', () => {
            const view = pivotView(createCube(TRADES), {
                    includeLeaves: true,
                    pivot: {...QUERY.pivot, dimensions: ['sector', 'book']}
                }),
                leaf = rowAt(view, 'US').children.find(it => it.id === '1');

            expect(leaf).toMatchObject({
                sum: 1,
                'Tech>>sum': 1,
                'Tech>>A>>sum': 1,
                'Tech>>B>>sum': null,
                'Energy>>sum': null
            });
        });

        it('updates cells in place on a value tick, through both aggregation routes', async () => {
            const cube = createCube(TRADES),
                view = pivotView(cube),
                pathsBefore = view.result.paths;

            await cube.updateDataAsync([trade(1, 'US', 'Tech', 'A', 11)]);

            expect(view.diagnostics.update.last.type).toBe('dataOnly');
            expect(rowAt(view, 'US')).toMatchObject({sum: 16, 'Tech>>sum': 13, 'Tech>>avg': 6.5});
            expect(rowAt(view)).toMatchObject({sum: 20, 'Tech>>sum': 17});
            expect(view.result.paths).toBe(pathsBefore);
            expectMatchesFresh(view);
        });

        it('rebuilds when a record moves to another pivot path, clearing the vacated cell', async () => {
            const cube = createCube(TRADES),
                view = pivotView(cube);

            // US's only Energy trade becomes a Tech trade.
            await cube.updateDataAsync([trade(3, 'US', 'Tech', 'A', 3)]);

            expect(view.diagnostics.update.last.type).toBe('fullUpdate');
            expect(rowAt(view, 'US')).toMatchObject({sum: 6, 'Tech>>sum': 6, 'Energy>>sum': null});
            expectMatchesFresh(view);
        });

        it('mints a new path when a record introduces a pivot value, replacing result.paths', async () => {
            const cube = createCube(TRADES),
                view = pivotView(cube),
                pathsBefore = view.result.paths;

            await cube.updateDataAsync([trade(1, 'US', 'Health', 'A', 1)]);

            expect(view.result.paths).not.toBe(pathsBefore);
            expect(view.result.paths.map(p => p.value)).toEqual(['Energy', 'Health', 'Tech']);
            expect(rowAt(view, 'US')).toMatchObject({'Health>>sum': 1, 'Tech>>sum': 2});
            expectMatchesFresh(view);
        });

        it('swaps measures on updateQuery, keeping the path keys', () => {
            const view = pivotView(createCube(TRADES)),
                keysBefore = view.result.paths.map(p => p.key);

            view.updateQuery({pivot: {...view.query.pivot, measures: ['avg']}});

            expect(view.result.paths.map(p => p.key)).toEqual(keysBefore);
            expect(view.result.cellFields.map(cf => cf.name)).toEqual([
                'avg',
                'Energy>>avg',
                'Tech>>avg'
            ]);
            expect(rowAt(view, 'US')).toMatchObject({'Tech>>avg': 1.5, 'Energy>>avg': 3});
            expect('Tech>>sum' in rowAt(view, 'US')).toBe(false);
        });

        it('degenerates to a plain view with no pivot dimensions, and pivots again', () => {
            const view = pivotView(createCube(TRADES));

            view.updateQuery({pivot: {...view.query.pivot, dimensions: []}});
            expect(view.query.isPivoted).toBe(false);
            expect(view.result.paths).toEqual([]);
            expect(view.result.cellFields).toEqual([]);
            expect(rowAt(view, 'US')).toMatchObject({sum: 6, 'Tech>>sum': null});
            expectMatchesFresh(view, {
                ...QUERY,
                pivot: {dimensions: [], measures: ['sum', 'avg']}
            });

            view.updateQuery({pivot: {...view.query.pivot, dimensions: ['sector']}});
            expect(rowAt(view, 'US')).toMatchObject({'Tech>>sum': 3, 'Energy>>sum': 3});
            expectMatchesFresh(view);
        });

        it('degenerates to a plain view with no measures, and pivots again', () => {
            const view = pivotView(createCube(TRADES));

            view.updateQuery({pivot: {...view.query.pivot, measures: []}});
            expect(view.query.isPivoted).toBe(false);
            expect(view.result.paths).toEqual([]);
            expect(view.result.cellFields).toEqual([]);
            expect('Tech>>sum' in rowAt(view, 'US')).toBe(false);
            expectMatchesFresh(view, {...QUERY, pivot: {dimensions: ['sector'], measures: []}});

            view.updateQuery({pivot: {...view.query.pivot, measures: ['sum', 'avg']}});
            expect(rowAt(view, 'US')).toMatchObject({'Tech>>sum': 3, 'Energy>>sum': 3});
            expectMatchesFresh(view);
        });

        it('creates a store with cell fields declared and kept current', async () => {
            const cube = createCube(TRADES),
                view = pivotView(cube),
                store = autoDestroy(view.createStore({connect: true}));

            expect(store.getField('Tech>>sum')).toBeTruthy();
            expect(store.getById('root>>region=[US]').data['Tech>>sum']).toBe(3);

            await cube.updateDataAsync([trade(1, 'US', 'Tech', 'A', 11)]);
            expect(store.getById('root>>region=[US]').data['Tech>>sum']).toBe(13);

            await cube.updateDataAsync([trade(1, 'US', 'Health', 'A', 1)]);
            expect(store.getField('Health>>sum')).toBeTruthy();
            expect(store.getById('root>>region=[US]').data['Health>>sum']).toBe(1);
        });

        it("keeps a store's measure fields, with their spec, as paths change and on unpivot", async () => {
            const cube = createCube(TRADES),
                view = pivotView(cube),
                store = autoDestroy(view.createStore({connect: true})),
                measureField = store.getField('sum');

            await cube.updateDataAsync([trade(1, 'US', 'Health', 'A', 1)]);
            expect(store.getField('sum')).toBe(measureField);

            view.updateQuery({pivot: null});
            expect(store.getField('sum')).toBe(measureField);
            expect(store.getField('Health>>sum')).toBeFalsy();
        });

        it('rejects a measure without an aggregator or that is a dimension', () => {
            const cube = createCube(TRADES);

            expect(() =>
                cube.createView({
                    query: {...QUERY, pivot: {dimensions: ['sector'], measures: ['qty']}}
                })
            ).toThrow('must specify an aggregator');
            const withAggregatedDim = autoDestroy(
                new Cube({
                    fields: [
                        {name: 'region', isDimension: true},
                        {name: 'sector', isDimension: true},
                        {name: 'book', isDimension: true, aggregator: 'UNIQUE'}
                    ],
                    data: TRADES
                })
            );
            expect(() =>
                withAggregatedDim.createView({
                    query: {
                        dimensions: ['region'],
                        pivot: {dimensions: ['sector'], measures: ['book']}
                    }
                })
            ).toThrow('must not be a dimension');
        });
    });

    describe('pivot on a row dimension', () => {
        it('fills only the cell for the row value of a dimension on both axes', () => {
            const view = pivotView(createCube(TRADES), {
                pivot: {dimensions: ['region'], measures: ['sum']}
            });

            expect(pick(rowAt(view), 'US>>sum', 'EU>>sum')).toEqual({'US>>sum': 6, 'EU>>sum': 4});
            expect(pick(rowAt(view, 'US'), 'US>>sum', 'EU>>sum')).toEqual({
                'US>>sum': 6,
                'EU>>sum': null
            });
        });

        it('breaks down a parent row by the dimension of its child rows', () => {
            const view = pivotView(createCube(TRADES), {dimensions: ['region', 'sector']});

            expect(pick(rowAt(view, 'US'), 'Tech>>sum', 'Energy>>sum')).toEqual({
                'Tech>>sum': 1 + 2,
                'Energy>>sum': 3
            });
            expect(pick(rowAt(view, 'US', 'Tech'), 'Tech>>sum', 'Energy>>sum')).toEqual({
                'Tech>>sum': 1 + 2,
                'Energy>>sum': null
            });
        });

        it('keeps cells current as records tick and move between values', async () => {
            const query = {...QUERY, dimensions: ['region', 'sector']},
                cube = createCube(TRADES),
                view = pivotView(cube, query);

            await cube.updateDataAsync({update: [{...TRADES[0], qty: 10, sum: 10, avg: 10}]});
            expectMatchesFresh(view, query);

            await cube.updateDataAsync({
                update: [
                    {...TRADES[2], sector: 'Tech'},
                    {...TRADES[3], region: 'US'}
                ]
            });
            expectMatchesFresh(view, query);
            expect(rowAt(view, 'US', 'Tech')['Tech>>sum']).toBe(10 + 2 + 3 + 4);
        });
    });

    describe('pivot cells with a canAggregateFn', () => {
        it('blanks the cells of a group row the function excludes', () => {
            const view = pivotView(createCube(TRADES, dim => dim !== 'Total'));

            expect(pick(rowAt(view), 'sum', 'Tech>>sum')).toEqual({sum: null, 'Tech>>sum': null});
            expect(rowAt(view, 'US')['Tech>>sum']).toBe(1 + 2);
        });

        it('blanks the cells the function excludes by their pivot dimension', () => {
            const view = pivotView(createCube(TRADES, dim => dim !== 'sector'));

            expect(pick(rowAt(view, 'US'), 'sum', 'Tech>>sum')).toEqual({
                sum: 1 + 2 + 3,
                'Tech>>sum': null
            });
        });

        it('fills cells the function allows for their pivot values, under a row it excludes', () => {
            // e.g. a sum only meaningful within one sector, pivoted by sector.
            const view = pivotView(
                createCube(TRADES, (dim, val, appliedDims) => appliedDims.sector != null)
            );

            expect(pick(rowAt(view, 'US'), 'sum', 'Tech>>sum')).toEqual({
                sum: null,
                'Tech>>sum': 1 + 2
            });
            expect(rowAt(view)['Tech>>sum']).toBe(1 + 2 + 4);
        });

        it("passes each call the cell's dimension values on both axes", () => {
            const calls: PlainObject[] = [];
            pivotView(
                createCube(TRADES, (dimension, value, appliedDims) => {
                    calls.push({dimension, value, appliedDims});
                    return true;
                })
            );

            const usTech = {region: 'US', sector: 'Tech'};
            expect(calls).toContainEqual({dimension: 'region', value: 'US', appliedDims: usTech});
            expect(calls).toContainEqual({dimension: 'sector', value: 'Tech', appliedDims: usTech});
        });
    });
});

//------------------
// Test data
//------------------
const QUERY: QueryConfig = {
    dimensions: ['region'],
    includeRoot: true,
    omitRedundantNodes: false,
    pivot: {dimensions: ['sector'], measures: ['sum', 'avg']}
};

/** Two regions, two sectors, two books. EU has no Energy trades. */
const TRADES = [
    trade(1, 'US', 'Tech', 'A', 1),
    trade(2, 'US', 'Tech', 'B', 2),
    trade(3, 'US', 'Energy', 'A', 3),
    trade(4, 'EU', 'Tech', 'A', 4)
];

function trade(id: number, region: string, sector: string, book: string, qty: number): PlainObject {
    return {id, region, sector, book, qty, sum: qty, avg: qty};
}

function createCube(data: PlainObject[], sumCanAggregateFn: CanAggregateFn = null): Cube {
    return autoDestroy(
        new Cube({
            fields: [
                {name: 'region', isDimension: true},
                {name: 'sector', isDimension: true},
                {name: 'book', isDimension: true},
                {name: 'qty', type: 'int'},
                {
                    name: 'sum',
                    type: 'int',
                    aggregator: 'SUM',
                    canAggregateFn: sumCanAggregateFn
                },
                {name: 'avg', type: 'number', aggregator: 'AVG'}
            ],
            data
        })
    );
}

function pivotView(cube: Cube, overrides: Partial<QueryConfig> = {}): View {
    return autoDestroy(cube.createView({query: {...QUERY, ...overrides}, connect: true}));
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

/** Every aggregate row of the result, depth-first. */
function groupRows(view: View): ViewRowData[] {
    const ret: ViewRowData[] = [],
        visit = (row: ViewRowData) => {
            if (row.isCubeLeaf) return;
            ret.push(row);
            row.children?.forEach(visit);
        };
    view.result.rows.forEach(visit);
    return ret;
}

/** Sum of a row's top-level cells for one measure - absent cells count as nothing. */
function cellSum(view: View, row: ViewRowData, measure: string): number {
    return sumBy(view.result.paths, p => row[`${p.key}>>${measure}`] ?? 0);
}

/** Assert the View's rows, cells included, equal those of a fresh query of the same Cube. */
function expectMatchesFresh(view: View, query: QueryConfig = QUERY) {
    const names = [...view.fieldNames, ...view.result.cellFields.map(cf => cf.name)];
    expect(normalizeRows(view.result.rows, names)).toEqual(
        normalizeRows(view.cube.executeQuery(query), names)
    );
}

function normalizeRows(rows: ViewRowData[], fieldNames: string[]): PlainObject[] {
    if (!rows) return null;
    return sortBy(rows, 'id').map(row => ({
        ...pick(row, ['id', 'cubeRowType', 'cubeLabel', ...fieldNames]),
        children: normalizeRows(row.children, fieldNames)
    }));
}
