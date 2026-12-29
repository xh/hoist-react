/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import {type FieldSpec, Store, type StoreConfig} from '@xh/hoist/data';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {range} from 'lodash';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * Derived fields on a Store - values computed by a `derivedFn` from a record's other values and
 * read through a getter. Apps sort, filter and edit on them like stored fields, so a value must
 * never lag its inputs, be written to, or be missing from the change hints a grid sorts by.
 */
describe('Store', () => {
    beforeAll(() => initTestAppAsync());

    describe('derived fields', () => {
        describe.each([
            {form: 'dense', denseRecordThreshold: 1},
            {form: 'sparse', denseRecordThreshold: 999}
        ])('with $form record data', ({denseRecordThreshold}) => {
            const newFormStore = () => newStore({experimental: {denseRecordThreshold}});

            it('computes values from the record, including through other derived fields', () => {
                const store = newFormStore(),
                    {data} = store.getById(1);
                expect(data.value).toBe(20);
                expect(data.bps).toBe(500);
            });

            it('ignores a value supplied for a derived field on load', () => {
                const store = newFormStore();
                store.loadData([{id: 1, qty: 2, price: 10, pnl: 1, value: 999}]);
                expect(store.getById(1).data.value).toBe(20);
            });

            it('reuses records on a reload that changes only the raw derived value', () => {
                const store = newFormStore(),
                    rec = store.getById(1);
                store.loadData([{...ROWS[0], value: 999}, ROWS[1]]);
                expect(store.getById(1)).toBe(rec);
            });

            it('recomputes on a local edit of an input, and reports only the input as modified', () => {
                const store = newFormStore();
                store.modifyRecords({id: 1, qty: 5});

                const rec = store.getById(1);
                expect(rec.data.value).toBe(50);
                expect(rec.committedData.value).toBe(20);
                expect(rec.getModifiedValues()).toEqual({id: 1, qty: 5});

                store.revert();
                expect(store.getById(1).data.value).toBe(20);
            });

            it('returns derived values from getValues()', () => {
                expect(newFormStore().getById(1).getValues()).toEqual({
                    id: 1,
                    qty: 2,
                    price: 10,
                    pnl: 1,
                    value: 20,
                    bps: 500
                });
            });
        });

        it('computes values on records wide enough to be stored in the default dense form', () => {
            const names = range(60).map(it => `f${it}`),
                store = newStore({
                    fields: [
                        ...names,
                        {name: 'total', dependsOn: names, derivedFn: d => d.f0 + d.f59}
                    ],
                    data: [{id: 1, ...Object.fromEntries(names.map((it, idx) => [it, idx]))}]
                });
            expect(store.getById(1).data.total).toBe(59);
        });

        it('rejects a write to a derived field, leaving the store unchanged', () => {
            const store = newStore();
            expect(() => store.modifyRecords({id: 1, qty: 9, value: 5})).toThrow(
                `Field 'value' is derived and read-only`
            );
            expect(store.getById(1).data.qty).toBe(2);
            expect(store.isDirty).toBe(false);
        });

        it('filters on a derived field, updating membership as its inputs change', () => {
            const store = newStore({filter: {field: 'value', op: '>', value: 50}});
            expect(store.records.map(it => it.id)).toEqual([2]);

            store.updateData([{id: 1, qty: 10, price: 10, pnl: 1}]);
            expect(store.records.map(it => it.id).sort()).toEqual([1, 2]);
        });

        it('adds dependent derived fields to the changed fields named by a producer', () => {
            const store = newStore(),
                named = new Set(['price']),
                log = store.updateData({
                    update: [{...ROWS[0], price: 11}],
                    changedFields: named
                });
            expect(log.changedFields).toEqual(new Set(['price', 'value', 'bps']));
            expect(named).toEqual(new Set(['price']));
        });

        it('adopts values from the provider, computing none, on a projectionOnly store', () => {
            const store = newStore({
                projectionOnly: true,
                data: [{id: 1, qty: 2, price: 10, pnl: 1, value: 777, bps: 3}]
            });
            expect(store.getById(1).data).toMatchObject({value: 777, bps: 3});
        });

        it.each<[string, FieldSpec[], string]>([
            [
                'a derivedFn without dependsOn',
                [{name: 'x', derivedFn: () => 1}],
                `'derivedFn' without 'dependsOn'`
            ],
            [
                'dependsOn without a derivedFn',
                [{name: 'a'}, {name: 'x', dependsOn: ['a']}],
                `'dependsOn' without 'derivedFn'`
            ],
            [
                'an input that is not a field',
                [{name: 'x', dependsOn: ['nope'], derivedFn: d => d.nope}],
                `Field 'x' depends on 'nope', which is not a Field`
            ],
            [
                'a cycle',
                [
                    {name: 'x', dependsOn: ['y'], derivedFn: d => d.y},
                    {name: 'y', dependsOn: ['x'], derivedFn: d => d.x}
                ],
                `'dependsOn' for: x, y`
            ]
        ])('rejects %s at construction', (_, fields, message) => {
            expect(() => new Store({fields})).toThrow(message);
        });
    });
});

//------------------
// Helpers
//------------------
const ROWS: PlainObject[] = [
    {id: 1, qty: 2, price: 10, pnl: 1},
    {id: 2, qty: 3, price: 20, pnl: 6}
];

function newStore(config: Partial<StoreConfig> = {}): Store {
    const store = new Store({
        fields: [
            {name: 'qty', type: 'number'},
            {name: 'price', type: 'number'},
            {name: 'pnl', type: 'number'},
            // Declared ahead of its derived input - order must not matter.
            {
                name: 'bps',
                dependsOn: ['pnl', 'value'],
                derivedFn: d => (d.value ? (d.pnl / d.value) * 10000 : null)
            },
            {name: 'value', dependsOn: ['qty', 'price'], derivedFn: d => d.qty * d.price}
        ],
        data: ROWS,
        ...config
    });
    onTestFinished(() => store.destroy());
    return store;
}
