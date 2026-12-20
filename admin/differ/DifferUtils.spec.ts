/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import {describe, expect, it} from 'vitest';
import type {DifferFieldSpec} from './DifferUtils';
import {
    buildDifferRows,
    hasDifferTargetChanged,
    parseDifferInstances,
    parseDifferSnapshot,
    resolveDifferOperation
} from './DifferUtils';

/**
 * The matching and comparison rules behind the Admin Console's cross-environment differ. Admins
 * copy records between environments on what these report, so a false difference floods them, a
 * missed one hides drift, and a wrong write changes a running app.
 */
describe('DifferUtils', () => {
    const SPEC: DifferFieldSpec = {
        matchFields: ['name'],
        valueField: 'value',
        valueTypeField: 'valueType',
        jsonFields: ['value'],
        ignoreFields: ['resolvedValue', 'defaultValue']
    };

    const conf = (name: string, value: any, extra: PlainObject = {}) => ({
        name,
        value,
        valueType: 'string',
        note: null,
        ...extra
    });

    /** Rows for records held in environments `a`, `b`, `c`... in that order. */
    function rowsOf(recordsByEnv: PlainObject[][], envSpecificIds: string[] = []) {
        const envData = recordsByEnv.map((records, idx) => ({envId: 'abc'[idx], records}));
        return buildDifferRows(envData, SPEC, envSpecificIds);
    }

    function rowOf(recordsByEnv: PlainObject[][], envSpecificIds: string[] = []) {
        return rowsOf(recordsByEnv, envSpecificIds)[0];
    }

    describe('buildDifferRows', () => {
        it('matches records across any number of environments by their match fields', () => {
            const rows = rowsOf([
                [conf('one', 1), conf('two', 2)],
                [conf('two', 2)],
                [conf('two', 2), conf('three', 3)]
            ]);

            expect(rows.map(it => it.id)).toEqual(['one', 'two', 'three']);
            expect(Object.keys(rows[0].cells)).toEqual(['a', 'b', 'c']);
            expect(rows[0].cells.b).toBeNull();
        });

        it('classifies a row by the most significant way its records differ', () => {
            const note = {note: 'Changed'};

            expect(rowOf([[conf('c', 1)], [conf('c', 1)]]).status).toBe('identical');
            expect(rowOf([[conf('c', 1)], []]).status).toBe('missing');
            expect(rowOf([[conf('c', 1)], [conf('c', 2)]]).status).toBe('value');
            expect(rowOf([[conf('c', 1)], [conf('c', 1, note)]]).status).toBe('details');
            // A value difference outranks a difference in the details.
            expect(rowOf([[conf('c', 1)], [conf('c', 2, note)]]).status).toBe('value');
        });

        it('expects the value of an environment-specific row to differ', () => {
            const byEnv = [[conf('host', 'dev.example.com')], [conf('host', 'uat.example.com')]];

            expect(rowOf(byEnv).status).toBe('value');
            expect(rowOf(byEnv, ['host']).status).toBe('expected');
        });

        it('still reports other differences on an environment-specific row', () => {
            const row = rowOf(
                [[conf('host', 'dev')], [conf('host', 'uat', {note: 'Changed'})]],
                ['host']
            );

            expect(row.status).toBe('details');
        });

        it('compares JSON values by content, not formatting', () => {
            const json = {valueType: 'json'},
                rows = rowsOf([
                    [conf('same', '{"a": 1, "b": 2}', json), conf('changed', '{"a": 1}', json)],
                    [
                        conf('same', '{\n  "b": 2,\n  "a": 1\n}', json),
                        conf('changed', '{"a": 2}', json)
                    ]
                ]);

            expect(rows.map(it => it.status)).toEqual(['identical', 'value']);
        });

        it('ignores fields the server assigns or derives', () => {
            const row = rowOf([
                [conf('c', 1, {id: 1, lastUpdated: 100, lastUpdatedBy: 'ann', resolvedValue: 'x'})],
                [conf('c', 1, {id: 9, lastUpdated: 200, lastUpdatedBy: 'bob', resolvedValue: 'y'})]
            ]);

            expect(row.status).toBe('identical');
        });

        it('keeps records apart when their match values would join to the same text', () => {
            const spec = {...SPEC, matchFields: ['name', 'owner']},
                rows = buildDifferRows(
                    [
                        {
                            envId: 'a',
                            records: [
                                {name: 'a', owner: 'b-c', value: 1},
                                {name: 'a-b', owner: 'c', value: 2},
                                {name: 'a', owner: null, value: 3}
                            ]
                        }
                    ],
                    spec
                );

            expect(rows.map(it => it.cells.a.data.value)).toEqual([1, 2, 3]);
        });

        it('groups the environments that hold the same content', () => {
            const row = rowOf([[conf('c', 1)], [conf('c', 2)], [conf('c', 1)]]);

            expect(row.variants).toEqual({a: 0, b: 1, c: 0});
        });
    });

    describe('resolveDifferOperation', () => {
        const change = {rowId: 'c', sourceId: 'a', targetId: 'b'};

        it('creates a record the target lacks', () => {
            const op = resolveDifferOperation(change, rowOf([[conf('c', 1)], []]), SPEC);

            expect(op).toMatchObject({type: 'create', match: {name: 'c'}});
            expect(op.record).toMatchObject({name: 'c', value: 1});
        });

        it('deletes a record the source lacks', () => {
            const op = resolveDifferOperation(change, rowOf([[], [conf('c', 1)]]), SPEC);

            expect(op).toMatchObject({type: 'delete', record: null, match: {name: 'c'}});
        });

        it('updates a record that differs, and names the fields that change', () => {
            const row = rowOf([[conf('c', 1, {note: 'New'})], [conf('c', 2)]]),
                op = resolveDifferOperation(change, row, SPEC);

            expect(op.type).toBe('update');
            expect(op.fields).toEqual(['value', 'note']);
            expect(op.record).toMatchObject({value: 1, note: 'New'});
        });

        it('returns null when the target already matches the source', () => {
            const row = rowOf([[conf('c', 1)], [conf('c', 1)]]);

            expect(resolveDifferOperation(change, row, SPEC)).toBeNull();
        });

        // An environment that failed to load has no cell at all. Reading that as "no record"
        // would turn a staged update into a delete of the target record.
        it('returns null when the source or the target environment did not load', () => {
            const row = rowOf([[conf('c', 1)], [conf('c', 2)]]);

            expect(resolveDifferOperation({...change, sourceId: 'down'}, row, SPEC)).toBeNull();
            expect(resolveDifferOperation({...change, targetId: 'down'}, row, SPEC)).toBeNull();
        });

        it('never writes the audit fields or an instance override to the target', () => {
            const row = rowOf([[conf('c', 1, {lastUpdated: 100, lastUpdatedBy: 'ann'})], []]),
                {record} = resolveDifferOperation(change, row, SPEC);

            expect(Object.keys(record)).toEqual(['name', 'value', 'valueType', 'note']);
        });

        it('never writes to or from a password', () => {
            const pwd = {valueType: 'pwd'};

            expect(
                resolveDifferOperation(change, rowOf([[conf('c', 'x', pwd)], []]), SPEC)
            ).toBeNull();
            expect(
                resolveDifferOperation(change, rowOf([[conf('c', 1)], [conf('c', 'x', pwd)]]), SPEC)
            ).toBeNull();
        });

        it('never writes to or from a config overridden by an instance config', () => {
            const overridden = {overrideValue: 'x'};

            expect(
                resolveDifferOperation(change, rowOf([[conf('c', 1, overridden)], []]), SPEC)
            ).toBeNull();
            expect(
                resolveDifferOperation(
                    change,
                    rowOf([[conf('c', 1)], [conf('c', 2, overridden)]]),
                    SPEC
                )
            ).toBeNull();
        });

        it('keeps the value of the target when it updates an environment-specific row', () => {
            const row = rowOf(
                    [[conf('host', 'dev', {note: 'New'})], [conf('host', 'uat')]],
                    ['host']
                ),
                op = resolveDifferOperation({...change, rowId: 'host'}, row, SPEC);

            expect(op.fields).toEqual(['note']);
            expect(op.record).toMatchObject({value: 'uat', note: 'New'});
        });

        it('creates an environment-specific record with the value of the source', () => {
            const row = rowOf([[conf('host', 'dev')], []], ['host']),
                op = resolveDifferOperation({...change, rowId: 'host'}, row, SPEC);

            expect(op).toMatchObject({type: 'create', record: {value: 'dev'}});
        });
    });

    describe('hasDifferTargetChanged', () => {
        const change = {rowId: 'c', sourceId: 'a', targetId: 'b'},
            target = conf('c', 2, {lastUpdated: 100});

        function hasChanged(loadedTarget: PlainObject[], currentTarget: PlainObject[]) {
            const row = rowOf([[conf('c', 1)], loadedTarget]),
                op = resolveDifferOperation(change, row, SPEC);
            return hasDifferTargetChanged(op, row, currentTarget, SPEC);
        }

        it('is false when the target still holds the record that was loaded', () => {
            expect(hasChanged([target], [{...target}])).toBe(false);
        });

        it('is true when the target record was changed, created or deleted', () => {
            expect(hasChanged([target], [{...target, value: 3}])).toBe(true);
            expect(hasChanged([target], [])).toBe(true);
            expect(hasChanged([], [target])).toBe(true);
        });

        it('is true when the target record was saved again with the same content', () => {
            expect(hasChanged([target], [{...target, lastUpdated: 200}])).toBe(true);
        });
    });

    describe('parseDifferInstances', () => {
        it('accepts instances as URLs, as named URLs, or as a mix', () => {
            expect(
                parseDifferInstances([
                    'https://uat.example.com',
                    {name: 'Production', url: 'https://example.com'}
                ])
            ).toEqual([
                {url: 'https://uat.example.com'},
                {name: 'Production', url: 'https://example.com'}
            ]);
        });

        it('drops entries with no valid URL, and treats no config as no instances', () => {
            expect(parseDifferInstances([{name: 'Broken'}, '', null, 7])).toEqual([]);
            expect(parseDifferInstances(['uat.example.com', 'ftp://uat.example.com'])).toEqual([]);
            expect(parseDifferInstances(null)).toEqual([]);
        });

        it('lists a repeated URL once', () => {
            const url = 'https://uat.example.com';

            expect(parseDifferInstances([url, {name: 'UAT', url}, `${url}/`])).toEqual([{url}]);
        });
    });

    describe('parseDifferSnapshot', () => {
        it('reads a snapshot that the differ exported', () => {
            const snapshot = {
                appCode: 'app',
                entityName: 'config',
                environment: 'UAT',
                url: 'https://uat.example.com',
                timestamp: 100,
                data: [conf('c', 1)]
            };

            expect(parseDifferSnapshot(JSON.stringify(snapshot), 'config', 'app')).toEqual(
                snapshot
            );
        });

        it('reads the bare records copied by earlier versions of the differ', () => {
            const snapshot = parseDifferSnapshot(
                JSON.stringify({data: [conf('c', 1)]}),
                'config',
                'app'
            );

            expect(snapshot.data).toEqual([conf('c', 1)]);
            expect(snapshot.environment).toBeNull();
        });

        it('rejects content that is not a snapshot of these records in this app', () => {
            const parse = (content: unknown) =>
                parseDifferSnapshot(
                    typeof content === 'string' ? content : JSON.stringify(content),
                    'config',
                    'app'
                );

            expect(() => parse('not json')).toThrow('not a snapshot');
            expect(() => parse({rows: []})).toThrow('not a snapshot');
            expect(() => parse({entityName: 'preference', data: []})).toThrow('preference records');
            expect(() => parse({appCode: 'otherApp', data: []})).toThrow('different application');
        });
    });
});
