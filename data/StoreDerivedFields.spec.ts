/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import {type FieldSpec, Store, type StoreConfig} from '@xh/hoist/data';
import {initTestAppAsync} from '@xh/hoist/test-support';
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
                const rec = newFormStore().getById(1);
                expect(rec.data.value).toBe(20);
                expect(rec.data.bps).toBe(500);
                expect(rec.getValues()).toEqual({...ROWS[0], value: 20, bps: 500});
            });

            it('ignores raw values for a derived field, reusing records if only they change', () => {
                const store = newFormStore(),
                    rec = store.getById(1);
                store.loadData([{...ROWS[0], value: 999}, ROWS[1]]);
                expect(store.getById(1)).toBe(rec);
                expect(rec.data.value).toBe(20);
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

            it('can read the record id, on load, add and edit', () => {
                const store = newStore({
                        experimental: {denseRecordThreshold},
                        fields: [
                            'name',
                            {name: 'x', dependsOn: ['name'], derivedFn: d => `${d.name} ${d.id}`}
                        ],
                        data: [{id: 1, name: 'a'}]
                    }),
                    xOf = id => store.getById(id).data.x;
                expect(xOf(1)).toBe('a 1');

                store.addRecords({id: 2, name: 'b'});
                expect(xOf(2)).toBe('b 2');

                store.modifyRecords({id: 1, name: 'c'});
                expect(xOf(1)).toBe('c 1');
            });
        });

        it('parses results per type, default value and XSS protection, as for loaded values', () => {
            const data = newStore({
                fields: [
                    'html',
                    {name: 'int', type: 'int', dependsOn: [], derivedFn: () => 2.7},
                    {name: 'dflt', defaultValue: 'none', dependsOn: [], derivedFn: () => null},
                    {
                        name: 'safe',
                        enableXssProtection: true,
                        dependsOn: ['html'],
                        derivedFn: d => d.html
                    }
                ],
                data: [{id: 1, html: '<img src="x" onerror="alert(1)">'}]
            }).getById(1).data;
            expect(data).toMatchObject({int: 2, safe: '<img src="x">'});
            expect(data.dflt).toBe('none');
        });

        it('computes over a value supplied on a summary record', () => {
            const store = newStore();
            store.loadData(ROWS, {id: 's', qty: 5, price: 30, value: 80});
            expect(store.summaryRecords[0].data.value).toBe(150);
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
