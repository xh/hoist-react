/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {HoistModel} from '@xh/hoist/core';
import {dateInput} from '@xh/hoist/mobile/cmp/input';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/** The mobile DateInput opens its calendar in a Dialog, and commits the day the user taps. */
describe('DateInput (mobile)', () => {
    beforeAll(() => initTestAppAsync({isMobileApp: true}));

    it('opens its picker in a dialog on a tap, and commits a day on select', async () => {
        const model = new ValueModel(new Date(2026, 11, 1));
        onTestFinished(() => model.destroy());
        const {container} = render(dateInput({model, bind: 'value'}));

        fireEvent.click(container.querySelector('.xh-date-input__display'));
        const picker = await screen.findByRole('dialog');
        expect(picker.classList).toContain('xh-date-input__picker-dialog');

        fireEvent.click(within(picker).getByText('15'));
        expect(model.value.getDate()).toBe(15);
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });
});

class ValueModel extends HoistModel {
    @bindable accessor value: Date;

    constructor(value: Date) {
        super();
        this.value = value;
    }
}
