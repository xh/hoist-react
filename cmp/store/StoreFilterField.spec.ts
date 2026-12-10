/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {type ColumnSpec, GridModel} from '@xh/hoist/cmp/grid';
import type {PlainObject} from '@xh/hoist/core';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {act, fireEvent, render, waitFor} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';
import {storeFilterField} from './StoreFilterField';

/**
 * `StoreFilterField` filters its store on what each cell shows - the text of a column's
 * `textRenderer`, or one its renderer carries, else the raw value.
 */
describe('StoreFilterField', () => {
    beforeAll(() => initTestAppAsync());

    it('filters on raw values, not the text a renderer shows', async () => {
        const filterTo = await renderAsync({field: 'qty', renderer: fmtQty});

        await filterTo('1234', [2]);
        await filterTo('1,234', []);
    });

    it('filters on the text a text renderer shows, with or without its commas', async () => {
        const filterTo = await renderAsync({field: 'qty', textRenderer: fmtQty});

        await filterTo('1,234', [2]);
        await filterTo('1234', [2]);
        await filterTo('1,2', [2]);
    });

    it('filters on raw values with matchRawValues', async () => {
        const filterTo = await renderAsync(
            {field: 'qty', textRenderer: fmtQty},
            {matchRawValues: true}
        );

        await filterTo('1234', [2]);
        await filterTo('1,234', []);
    });

    it('formats each cell once while focused, and again after losing focus', async () => {
        const textRenderer = vi.fn(fmtQty),
            filterTo = await renderAsync({field: 'qty', textRenderer}),
            input = document.querySelector('.xh-store-filter-field input') as HTMLInputElement;

        act(() => input.focus());
        await filterTo('1', [1, 2]);
        await filterTo('12', [2]);
        expect(textRenderer).toHaveBeenCalledTimes(2);

        act(() => input.blur());
        await filterTo('1', [1, 2]);
        expect(textRenderer).toHaveBeenCalledTimes(4);
    });
});

//------------------------
// Helpers
//------------------------
const fmtQty = (v: number) => v.toLocaleString('en-US');

// Render a field over a two-row grid, and return a function that filters it and checks the ids.
async function renderAsync(qtyCol: ColumnSpec, props: PlainObject = {}) {
    const gridModel = new GridModel({columns: [{field: 'name'}, qtyCol]});
    onTestFinished(() => gridModel.destroy());
    gridModel.loadData([
        {id: 1, name: 'Alpha', qty: 10},
        {id: 2, name: 'Beta', qty: 1234}
    ]);

    const {container} = render(
            // The component looks up a model from context, which this test has none of.
            storeFilterField({model: gridModel, gridModel, filterBuffer: 0, ...props})
        ),
        input = container.querySelector('input');

    return async (value: string, ids: number[]) => {
        fireEvent.change(input, {target: {value}});
        await waitFor(() => expect(gridModel.store.records.map(it => it.id)).toEqual(ids));
    };
}
