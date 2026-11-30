/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {type ColumnSpec, GridModel} from '@xh/hoist/cmp/grid';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, waitFor} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';
import {storeFilterField} from './StoreFilterField';

/**
 * `StoreFilterField` filters its store on each record's raw values, or on a column's
 * `searchValue` where the bound grid sets one.
 */
describe('StoreFilterField', () => {
    beforeAll(() => initTestAppAsync());

    it('filters on raw values, not the text a renderer shows', async () => {
        const filterTo = await renderAsync({field: 'qty', renderer: fmtQty});

        await filterTo('1234', [2]);
        await filterTo('1,234', []);
    });

    it("filters on a column's searchValue in place of its raw value", async () => {
        const filterTo = await renderAsync({field: 'qty', searchValue: fmtQty});

        await filterTo('1,234', [2]);
        await filterTo('1234', []);
    });
});

//------------------------
// Helpers
//------------------------
const fmtQty = (v: number) => v.toLocaleString('en-US');

// Render a field over a two-row grid, and return a function that filters it and checks the ids.
async function renderAsync(qtyCol: ColumnSpec) {
    const gridModel = new GridModel({columns: [{field: 'name'}, qtyCol]});
    onTestFinished(() => gridModel.destroy());
    gridModel.loadData([
        {id: 1, name: 'Alpha', qty: 10},
        {id: 2, name: 'Beta', qty: 1234}
    ]);

    const {container} = render(
            // The component looks up a model from context, which this test has none of.
            storeFilterField({model: gridModel, gridModel, filterBuffer: 0})
        ),
        input = container.querySelector('input');

    return async (value: string, ids: number[]) => {
        fireEvent.change(input, {target: {value}});
        await waitFor(() => expect(gridModel.store.records.map(it => it.id)).toEqual(ids));
    };
}
