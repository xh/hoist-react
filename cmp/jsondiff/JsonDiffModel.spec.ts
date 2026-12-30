/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {JsonDiffModel} from '@xh/hoist/cmp/jsondiff';
import type {JsonDiffConfig} from '@xh/hoist/cmp/jsondiff';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * The model behind `JsonDiff`. Pins how a comparison is labelled and filtered for the reader, who
 * decides from those labels what changed in a config or a saved view.
 */
describe('JsonDiffModel', () => {
    beforeAll(async () => {
        await initTestAppAsync();
    });

    function createModel(config: JsonDiffConfig) {
        const model = new JsonDiffModel(config);
        onTestFinished(() => model.destroy());
        return model;
    }

    /** Change labels of the rows shown, by path. */
    function labelsOf(model: JsonDiffModel) {
        const {records} = model.gridModel.store;
        return Object.fromEntries(
            records.filter(it => it.data.change).map(it => [it.id, it.data.change])
        );
    }

    const source = (label: string, value: unknown) => ({label, value});

    it('labels the changes between two sources as a move from the first to the second', () => {
        const model = createModel({
            sources: [
                source('Saved', {width: 100, hidden: true, sort: ['a', 'b']}),
                source('Current', {width: 120, pinned: true, sort: ['b', 'a']})
            ]
        });

        expect(labelsOf(model)).toEqual({
            width: 'Changed',
            hidden: 'Removed',
            pinned: 'Added',
            sort: 'Re-ordered'
        });
    });

    it('labels differences across more than two sources without a direction', () => {
        const model = createModel({
            sources: [
                source('Dev', {max: 10, flag: true}),
                source('UAT', {max: 10}),
                source('Prod', {max: 25, flag: true})
            ]
        });

        expect(labelsOf(model)).toEqual({max: 'Differs', flag: 'Missing'});
    });

    it('labels an added or removed object once, not on each of its properties', () => {
        const model = createModel({
            sources: [source('Saved', {}), source('Current', {grid: {sort: 'a', group: 'b'}})]
        });

        expect(labelsOf(model)).toEqual({grid: 'Added'});
    });

    it('labels a value that changes type once, and shows its contents unlabelled', () => {
        const model = createModel({
            sources: [source('Saved', {state: null}), source('Current', {state: {sort: 'a'}})]
        });

        expect(labelsOf(model)).toEqual({state: 'Changed'});
        expect(model.gridModel.store.records.map(it => it.id)).toEqual(['state', 'state.sort']);
        expect(model.changes.map(it => it.path)).toEqual(['state']);
    });

    it('reports a value that a source lacks as one difference', () => {
        const model = createModel({
            sources: [source('Dev', {max: 10, flag: true}), source('UAT', undefined)]
        });

        expect(Object.values(labelsOf(model))).toEqual(['Removed']);
    });

    it('shows only the properties that differ, unless asked for all', () => {
        const model = createModel({
            sources: [source('A', {same: 1, other: 2}), source('B', {same: 1, other: 3})]
        });
        const shownIds = () => model.gridModel.store.records.map(it => it.id);

        expect(shownIds()).toEqual(['other']);

        model.changesOnly = false;
        expect(shownIds()).toEqual(['same', 'other']);
    });

    it('updates the comparison when its sources change', () => {
        const model = createModel({sources: [source('A', {max: 1}), source('B', {max: 1})]});
        expect(model.hasChanges).toBe(false);

        model.sources = [source('A', {max: 1}), source('B', {max: 2}), source('C', {max: 3})];

        expect(model.hasChanges).toBe(true);
        expect(model.changes.map(it => it.path)).toEqual(['max']);
        expect(labelsOf(model)).toEqual({max: 'Differs'});
    });

    it('shows a property with a dot in its name beside a nested property of the same path', () => {
        const model = createModel({
            sources: [
                source('Saved', {'grid.sort': 'a', grid: {sort: 'a'}}),
                source('Current', {'grid.sort': 'b', grid: {sort: 'b'}})
            ]
        });

        expect(labelsOf(model)).toEqual({'"grid.sort"': 'Changed', 'grid.sort': 'Changed'});
    });

    it('compares primitive values at the root', () => {
        const model = createModel({sources: [source('A', 'red'), source('B', 'blue')]});

        expect(model.gridModel.store.records.map(it => it.data.change)).toEqual(['Changed']);
    });
});
