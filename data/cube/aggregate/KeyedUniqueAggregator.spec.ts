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
    type CubeFieldSpec,
    type FilterLike,
    type KeyedUniqueAggregatorConfig,
    type QueryConfig,
    type View,
    type ViewRowData
} from '@xh/hoist/data';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {isNil, omitBy, pick, times} from 'lodash';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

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

        it('shows its value on any row whose leaves share it, with useNonStructuralKey', () => {
            const view = connectView(createCube({useNonStructuralKey: true}), {
                dimensions: ['style'],
                includeRoot: true
            });

            expect(navByPath(view)).toEqual({Total: null, Growth: null, Value: 500});
        });

        it('shows its value on every row of a View whose filter pins the key', () => {
            const view = connectView(createCube(), {
                dimensions: ['sector'],
                includeRoot: true,
                filter: [
                    {field: 'fund', op: '=', value: 'A'},
                    {field: 'style', op: '!=', value: 'Value'}
                ]
            });

            expect(navByPath(view)).toEqual({Total: 1000, Energy: 1000, Tech: 1000});
        });

        it.each<[string, FilterLike]>([
            ['a list of values', {field: 'fund', op: '=', value: ['A', 'C']}],
            ['another operator', {field: 'fund', op: '!=', value: 'B'}],
            [
                'an OR',
                {
                    op: 'OR',
                    filters: [
                        {field: 'fund', op: '=', value: 'A'},
                        {field: 'sector', op: '=', value: 'Energy'}
                    ]
                }
            ],
            ['a function', {key: 'fundA', testFn: rec => rec.data.fund == 'A'}]
        ])('does not treat %s as pinning the key', (_, filter) => {
            const view = connectView(createCube(), {
                dimensions: ['sector'],
                includeRoot: true,
                filter
            });

            expect(navByPath(view).Tech).toBeNull();
        });

        it('follows a filter change that pins or frees the key over the same leaves', () => {
            const view = connectView(createCube(), {
                dimensions: ['sector'],
                filter: {field: 'fund', op: '=', value: 'A'}
            });
            expect(navByPath(view)).toEqual({Energy: 1000, Tech: 1000});

            view.setFilter({field: 'fund', op: '=', value: ['A', 'Z']});
            expect(navByPath(view)).toEqual({Energy: null, Tech: null});

            view.setFilter({field: 'fund', op: '=', value: 'A'});
            expect(navByPath(view)).toEqual({Energy: 1000, Tech: 1000});
        });

        it('shows its value in the cells of a pivoted View whose filter pins the key', () => {
            const view = connectView(createCube(), {
                dimensions: ['style'],
                includeRoot: true,
                filter: {field: 'fund', op: '=', value: 'A'},
                pivot: {dimensions: ['sector'], measures: ['nav']}
            });

            expect(navCellsByPath(view).Growth).toEqual({
                nav: 1000,
                'Energy>>nav': 1000,
                'Tech>>nav': 1000
            });
        });

        it('tells keys apart by the key fields, not by their values', async () => {
            const cube = createCube({useNonStructuralKey: true}),
                view = connectView(cube, {dimensions: ['sector'], includeRoot: true});

            await cube.updateDataAsync([position(5, 'C', 'Energy', 1000)]);

            expect(navByPath(view).Energy).toBeNull();
        });
    });

    describe('values within a key', () => {
        it('show null for a key whose leaves disagree', async () => {
            const cube = createCube({acrossKeys: 'SUM'}),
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
            const cube = createCube({acrossKeys: 'SUM'}),
                view = connectView(cube, {dimensions: ['fund'], includeRoot: true});

            await cube.updateDataAsync([position(2, 'A', 'Energy', null)]);

            expect(navByPath(view)).toEqual({Total: 1800, A: 1000, B: 500, C: 300});
        });
    });

    describe('several keys', () => {
        it('combine each key once with acrossKeys, at the root and every other level', () => {
            const view = connectView(createCube({acrossKeys: 'SUM'}), {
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

        it.each([
            ['AVG', 600],
            ['MIN', 300],
            ['MAX', 1000]
        ] as const)('combine with %s', (acrossKeys, expected) => {
            const view = connectView(createCube({acrossKeys}), {
                dimensions: ['fund'],
                includeRoot: true
            });

            expect(navByPath(view).Total).toBe(expected);
        });
    });

    describe('in a pivoted View', () => {
        it("shows the key's value in cells under a pivot column of the key", () => {
            const view = connectView(createCube(), {
                dimensions: ['sector'],
                includeRoot: true,
                pivot: {dimensions: ['fund'], measures: ['nav']}
            });

            expect(navCellsByPath(view)).toEqual({
                Total: {nav: null, 'A>>nav': 1000, 'B>>nav': 500, 'C>>nav': 300},
                Energy: {nav: null, 'A>>nav': 1000, 'C>>nav': 300},
                Tech: {nav: null, 'A>>nav': 1000, 'B>>nav': 500}
            });
        });

        it("shows the key's value in every cell of a row grouped by the key", () => {
            const view = connectView(createCube(), {
                dimensions: ['fund'],
                includeRoot: true,
                pivot: {dimensions: ['sector'], measures: ['nav']}
            });

            expect(navCellsByPath(view)).toEqual({
                Total: {nav: null},
                A: {nav: 1000, 'Energy>>nav': 1000, 'Tech>>nav': 1000},
                B: {nav: 500, 'Tech>>nav': 500},
                C: {nav: 300, 'Energy>>nav': 300}
            });
        });

        it('combines several keys in a cell with acrossKeys', () => {
            const view = connectView(createCube({acrossKeys: 'SUM'}), {
                dimensions: ['style'],
                includeRoot: true,
                pivot: {dimensions: ['sector'], measures: ['nav']}
            });

            expect(navCellsByPath(view)).toEqual({
                Total: {nav: 1800, 'Energy>>nav': 1300, 'Tech>>nav': 1500},
                Growth: {nav: 1300, 'Energy>>nav': 1300, 'Tech>>nav': 1000},
                Value: {nav: 500, 'Tech>>nav': 500}
            });
        });
    });

    it('follows a leaf that moves to another key in place', async () => {
        const cube = createCube({acrossKeys: 'SUM'}),
            view = connectView(cube, {dimensions: ['sector'], includeRoot: true});

        await cube.updateDataAsync([position(5, 'B', 'Energy')]);

        expect(view.diagnostics.update.last.type).toBe('dataOnly');
        expect(navByPath(view)).toEqual({Total: 1500, Energy: 1500, Tech: 1500});
    });

    it('follows an update to the value in place', async () => {
        const cube = createCube({acrossKeys: 'SUM'}),
            view = connectView(cube, {dimensions: ['fund'], includeRoot: true});

        await cube.updateDataAsync([position(3, 'B', 'Tech', 600), position(4, 'B', 'Tech', 600)]);

        expect(view.diagnostics.update.last.type).toBe('dataOnly');
        expect(navByPath(view)).toEqual({Total: 1900, A: 1000, B: 600, C: 300});
    });

    describe('kept current by updates in place', () => {
        it('shows the new value once every leaf of a key has it, and null until then', async () => {
            const cube = createCube({acrossKeys: 'SUM'}),
                view = connectView(cube, {dimensions: ['fund', 'sector'], includeRoot: true});

            await updateInPlace(view, [position(3, 'B', 'Tech', 600)]);
            expect(navByPath(view)).toMatchObject({Total: null, B: null, 'B/Tech': null});

            await updateInPlace(view, [position(4, 'B', 'Tech', 600)]);
            expect(navByPath(view)).toMatchObject({Total: 1900, B: 600, 'B/Tech': 600});
        });

        it('drops and restores a key whose leaves all lose their value', async () => {
            const cube = createCube({acrossKeys: 'SUM'}),
                view = connectView(cube, {dimensions: ['fund'], includeRoot: true});

            await updateInPlace(view, [position(3, 'B', 'Tech', null)]);
            expect(navByPath(view)).toMatchObject({Total: 1800, B: 500});

            await updateInPlace(view, [position(4, 'B', 'Tech', null)]);
            expect(navByPath(view)).toMatchObject({Total: 1300, B: null});

            await updateInPlace(view, [position(4, 'B', 'Tech', 700)]);
            expect(navByPath(view)).toMatchObject({Total: 2000, B: 700});
        });

        it('follows leaves that move to a key with another value, and back', async () => {
            const cube = createCube({acrossKeys: 'SUM'}),
                view = connectView(cube, {dimensions: ['sector'], includeRoot: true});

            await updateInPlace(view, [position(5, 'A', 'Energy', 300)]);
            expect(navByPath(view)).toEqual({Total: null, Energy: null, Tech: 1500});

            await updateInPlace(view, [position(5, 'C', 'Energy', 300)]);
            expect(navByPath(view)).toEqual({Total: 1800, Energy: 1300, Tech: 1500});
        });

        it('treats equal Dates as one value', async () => {
            const date = (day: number) => new Date(2026, 0, day),
                cube = createCube({}, {type: 'date'}),
                view = connectView(cube, {dimensions: ['fund']});

            await updateInPlace(
                view,
                [3, 4].map(id => position(id, 'B', 'Tech', date(1)))
            );
            expect(navByPath(view).B).toEqual(date(1));

            await updateInPlace(view, [position(3, 'B', 'Tech', date(2))]);
            expect(navByPath(view).B).toBeNull();

            await updateInPlace(view, [position(4, 'B', 'Tech', date(2))]);
            expect(navByPath(view).B).toEqual(date(2));
        });

        it('includes leaves under a child row that does not aggregate the field', async () => {
            const cube = createCube(
                    {acrossKeys: 'SUM'},
                    {canAggregateFn: (dim, val) => val !== 'Energy'}
                ),
                view = connectView(cube, {dimensions: ['sector'], includeRoot: true});
            expect(navByPath(view)).toEqual({Total: 1800, Energy: null, Tech: 1500});

            // The Energy row passes no update up, so Total sees its leaf only by reading it again.
            await updateInPlace(view, [
                position(2, 'A', 'Energy', 1100),
                position(1, 'A', 'Tech', 1100)
            ]);
            expect(navByPath(view)).toEqual({Total: 1900, Energy: null, Tech: 1600});
        });

        it('does not drift over many fractional updates', async () => {
            const cube = createCube({acrossKeys: 'SUM'}),
                query = {dimensions: ['sector', 'fund'], includeRoot: true},
                view = connectView(cube, query);

            for (let i = 1; i <= 300; i++) {
                await updateInPlace(
                    view,
                    [3, 4].map(id => position(id, 'B', 'Tech', i / 7))
                );
            }
            expect(navByPath(view)).toEqual(navByPath(connectView(cube, query)));
        });

        it('does not re-aggregate a row for each changed leaf', async () => {
            const cube = createCube({acrossKeys: 'SUM'}),
                view = connectView(cube, {
                    dimensions: ['fund'],
                    includeRoot: true,
                    pivot: {dimensions: ['sector'], measures: ['nav']}
                }),
                aggregate = vi.spyOn(cube.getField('nav').aggregator, 'aggregate');

            await updateInPlace(
                view,
                [3, 4].map(id => position(id, 'B', 'Tech', 600))
            );

            expect(navByPath(view)).toMatchObject({Total: 1900, B: 600});
            expect(aggregate).not.toHaveBeenCalled();
        });
    });

    // Each run mixes updates in place with ones that rebuild rows, and reuses rows across both.
    describe('matches a newly built View after any series of updates', () => {
        const queries: Record<string, QueryConfig> = {
            'grouped by key, then sector': {dimensions: ['fund', 'sector']},
            'grouped by sector, then style': {dimensions: ['sector', 'style']},
            'pivoted by key': {
                dimensions: ['sector'],
                pivot: {dimensions: ['fund'], measures: ['nav']}
            },
            'pivoted by sector and style': {
                dimensions: ['style'],
                pivot: {dimensions: ['sector', 'style'], measures: ['nav']}
            }
        };
        const configs: Partial<KeyedUniqueAggregatorConfig>[] = [
            {},
            {useNonStructuralKey: true},
            {acrossKeys: 'SUM'},
            {acrossKeys: 'AVG'},
            {acrossKeys: 'MIN'},
            {acrossKeys: 'MAX'}
        ];

        describe.each(Object.keys(queries))('%s', name => {
            it.each(configs)('with %j', async config => {
                const random = seededRandom(name.length * 100 + configs.indexOf(config)),
                    pickOne = <T>(vals: T[]): T => vals[Math.floor(random() * vals.length)],
                    funds = ['A', 'B', 'C'],
                    sectors = ['Tech', 'Energy', 'Health'],
                    randomPosition = (id: number) =>
                        position(id, pickOne(funds), pickOne(sectors), pickOne([100, 200, null]));

                let nextId = 100;
                const cube = createCube(config);
                await cube.updateDataAsync({add: times(25, () => randomPosition(nextId++))});

                const query = {includeRoot: true, ...queries[name]},
                    view = connectView(cube, query),
                    positions = (): PlainObject[] =>
                        cube.store.allRecords.map(it => ({...it.data, id: it.id})),
                    updateTypes = new Set<string>();

                const setNav = () => {
                    const fund = pickOne(funds),
                        nav = pickOne([100, 200, 300, null]);
                    return positions()
                        .filter(it => it.fund === fund)
                        .map(it => ({...it, nav}));
                };
                const changes = [
                    // Weighted to the common case - a new value for all leaves of a key.
                    () => ({update: setNav()}),
                    () => ({update: setNav()}),
                    () => ({update: sampleBy(positions(), random).map(it => ({...it, nav: 100}))}),
                    () => ({
                        update: sampleBy(positions(), random).map(it => ({
                            ...it,
                            fund: pickOne(funds)
                        }))
                    }),
                    () => ({add: [randomPosition(nextId++)]}),
                    () => ({remove: [pickOne(positions()).id]})
                ];

                let filter: FilterLike = null;
                for (let i = 0; i < 60; i++) {
                    if (random() < 0.1) {
                        filter = pickOne([null, {field: 'fund', op: '=', value: 'A'}]);
                        view.setFilter(filter);
                    } else {
                        await cube.updateDataAsync(pickOne(changes)());
                        updateTypes.add(view.diagnostics.update.last?.type);
                    }

                    const fresh = cube.createView({query: {...query, filter}});
                    expect(navCellsByPath(view), `after change ${i}`).toEqual(
                        navCellsByPath(fresh)
                    );
                    fresh.destroy();
                }
                expect(updateTypes).toContain('dataOnly');
                expect(updateTypes).toContain('fullUpdate');
            });
        });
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
function position(id: number, fund: string, sector: string, nav: unknown = NAV[fund]): PlainObject {
    return {id, fund, sector, style: STYLE[fund], nav};
}

function createCube(
    opts: Partial<KeyedUniqueAggregatorConfig> = {},
    navField: Partial<CubeFieldSpec> = {}
): Cube {
    const cube = new Cube({
        fields: [
            {name: 'fund', isDimension: true},
            {name: 'sector', isDimension: true},
            {name: 'style', isDimension: true},
            {
                name: 'nav',
                type: 'number',
                aggregator: new KeyedUniqueAggregator({keyFields: ['fund'], ...opts}),
                ...navField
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

// Update the View's Cube, checking that the View adjusts its rows rather than rebuilding them.
async function updateInPlace(view: View, update: PlainObject[]) {
    await view.cube.updateDataAsync(update);
    expect(view.diagnostics.update.last.type).toBe('dataOnly');
}

// A repeatable random number generator, so that a failure can be reproduced.
function seededRandom(seed: number): () => number {
    return () => {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
    };
}

function sampleBy<T>(vals: T[], random: () => number): T[] {
    return vals.filter(() => random() < 0.3);
}

// NAV by the path of labels to each row, as 'Total', 'A' or 'A/Tech'.
function navByPath(view: View): PlainObject {
    return valuesByPath(view, row => row.nav);
}

// The non-null NAV pivot cells of each row by its path, with the row's own NAV as `nav`.
function navCellsByPath(view: View): PlainObject {
    const names = view.result.cellFields.map(it => it.name);
    return valuesByPath(view, row => ({nav: row.nav, ...omitBy(pick(row, names), isNil)}));
}

function valuesByPath(view: View, valueFn: (row: ViewRowData) => unknown): PlainObject {
    const ret = {},
        walk = (rows: ViewRowData[], path: string[]) =>
            rows?.forEach(row => {
                if (row.isCubeLeaf) return;
                const label = row.cubeLabel === 'Total' ? [] : [...path, row.cubeLabel];
                ret[label.length ? label.join('/') : 'Total'] = valueFn(row);
                walk(row.children, label);
            });
    walk(view.result.rows, []);
    return ret;
}
