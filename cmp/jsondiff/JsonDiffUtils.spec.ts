/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {diffJson, formatCanonicalJson, listJsonDiffChanges} from '@xh/hoist/cmp/jsondiff';
import type {JsonDiffNode} from '@xh/hoist/cmp/jsondiff';
import {describe, expect, it} from 'vitest';

/**
 * The structural JSON comparison behind `JsonDiff` and the ViewManager's view of unsaved changes.
 * Users act on what it reports, so a false difference wastes their time and a missed one hides a
 * real change.
 */
describe('JsonDiffUtils', () => {
    describe('diffJson', () => {
        it('reports equal values as the same, whatever the order of their keys', () => {
            const diff = diffJson([
                {enabled: true, limits: {max: 10, min: 1}},
                {limits: {min: 1, max: 10}, enabled: true}
            ]);

            expect(diff.status).toBe('same');
            expect(listJsonDiffChanges(diff)).toEqual([]);
        });

        it('reports a changed property at its path, with the value from each side', () => {
            const diff = diffJson([{limits: {max: 10, min: 1}}, {limits: {max: 25, min: 1}}]);

            expect(changesOf(diff)).toEqual([{path: 'limits.max', status: 'changed'}]);
            expect(nodeAt(diff, 'limits.max').values).toEqual([10, 25]);
            expect(nodeAt(diff, 'limits.min').status).toBe('same');
        });

        it('reports a property found on one side only as partial', () => {
            const diff = diffJson([{a: 1}, {a: 1, b: {c: 2}}]);

            expect(changesOf(diff)).toEqual([{path: 'b', status: 'partial'}]);
            expect(nodeAt(diff, 'b').values).toEqual([undefined, {c: 2}]);
        });

        it('treats null as a value, distinct from an absent property', () => {
            const diff = diffJson([{a: null}, {}, {a: null}]);

            expect(nodeAt(diff, 'a').status).toBe('partial');
            expect(diffJson([{a: null}, {a: null}]).status).toBe('same');
            expect(diffJson([{a: null}, {a: 0}]).status).toBe('changed');
        });

        it('reports a value that changes type as one change', () => {
            const diff = diffJson([{target: 'all'}, {target: {env: 'prod'}}]);

            expect(changesOf(diff)).toEqual([{path: 'target', status: 'changed'}]);
            expect(nodeAt(diff, 'target').typeChanged).toBe(true);
        });

        it('lists the contents of a value that changes between null and an object', () => {
            const diff = diffJson([{state: null}, {state: {sortBy: ['city'], limit: 10}}]);

            expect(changesOf(diff)).toEqual([{path: 'state', status: 'changed'}]);
            expect(nodeAt(diff, 'state.limit').values).toEqual([undefined, 10]);
            expect(nodeAt(diff, 'state.sortBy["city"]').values).toEqual([undefined, 'city']);
        });

        it('lists the contents of each side when an object changes to an array', () => {
            const diff = diffJson([{target: {env: 'prod'}}, {target: ['prod', 'uat']}]);

            expect(changesOf(diff)).toEqual([{path: 'target', status: 'changed'}]);
            expect(nodeAt(diff, 'target').children.map(it => it.path)).toEqual([
                'target.env',
                'target["prod"]',
                'target["uat"]'
            ]);
        });

        it('does not flag a change between two primitive types, or within one type', () => {
            const diff = diffJson([
                {a: 'x', b: {c: 1}, d: null},
                {a: 1, b: {c: 2}, d: 0}
            ]);

            expect(nodeAt(diff, 'a').typeChanged).toBe(false);
            expect(nodeAt(diff, 'b').typeChanged).toBe(false);
            expect(nodeAt(diff, 'd').typeChanged).toBe(false);
        });

        it('gives a property whose name reads as a path its own quoted path', () => {
            const diff = diffJson([
                {'a.b': 1, 'c[0]': 1, '': 1, a: {b: 1}, c: [{x: 1}]},
                {'a.b': 2, 'c[0]': 2, '': 2, a: {b: 2}, c: [{x: 2}]}
            ]);

            expect(changesOf(diff).map(it => it.path)).toEqual([
                '"a.b"',
                '"c[0]"',
                '""',
                'a.b',
                'c[0].x'
            ]);
            expect(nodeAt(diff, '"a.b"').key).toBe('a.b');
        });

        it('compares more than two values at once', () => {
            const diff = diffJson([{max: 10}, {max: 10}, {max: 50}, {}]);

            expect(nodeAt(diff, 'max').values).toEqual([10, 10, 50, undefined]);
            expect(nodeAt(diff, 'max').status).toBe('partial');
            expect(diffJson([{max: 10}, {max: 10}, {max: 50}]).status).toBe('changed');
        });

        it('compares primitives and missing values at the root', () => {
            expect(diffJson(['a', 'a']).status).toBe('same');
            expect(diffJson(['a', 'b']).status).toBe('changed');
            expect(diffJson([{a: 1}, undefined]).status).toBe('partial');
        });
    });

    describe('diffJson arrays', () => {
        it('matches distinct primitives by value, so an insertion does not shift later items', () => {
            const diff = diffJson([
                ['name', 'city', 'state'],
                ['name', 'region', 'city', 'state']
            ]);

            expect(changesOf(diff)).toEqual([{path: '["region"]', status: 'partial'}]);
            expect(diff.reordered).toBe(false);
        });

        it('matches objects by an identifying property', () => {
            const diff = diffJson([
                {
                    columns: [
                        {colId: 'name', width: 100},
                        {colId: 'city', width: 80}
                    ]
                },
                {
                    columns: [
                        {colId: 'state', width: 50},
                        {colId: 'name', width: 140}
                    ]
                }
            ]);

            expect(changesOf(diff)).toEqual([
                {path: 'columns[colId=name].width', status: 'changed'},
                {path: 'columns[colId=city]', status: 'partial'},
                {path: 'columns[colId=state]', status: 'partial'}
            ]);
        });

        it('reports re-ordered elements as a change to the array itself', () => {
            const diff = diffJson([{sortBy: ['name', 'city']}, {sortBy: ['city', 'name']}]);

            expect(nodeAt(diff, 'sortBy').status).toBe('changed');
            expect(nodeAt(diff, 'sortBy').reordered).toBe(true);
            expect(changesOf(diff)).toEqual([{path: 'sortBy', status: 'changed'}]);
        });

        it('matches by position when elements have no distinct identity', () => {
            const duplicates = diffJson([
                    [1, 1, 2],
                    [1, 2, 2]
                ]),
                noSharedKey = diffJson([
                    [{a: 1}, {b: 2}],
                    [{a: 1}, {b: 3}]
                ]);

            expect(changesOf(duplicates)).toEqual([{path: '[1]', status: 'changed'}]);
            expect(changesOf(noSharedKey)).toEqual([{path: '[1].b', status: 'changed'}]);
        });

        it('does not match by a property whose values differ only in type', () => {
            const diff = diffJson([
                [
                    {id: 1, v: 'a'},
                    {id: '1', v: 'b'}
                ],
                [
                    {id: 1, v: 'a'},
                    {id: '1', v: 'c'}
                ]
            ]);

            expect(changesOf(diff)).toEqual([{path: '[1].v', status: 'changed'}]);
        });

        it('matches objects by position when arrayKeys is empty', () => {
            const diff = diffJson(
                [
                    [
                        {id: 1, v: 'a'},
                        {id: 2, v: 'b'}
                    ],
                    [
                        {id: 2, v: 'b'},
                        {id: 1, v: 'a'}
                    ]
                ],
                {arrayKeys: []}
            );

            expect(changesOf(diff).map(it => it.path)).toEqual([
                '[0].id',
                '[0].v',
                '[1].id',
                '[1].v'
            ]);
        });

        it('reports an array that gains its first elements', () => {
            const diff = diffJson([{tags: []}, {tags: ['beta']}]);

            expect(changesOf(diff)).toEqual([{path: 'tags["beta"]', status: 'partial'}]);
            expect(diffJson([{tags: []}, {tags: []}]).status).toBe('same');
        });
    });

    describe('formatCanonicalJson', () => {
        it('renders equal values as identical text, whatever the order of their keys', () => {
            const a = formatCanonicalJson({b: [{z: 1, y: 2}], a: true}),
                b = formatCanonicalJson({a: true, b: [{y: 2, z: 1}]});

            expect(a).toBe(b);
            expect(a).toBe(
                '{\n  "a": true,\n  "b": [\n    {\n      "y": 2,\n      "z": 1\n    }\n  ]\n}'
            );
        });

        it('keeps the order of array elements', () => {
            expect(formatCanonicalJson(['b', 'a'], 0)).toBe('["b","a"]');
        });

        it('renders a missing value as empty text', () => {
            expect(formatCanonicalJson(undefined)).toBe('');
            expect(formatCanonicalJson(null)).toBe('null');
        });
    });
});

function changesOf(diff: JsonDiffNode) {
    return listJsonDiffChanges(diff).map(({path, status}) => ({path, status}));
}

function nodeAt(node: JsonDiffNode, path: string): JsonDiffNode {
    if (node.path === path) return node;
    for (const child of node.children) {
        const ret = nodeAt(child, path);
        if (ret) return ret;
    }
    return null;
}
