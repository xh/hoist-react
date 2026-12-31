/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {Field, type FieldType, genDisplayName, parseFieldValue, Store} from '@xh/hoist/data';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {LocalDate} from '@xh/hoist/utils/datetime';
import DOMPurify from 'dompurify';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * Field parsing and defaults. Every value loaded into a Store or Cube passes through
 * `parseFieldValue()`, so a change here silently alters the data behind every grid and chart.
 */

// Field and parseFieldValue read their XSS default from the app's AppSpec.
beforeAll(() => initTestAppAsync());

describe('parseFieldValue', () => {
    it.each<[any, FieldType, any]>([
        [123, 'string', '123'],
        ['42', 'int', 42],
        [3.9, 'int', 3],
        [-3.9, 'int', -3],
        // Fixed in 38.1.0 - parseInt read '1e3' as 1, and passed NaN through.
        ['1e3', 'int', 1000],
        ['abc', 'int', null],
        ['1.5', 'number', 1.5],
        [1, 'bool', true],
        [0, 'bool', false],
        ['a', 'tags', ['a']],
        [['a', 1], 'tags', ['a', '1']]
    ])('parses %j as %s', (val, type, expected) => {
        expect(parseFieldValue(val, type)).toEqual(expected);
    });

    it.each([NaN, Infinity, -Infinity, 'abc'])('reads %s as null in a number field', val => {
        expect(parseFieldValue(val, 'number')).toBeNull();
    });

    it('passes auto and json values through unchanged', () => {
        const obj = {a: 1};
        expect(parseFieldValue(obj, 'auto')).toBe(obj);
        expect(parseFieldValue(obj, 'json')).toBe(obj);
        // RestGrid edits json fields as text, so a JSON string must stay a string.
        expect(parseFieldValue('{"a":1}', 'json')).toBe('{"a":1}');
    });

    it.each<FieldType>(['bool', 'int', 'number', 'string', 'tags', 'date', 'localDate'])(
        'keeps null and undefined as null in %s fields',
        type => {
            expect(parseFieldValue(null, type)).toBeNull();
            expect(parseFieldValue(undefined, type)).toBeNull();
        }
    );

    describe('bigint', () => {
        it.each<[FieldType, any]>([
            ['int', 5],
            ['number', 5],
            ['string', '5'],
            ['bool', true],
            ['tags', ['5']],
            ['auto', 5n],
            ['json', 5n]
        ])('parses as %s', (type, expected) => {
            expect(parseFieldValue(5n, type)).toEqual(expected);
        });

        it('parses as epoch millis in date and localDate fields', () => {
            const date = new Date(2026, 2, 15, 9, 30),
                val = BigInt(date.getTime());
            expect(parseFieldValue(val, 'date')).toEqual(date);
            expect(parseFieldValue(val, 'localDate')).toBe(LocalDate.get('2026-03-15'));
        });

        it('converts exactly up to the limits of the safe integer range', () => {
            const {MAX_SAFE_INTEGER, MIN_SAFE_INTEGER} = Number;
            expect(parseFieldValue(BigInt(MAX_SAFE_INTEGER), 'int')).toBe(MAX_SAFE_INTEGER);
            expect(parseFieldValue(BigInt(MIN_SAFE_INTEGER), 'int')).toBe(MIN_SAFE_INTEGER);
        });

        it.each<FieldType>(['int', 'number', 'date', 'localDate'])(
            'throws naming the %s field and value when outside the safe integer range',
            type => {
                const field = new Field({name: 'qty', type});
                [2n ** 60n, -(2n ** 60n), 2n ** 53n].forEach(val => {
                    expect(() => field.parseVal(val)).toThrow(`bigint ${val} for field 'qty'`);
                });
            }
        );
    });

    describe('date', () => {
        it('parses ISO strings and epoch millis', () => {
            const expected = new Date(2026, 2, 15, 9, 30);
            expect(parseFieldValue('2026-03-15T09:30:00', 'date')).toEqual(expected);
            expect(parseFieldValue(expected.getTime(), 'date')).toEqual(expected);
        });

        // Fixed in 82.0.0 - a LocalDate was parsed via `new Date()`, i.e. as UTC midnight.
        it('converts a LocalDate to local midnight on the same day', () => {
            const ret = parseFieldValue(LocalDate.get('2026-03-15'), 'date');
            expect(ret).toEqual(new Date(2026, 2, 15));
        });

        it('parses every unparseable value to one shared Invalid Date', () => {
            const ret = parseFieldValue('Open', 'date');
            expect(ret.getTime()).toBeNaN();
            ['12:30', '', new Date(NaN)].forEach(val =>
                expect(parseFieldValue(val, 'date')).toBe(ret)
            );
        });

        // Store compares values on reload, and separate Invalid Dates never compare equal.
        it('lets a Store reuse records holding an unparseable date', () => {
            const data = [{id: 1, openTime: 'Open'}],
                store = new Store({fields: [{name: 'openTime', type: 'date'}], data});
            onTestFinished(() => store.destroy());

            const rec = store.getById(1);
            store.loadData(data);
            expect(store.getById(1)).toBe(rec);
        });
    });

    describe('localDate', () => {
        it('parses both supported string formats to the same memoized LocalDate', () => {
            const expected = LocalDate.get('2026-03-15');
            expect(parseFieldValue('2026-03-15', 'localDate')).toBe(expected);
            expect(parseFieldValue('20260315', 'localDate')).toBe(expected);
        });

        it('converts a Date to its local calendar day', () => {
            const ret = parseFieldValue(new Date(2026, 2, 15, 23, 59), 'localDate');
            expect(ret).toBe(LocalDate.get('2026-03-15'));
        });
    });
});

describe('Field', () => {
    describe('defaultValue', () => {
        it('is parsed per type at construction and returned for nullish values', () => {
            const field = new Field({name: 'asOf', type: 'localDate', defaultValue: '2026-01-01'});
            expect(field.defaultValue).toBe(LocalDate.get('2026-01-01'));
            expect(field.parseVal(null)).toBe(field.defaultValue);
            expect(field.parseVal(undefined)).toBe(field.defaultValue);
        });

        // Fixed in 88.0.0 - records got the raw default when the source omitted the key.
        it('gives records the parsed default whether the source omits a value or sends null', () => {
            const store = new Store({
                fields: [{name: 'asOf', type: 'localDate', defaultValue: '2026-01-01'}],
                data: [{id: 1}, {id: 2, asOf: null}]
            });
            onTestFinished(() => store.destroy());

            const expected = LocalDate.get('2026-01-01');
            expect(store.getById(1).get('asOf')).toBe(expected);
            expect(store.getById(2).get('asOf')).toBe(expected);
            expect(store.getById(1).getValues().asOf).toBe(expected);
        });
    });

    describe('enableXssProtection', () => {
        const markup = '<b>Hi</b><img src="x" onerror="alert(1)"><script>alert(2)</script>';

        it('sanitizes strings in string, auto and tags fields when enabled', () => {
            const parse = (type: FieldType, val: any) =>
                new Field({name: 'note', type, enableXssProtection: true}).parseVal(val);

            [parse('string', markup), parse('auto', markup), parse('tags', [markup])[0]].forEach(
                val => {
                    expect(val).toContain('<b>Hi</b>');
                    expect(val).not.toMatch(/onerror|<script/);
                }
            );
        });

        it('leaves markup untouched by default', () => {
            const field = new Field({name: 'note', type: 'string'});
            expect(field.parseVal(markup)).toBe(markup);
        });

        // Large loads parse many strings, and DOMPurify parses its config on every call.
        it.each(['', 'A & B', 'x > y', '&lt;b&gt;', '\u0000', '中文 ✓', '{{name}}'])(
            'returns %j as DOMPurify would, without calling it',
            val => {
                const field = new Field({name: 'note', type: 'string', enableXssProtection: true}),
                    expected = DOMPurify.sanitize(val),
                    sanitize = vi.spyOn(DOMPurify, 'sanitize');
                onTestFinished(() => sanitize.mockRestore());

                expect(field.parseVal(val)).toBe(expected);
                expect(sanitize).not.toHaveBeenCalled();
            }
        );
    });
});

describe('genDisplayName', () => {
    it.each([
        ['myField', 'My Field'],
        ['id', 'ID'],
        ['foo_id', 'Foo ID'],
        ['userId', 'User ID'],
        ['identity', 'Identity']
    ])('generates %j -> %j', (name, expected) => {
        expect(genDisplayName(name)).toBe(expected);
    });
});
