/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {DateRangePickerModel} from '@xh/hoist/cmp/daterange';
import {dateRangePicker} from '@xh/hoist/desktop/cmp/daterange';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {press} from '@xh/hoist/test-support/dom';
import {render, screen, waitFor} from '@testing-library/react';
import {createElement, Fragment} from 'react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * How the desktop DateRangePicker opens and closes its popover. Toolbars often hold several
 * pickers side by side.
 */
describe('DateRangePicker', () => {
    beforeAll(() => initTestAppAsync());

    it('closes on a second click of its own trigger', async () => {
        render(picker('a'));

        press(screen.getByTestId('a-trigger'));
        await screen.findByTestId('a-popover');

        press(screen.getByTestId('a-trigger'));
        await waitFor(() => expect(screen.queryByTestId('a-popover')).toBeNull());
    });

    it('closes when the trigger of another picker is clicked', async () => {
        render(createElement(Fragment, null, picker('a'), picker('b')));

        press(screen.getByTestId('a-trigger'));
        await screen.findByTestId('a-popover');

        press(screen.getByTestId('b-trigger'));
        await screen.findByTestId('b-popover');
        await waitFor(() => expect(screen.queryByTestId('a-popover')).toBeNull());
    });
});

function picker(testId: string) {
    const model = new DateRangePickerModel();
    onTestFinished(() => model.destroy());
    return dateRangePicker({model, testId});
}
