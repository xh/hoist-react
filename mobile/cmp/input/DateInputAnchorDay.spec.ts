/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {HoistModel} from '@xh/hoist/core';
import {dateInput} from '@xh/hoist/mobile/cmp/input';
import {bindable} from '@xh/hoist/mobx';
import {hoistCore, initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen} from '@testing-library/react';
import {afterEach, beforeAll, beforeEach, describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * The day the mobile DateInput marks as today, for a browser in New York already past midnight
 * while the app's Los Angeles zone is still on the previous day.
 */
describe('DateInput anchorDay (mobile)', () => {
    beforeAll(async () => {
        hoistCore.environment.appTimeZone = 'America/Los_Angeles';
        vi.useFakeTimers({toFake: ['Date'], now: NY_PAST_MIDNIGHT});
        try {
            await initTestAppAsync({isMobileApp: true});
        } finally {
            vi.useRealTimers();
        }
    });

    beforeEach(() => vi.useFakeTimers({toFake: ['Date'], now: NY_PAST_MIDNIGHT}));
    afterEach(() => vi.useRealTimers());

    it.each([
        [undefined, '2025-09-16'],
        ['appDay', '2025-09-15']
    ] as const)('marks today by anchorDay %s', async (anchorDay, expected) => {
        const model = new ValueModel();
        onTestFinished(() => model.destroy());
        const {container, unmount} = render(dateInput({model, bind: 'value', anchorDay}));
        onTestFinished(unmount);

        fireEvent.click(container.querySelector('.xh-date-input__display'));
        const picker = await screen.findByRole('dialog');
        expect(picker.querySelector('.rdp-today')?.getAttribute('data-day')).toBe(expected);
    });
});

// 00:30 on Sep 16 in New York is 21:30 on Sep 15 in Los Angeles.
const NY_PAST_MIDNIGHT = new Date(2025, 8, 16, 0, 30);

class ValueModel extends HoistModel {
    @bindable accessor value: Date = null;
}
