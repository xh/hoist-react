/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import {
    BucketSpec,
    Cube,
    type FilterLike,
    type QueryConfig,
    type ExternalAggregate,
    type View,
    type ViewRowData
} from '@xh/hoist/data';
import {autorun} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {LocalDate} from '@xh/hoist/utils/datetime';
import {pick} from 'lodash';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * Aggregates passed to a Cube for measures only the data source can roll up, such as VaR. Group
 * rows read them by the dimension values that define the group, so one external value serves every
 * View that reaches the same group, in any grouping order. A value that lands on the wrong row,
 * or goes stale, shows a wrong risk number with nothing to flag it.
 */
describe('Cube external aggregates', () => {
    beforeAll(() => initTestAppAsync());

    it('fills each group row with the value given for its dimension values', async () => {
        const cube = createCube(),
            view = connectView(cube);

        await loadAsync(cube);

        expect(rowAt(view).var95).toBe(100);
        expect(rowAt(view, 'US').var95).toBe(60);
        expect(rowAt(view, 'US', 'Tech').var95).toBe(45);
        expect(rowAt(view, 'EU', 'Tech').var95).toBe(30);
    });

    it('reuses values for the same groups when the grouping order changes', async () => {
        const cube = createCube(),
            view = connectView(cube, {dimensions: ['sector', 'region'], includeRoot: true});

        await loadAsync(cube);

        expect(rowAt(view, 'Tech').var95).toBe(70);
        expect(rowAt(view, 'Tech', 'US').var95).toBe(45);
        expect(rowAt(view, 'Energy').var95).toBeNull();
    });

    it('leaves leaf rows with their own values', async () => {
        const cube = createCube(),
            view = connectView(cube, {dimensions: ['region'], includeLeaves: true});

        await loadAsync(cube);

        const us = view.result.rows.find(it => it.cubeLabel === 'US');
        expect(us.children.map(it => it.var95)).toEqual([25, 30, 15]);
    });

    it('fills in values that arrive after the rows, and pushes them to connected stores', async () => {
        const cube = createCube(),
            view = connectView(cube),
            store = view.createStore({connect: true});
        onTestFinished(() => view.disconnectStore(store));
        await cube.loadDataAsync(POSITIONS);
        expect(rowAt(view, 'US').var95).toBeNull();

        await cube.updateExternalAggregatesAsync([{dims: {region: 'US'}, values: {var95: 60}}]);

        expect(rowAt(view, 'US').var95).toBe(60);
        expect(store.getById(rowAt(view, 'US').id).data.var95).toBe(60);
    });

    it('merges updated values by field, keeping the others', async () => {
        const cube = createCube(),
            view = connectView(cube);
        await loadAsync(cube, [{dims: {region: 'US'}, values: {var95: 60, retYtd: 0.05}}]);

        await cube.updateExternalAggregatesAsync([{dims: {region: 'US'}, values: {var95: 65}}]);

        expect(rowAt(view, 'US')).toMatchObject({var95: 65, retYtd: 0.05});
    });

    it('removes a value updated to null, and an entry left with no values', async () => {
        const cube = createCube(),
            view = connectView(cube);
        await loadAsync(cube, [{dims: {region: 'US'}, values: {var95: 60, retYtd: 0.05}}]);
        const entries = cube['_externalAggregates'];

        await cube.updateExternalAggregatesAsync([{dims: {region: 'US'}, values: {var95: null}}]);
        expect(rowAt(view, 'US')).toMatchObject({var95: null, retYtd: 0.05});

        await cube.updateExternalAggregatesAsync([{dims: {region: 'US'}, values: {retYtd: null}}]);
        expect(rowAt(view, 'US')).toMatchObject({var95: null, retYtd: null});
        expect(entries.size).toBe(0);
    });

    it('keeps values through a leaf update applied in place', async () => {
        const cube = createCube(),
            view = connectView(cube);
        await loadAsync(cube);

        await cube.updateDataAsync([{...POSITIONS[0], mktVal: 999}]);

        expect(view.diagnostics.update.last.type).toBe('dataOnly');
        expect(rowAt(view, 'US', 'Tech').var95).toBe(45);
    });

    it('keeps values through a reload of the data', async () => {
        const cube = createCube(),
            view = connectView(cube);
        await loadAsync(cube);

        await cube.loadDataAsync(POSITIONS.slice(0, 3));

        expect(rowAt(view).var95).toBe(100);
        expect(rowAt(view, 'US').var95).toBe(60);
        expect(rowAt(view, 'EU')).toBeUndefined();
    });

    it('fills a new grouping once its values arrive', async () => {
        const cube = createCube(),
            view = connectView(cube, {dimensions: ['region'], includeRoot: true}),
            store = view.createStore({connect: true});
        onTestFinished(() => view.disconnectStore(store));
        await loadAsync(
            cube,
            AGGREGATES.filter(it => !('sector' in it.dims))
        );

        view.updateQuery({dimensions: ['sector']});
        expect(rowAt(view).var95).toBe(100);
        expect(rowAt(view, 'Tech').var95).toBeNull();

        await cube.updateExternalAggregatesAsync([{dims: {sector: 'Tech'}, values: {var95: 70}}]);
        expect(store.getById(rowAt(view, 'Tech').id).data.var95).toBe(70);
    });

    it('changes an observed result only inside an action, on a load and on an update', async () => {
        const cube = createCube(),
            view = connectView(cube),
            results = [];
        // Observed, so MobX's strict mode flags a change outside an action, which fails the test.
        const dispose = autorun(() => results.push(view.result));
        onTestFinished(dispose);

        await loadAsync(cube);
        await cube.updateExternalAggregatesAsync([
            {dims: {region: 'US', sector: 'Tech'}, values: {var95: 48}}
        ]);

        expect(rowAt(view, 'US', 'Tech').var95).toBe(48);
        expect(results.length).toBeGreaterThan(1);
    });

    it('replaces all values on a load of external aggregates', async () => {
        const cube = createCube(),
            view = connectView(cube);
        await loadAsync(cube);

        await cube.loadExternalAggregatesAsync([{dims: {}, values: {var95: 90}}]);
        expect(rowAt(view).var95).toBe(90);
        expect(rowAt(view, 'US').var95).toBeNull();

        await cube.loadExternalAggregatesAsync([]);
        expect(rowAt(view).var95).toBeNull();
    });

    it('clears data, values and info on clearAsync', async () => {
        const cube = createCube(),
            view = connectView(cube);
        await cube.loadDataAsync(POSITIONS, {asOf: 1});
        await cube.loadExternalAggregatesAsync(AGGREGATES, {riskAsOf: 2});

        await cube.clearAsync();

        expect(cube.info).toEqual({});
        await cube.loadDataAsync(POSITIONS);
        expect(rowAt(view).var95).toBeNull();
    });

    it('matches dimension values parsed by their field type', async () => {
        const cube = createCube(),
            view = connectView(cube, {dimensions: ['asOf']});

        await loadAsync(cube, [{dims: {asOf: '2026-11-17'}, values: {var95: 100}}]);

        expect(view.result.rows[0]).toMatchObject({asOf: LocalDate.get('2026-11-17'), var95: 100});
    });

    it('fills group rows of a filtered View from values for the filter and group together', async () => {
        const cube = createCube(),
            view = connectView(cube, {
                dimensions: ['region'],
                includeRoot: true,
                filter: {field: 'sector', op: '=', value: 'Tech'}
            });

        await loadAsync(cube);

        expect(rowAt(view).var95).toBe(70);
        expect(rowAt(view, 'US').var95).toBe(45);
    });

    it('reads values for the new filter when a filter change keeps the same rows', async () => {
        const cube = createCube(),
            view = connectView(cube, {dimensions: ['region'], includeRoot: true});
        await loadAsync(cube);
        expect(rowAt(view).var95).toBe(100);

        view.setFilter({field: 'asOf', op: '=', value: '2026-11-17'});
        expect(rowAt(view).var95).toBeNull();

        view.setFilter({field: 'sector', op: '=', value: ['Tech', 'Energy']});
        expect(rowAt(view).var95).toBeNull();
    });

    it('fills pivot cells from values for their group and pivot dimensions together', async () => {
        const cube = createCube(),
            view = connectView(cube, PIVOT_QUERY);
        await loadAsync(cube);

        expect(pick(rowAt(view), 'var95', 'Tech>>var95')).toEqual({var95: 100, 'Tech>>var95': 70});
        expect(pick(rowAt(view, 'US'), 'var95', 'Tech>>var95', 'Energy>>var95')).toEqual({
            var95: 60,
            'Tech>>var95': 45,
            'Energy>>var95': 15
        });
        expect(rowAt(view, 'US')['Tech>>mktVal']).toBe(30);
    });

    it('pushes values that arrive after the rows to pivot cells and connected stores', async () => {
        const cube = createCube(),
            view = connectView(cube, PIVOT_QUERY),
            store = view.createStore({connect: true});
        onTestFinished(() => view.disconnectStore(store));
        await cube.loadDataAsync(POSITIONS);
        expect(rowAt(view, 'US')['Tech>>var95']).toBeNull();

        await cube.updateExternalAggregatesAsync([
            {dims: {region: 'US', sector: 'Tech'}, values: {var95: 45}}
        ]);

        const us = rowAt(view, 'US');
        expect(us['Tech>>var95']).toBe(45);
        expect(store.getById(us.id).data['Tech>>var95']).toBe(45);
    });

    it('fills pivot cells of a filtered View from values for the filter, group and path', async () => {
        const cube = createCube(),
            view = connectView(cube, {
                ...PIVOT_QUERY,
                filter: {field: 'asOf', op: '=', value: '2026-11-17'}
            });
        await loadAsync(cube, [
            {dims: {region: 'US', sector: 'Tech'}, values: {var95: 45}},
            {dims: {asOf: '2026-11-17', region: 'US', sector: 'Tech'}, values: {var95: 40}}
        ]);

        expect(rowAt(view, 'US')['Tech>>var95']).toBe(40);
    });

    it('fills a pivot cell for an empty pivot value from the value given for null', async () => {
        const cube = createCube(),
            view = connectView(cube, PIVOT_QUERY);
        await cube.loadDataAsync([...POSITIONS, {id: 5, region: 'US', sector: '', var95: 5}]);
        await cube.loadExternalAggregatesAsync([
            {dims: {region: 'US', sector: null}, values: {var95: 9}}
        ]);

        const empty = view.result.paths.find(it => it.isEmpty);
        expect(rowAt(view, 'US')[`${empty.key}>>var95`]).toBe(9);
    });

    it('reads values for the new pivot dimension when it shares its values with the old', async () => {
        const cube = autoDestroy(
                new Cube({
                    fields: [
                        {name: 'buyer', isDimension: true},
                        {name: 'seller', isDimension: true},
                        {name: 'var95', type: 'number', aggregator: 'EXTERNAL'}
                    ]
                })
            ),
            view = connectView(cube, {
                dimensions: [],
                includeRoot: true,
                pivot: {dimensions: ['buyer'], measures: ['var95']}
            });
        await cube.loadDataAsync(
            [
                {id: 1, buyer: 'A', seller: 'B'},
                {id: 2, buyer: 'B', seller: 'A'}
            ],
            {},
            {
                externalAggregates: [
                    {dims: {buyer: 'A'}, values: {var95: 1}},
                    {dims: {seller: 'A'}, values: {var95: 2}}
                ]
            }
        );
        expect(rowAt(view)['A>>var95']).toBe(1);

        view.updateQuery({pivot: {dimensions: ['seller'], measures: ['var95']}});

        expect(view.result.paths[0].dimension.name).toBe('seller');
        expect(rowAt(view)['A>>var95']).toBe(2);
    });

    it('reads no values on the pivot cells of a bucket row', async () => {
        const cube = createCube(),
            view = connectView(cube, {
                ...PIVOT_QUERY,
                bucketSpecFn: rows =>
                    rows[0]?.isAggregate
                        ? new BucketSpec({name: 'size', bucketFn: () => 'All'})
                        : null
            });
        await loadAsync(cube);

        const [bucket] = rowAt(view).children,
            us = bucket.children.find(it => it.cubeLabel === 'US');
        expect(bucket.cubeRowType).toBe('bucket');
        expect(bucket['Tech>>var95']).toBeNull();
        expect(us['Tech>>var95']).toBe(45);
    });

    it('reads no values on a pivot that excludes empty pivot values', async () => {
        const cube = createCube(),
            view = connectView(cube, {
                dimensions: ['region'],
                includeRoot: true,
                pivot: {dimensions: ['sector'], measures: ['mktVal'], excludeEmptyPivotValues: true}
            });
        await loadAsync(cube);

        expect(rowAt(view, 'US').var95).toBeNull();
    });

    it('shows values updated while a row was filtered out once it returns', async () => {
        const cube = createCube(),
            view = connectView(cube, {dimensions: ['region'], includeRoot: true});
        await loadAsync(cube);

        view.setFilter({field: 'region', op: '=', value: 'EU'});
        await cube.updateExternalAggregatesAsync([{dims: {region: 'US'}, values: {var95: 99}}]);
        view.setFilter(null);

        expect(rowAt(view, 'US').var95).toBe(99);
    });

    it('publishes data and external aggregates loaded together in one result', async () => {
        const cube = createCube(),
            view = connectView(cube, {dimensions: ['region'], includeRoot: true});
        await loadAsync(cube);
        const seen = [];
        const dispose = autorun(() =>
            seen.push({hasEU: !!rowAt(view, 'EU'), us: rowAt(view, 'US')?.var95})
        );
        onTestFinished(dispose);
        seen.length = 0;

        await cube.loadDataAsync(
            POSITIONS.slice(0, 3),
            {},
            {externalAggregates: [{dims: {region: 'US'}, values: {var95: 61}}]}
        );

        expect(seen).toEqual([{hasEU: false, us: 61}]);
    });

    it('leaves data, values and info as they were when an aggregate fails to parse', async () => {
        const cube = createCube(),
            view = connectView(cube, {dimensions: ['region'], includeRoot: true});
        await cube.loadDataAsync(POSITIONS, {asOf: 1});
        await cube.loadExternalAggregatesAsync(AGGREGATES, {riskAsOf: 2});

        await expect(
            cube.loadDataAsync(
                POSITIONS.slice(0, 3),
                {asOf: 3},
                {externalAggregates: [{dims: {asOf: 'not-a-date'}, values: {var95: 1}}]}
            )
        ).rejects.toThrow();

        expect(cube.store.count).toBe(POSITIONS.length);
        expect(cube.info).toEqual({asOf: 1, riskAsOf: 2});
        expect(rowAt(view, 'US').var95).toBe(60);
    });

    it('applies external aggregates loaded with data, to rows a full update reuses', async () => {
        const cube = createCube(),
            view = connectView(cube, {dimensions: ['region'], includeRoot: true}),
            [us, eu] = [POSITIONS[0], POSITIONS[3]];
        await cube.loadDataAsync([us, eu], {}, {externalAggregates: AGGREGATES});

        // EU gets new leaves, too many to apply as a delta, while US keeps its own.
        await cube.loadDataAsync(
            [us, {...eu, id: 5}, {...eu, id: 6}],
            {},
            {externalAggregates: [{dims: {region: 'US'}, values: {var95: 61}}]}
        );

        expect(view.diagnostics.load.last.type).toBe('fullUpdate');
        expect(rowAt(view, 'US').var95).toBe(61);
    });

    it('applies external aggregates loaded with unchanged data', async () => {
        const cube = createCube(),
            view = connectView(cube);
        await loadAsync(cube);

        await cube.loadDataAsync(
            POSITIONS,
            {},
            {externalAggregates: [{dims: {region: 'US', sector: 'Tech'}, values: {var95: 48}}]}
        );

        expect(rowAt(view, 'US', 'Tech').var95).toBe(48);
        expect(rowAt(view, 'US').var95).toBeNull();
    });

    it('shows values updated while the View was disconnected once it reconnects', async () => {
        const cube = createCube(),
            view = connectView(cube, {dimensions: ['region'], includeRoot: true});
        await loadAsync(cube);

        view.disconnect();
        await cube.updateExternalAggregatesAsync([{dims: {region: 'US'}, values: {var95: 99}}]);
        view.connect();

        expect(rowAt(view, 'US').var95).toBe(99);
    });
});

describe('Cube info', () => {
    beforeAll(() => initTestAppAsync());

    it('merges the info given with the data and with the external aggregates', async () => {
        const cube = createCube(),
            view = connectView(cube);

        await cube.loadDataAsync(POSITIONS, {asOf: 1});
        await cube.loadExternalAggregatesAsync(AGGREGATES, {riskAsOf: 2});

        expect(cube.info).toEqual({asOf: 1, riskAsOf: 2});
        expect(view.info).toEqual({asOf: 1, riskAsOf: 2});
    });

    it('replaces the info for external aggregates loaded with the data', async () => {
        const cube = createCube();
        await cube.loadDataAsync(POSITIONS, {asOf: 1});
        await cube.loadExternalAggregatesAsync(AGGREGATES, {riskAsOf: 2});

        await cube.loadDataAsync(POSITIONS, {asOf: 3}, {externalAggregates: AGGREGATES});
        expect(cube.info).toEqual({asOf: 3});

        await cube.loadDataAsync(
            POSITIONS,
            {asOf: 4},
            {externalAggregates: AGGREGATES, externalInfo: {riskAsOf: 5}}
        );
        expect(cube.info).toEqual({asOf: 4, riskAsOf: 5});
    });

    it("replaces only its own source's info on each load", async () => {
        const cube = createCube();
        await cube.loadDataAsync(POSITIONS, {asOf: 1, source: 'feed'});
        await cube.loadExternalAggregatesAsync(AGGREGATES, {riskAsOf: 2});

        await cube.loadDataAsync(POSITIONS, {asOf: 3});
        expect(cube.info).toEqual({asOf: 3, riskAsOf: 2});

        await cube.loadExternalAggregatesAsync([], {riskRun: 'r2'});
        expect(cube.info).toEqual({asOf: 3, riskRun: 'r2'});
    });

    it('merges info updates into their own source, and passes them to Views', async () => {
        const cube = createCube(),
            view = connectView(cube);
        await cube.loadDataAsync(POSITIONS, {asOf: 1});
        await cube.loadExternalAggregatesAsync(AGGREGATES, {riskAsOf: 2});

        await cube.updateExternalAggregatesAsync([], {riskRun: 'r2'});
        expect(view.info).toEqual({asOf: 1, riskAsOf: 2, riskRun: 'r2'});

        await cube.updateDataAsync([], {asOf: 3});
        await cube.loadExternalAggregatesAsync(AGGREGATES);
        expect(view.info).toEqual({asOf: 3});
    });
});

describe('View.groupShape', () => {
    beforeAll(() => initTestAppAsync());

    it('lists each grouping level, and the grand total when the query includes the root', () => {
        const view = connectView(createCube(), {
            dimensions: ['region', 'sector'],
            includeRoot: true
        });

        expect(view.groupShape).toEqual({
            groupings: [[], ['region'], ['region', 'sector']],
            cellGroupings: [],
            filterDims: {}
        });
    });

    it('gives the dimension values fixed by single-value equality filters', () => {
        const view = connectView(createCube(), {
            dimensions: ['region'],
            filter: {
                op: 'AND',
                filters: [
                    {field: 'sector', op: '=', value: 'Tech'},
                    {field: 'asOf', op: '=', value: ['2026-11-17']}
                ]
            }
        });

        expect(view.groupShape).toEqual({
            groupings: [['region']],
            cellGroupings: [],
            filterDims: {sector: 'Tech', asOf: LocalDate.get('2026-11-17')}
        });
    });

    it('lists the groupings of pivot cells in a pivoted View', () => {
        const view = connectView(createCube(), {
            dimensions: ['region'],
            includeRoot: true,
            pivot: {dimensions: ['sector', 'asOf'], measures: ['var95']}
        });

        expect(view.groupShape.cellGroupings).toEqual([
            ['sector'],
            ['sector', 'asOf'],
            ['region', 'sector'],
            ['region', 'sector', 'asOf']
        ]);
    });

    it('lists each grouping of pivot cells once when a dimension is on both axes', () => {
        const view = connectView(createCube(), {
            dimensions: ['region', 'sector'],
            pivot: {dimensions: ['sector'], measures: ['var95']}
        });

        expect(view.groupShape.cellGroupings).toEqual([['region', 'sector']]);
    });

    it('fills a pivot cell on a row dimension from the entry for its dimension values', async () => {
        const cube = createCube(),
            view = connectView(cube, {
                dimensions: ['region', 'sector'],
                includeRoot: true,
                pivot: {dimensions: ['sector'], measures: ['var95']}
            });
        await loadAsync(cube);

        expect(pick(rowAt(view, 'US'), 'Tech>>var95', 'Energy>>var95')).toEqual({
            'Tech>>var95': 45,
            'Energy>>var95': 15
        });
        expect(pick(rowAt(view, 'US', 'Tech'), 'Tech>>var95', 'Energy>>var95')).toEqual({
            'Tech>>var95': 45,
            'Energy>>var95': null
        });
    });

    it.each<[string, FilterLike]>([
        ['a list of values', {field: 'sector', op: '=', value: ['Tech', 'Energy']}],
        ['an operator other than =', {field: 'sector', op: '!=', value: 'Tech'}],
        ['a filter on a measure', {field: 'mktVal', op: '=', value: 0}],
        [
            'an OR',
            {
                op: 'OR',
                filters: [
                    {field: 'sector', op: '=', value: 'Tech'},
                    {field: 'region', op: '=', value: 'US'}
                ]
            }
        ]
    ])('has null filterDims, and blank group rows, for a filter with %s', async (_, filter) => {
        const cube = createCube(),
            view = connectView(cube, {dimensions: ['region'], includeRoot: true, filter});

        await loadAsync(cube);

        expect(view.groupShape).toEqual({
            groupings: [[], ['region']],
            cellGroupings: [],
            filterDims: null
        });
        expect(rowAt(view).var95).toBeNull();
    });
});

//------------------
// Test data
//------------------
const QUERY: QueryConfig = {dimensions: ['region', 'sector'], includeRoot: true};

const PIVOT_QUERY: QueryConfig = {
    dimensions: ['region'],
    includeRoot: true,
    pivot: {dimensions: ['sector'], measures: ['mktVal', 'var95']}
};

const POSITIONS: PlainObject[] = [
    {id: 1, asOf: '2026-11-17', region: 'US', sector: 'Tech', mktVal: 10, var95: 25},
    {id: 2, asOf: '2026-11-17', region: 'US', sector: 'Tech', mktVal: 20, var95: 30},
    {id: 3, asOf: '2026-11-17', region: 'US', sector: 'Energy', mktVal: 5, var95: 15},
    {id: 4, asOf: '2026-11-17', region: 'EU', sector: 'Tech', mktVal: 8, var95: 30}
];

// External values, deliberately unlike any sum of the leaves.
const AGGREGATES: ExternalAggregate[] = [
    {dims: {}, values: {var95: 100}},
    {dims: {region: 'US'}, values: {var95: 60}},
    {dims: {region: 'EU'}, values: {var95: 30}},
    {dims: {region: 'US', sector: 'Tech'}, values: {var95: 45}},
    {dims: {region: 'US', sector: 'Energy'}, values: {var95: 15}},
    {dims: {region: 'EU', sector: 'Tech'}, values: {var95: 30}},
    {dims: {sector: 'Tech'}, values: {var95: 70}}
];

function createCube(): Cube {
    return autoDestroy(
        new Cube({
            fields: [
                {name: 'asOf', type: 'localDate', isDimension: true},
                {name: 'region', isDimension: true},
                {name: 'sector', isDimension: true},
                {name: 'mktVal', type: 'number', aggregator: 'SUM'},
                {name: 'var95', type: 'number', aggregator: 'EXTERNAL'},
                {name: 'retYtd', type: 'number', aggregator: 'EXTERNAL'}
            ]
        })
    );
}

function connectView(cube: Cube, query: QueryConfig = QUERY): View {
    return autoDestroy(cube.createView({query, connect: true}));
}

function autoDestroy<T extends {destroy(): void}>(obj: T): T {
    onTestFinished(() => obj.destroy());
    return obj;
}

/** Load POSITIONS, then the given external aggregates. */
async function loadAsync(cube: Cube, aggregates: ExternalAggregate[] = AGGREGATES) {
    await cube.loadDataAsync(POSITIONS);
    await cube.loadExternalAggregatesAsync(aggregates);
}

/** The row at a path of dimension labels below the grand total - the total itself if none. */
function rowAt(view: View, ...labels: string[]): ViewRowData {
    let [row] = view.result.rows;
    for (const label of labels) row = row?.children?.find(it => it.cubeLabel === label);
    return row;
}
