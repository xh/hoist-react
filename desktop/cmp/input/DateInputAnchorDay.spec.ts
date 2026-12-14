/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {HoistModel} from '@xh/hoist/core';
import type {DateInputProps} from '@xh/hoist/desktop/cmp/input';
import {dateInput} from '@xh/hoist/desktop/cmp/input';
import {bindable} from '@xh/hoist/mobx';
import {hoistCore, initTestAppAsync} from '@xh/hoist/test-support';
import {LocalDate} from '@xh/hoist/utils/datetime';
import {fireEvent, render, waitFor} from '@testing-library/react';
import {afterEach, beforeAll, beforeEach, describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * The day the desktop DateInput treats as today, for a user whose browser has moved to the next
 * day before the app's time zone has. The browser runs in America/New_York (see
 * vitest.config.mts), and the app here runs in America/Los_Angeles.
 */
describe('DateInput anchorDay', () => {
    beforeAll(async () => {
        hoistCore.environment.appTimeZone = 'America/Los_Angeles';
        vi.useFakeTimers({toFake: ['Date'], now: NY_PAST_MIDNIGHT});
        try {
            await initTestAppAsync();
        } finally {
            vi.useRealTimers();
        }
    });

    beforeEach(() => vi.useFakeTimers({toFake: ['Date'], now: NY_PAST_MIDNIGHT}));
    afterEach(() => vi.useRealTimers());

    it.each<[DateInputProps['anchorDay'], string]>([
        [undefined, '2025-09-16'],
        ['appDay', '2025-09-15'],
        [() => LocalDate.get('2025-09-10'), '2025-09-10']
    ])('marks today by anchorDay %s', async (anchorDay, expected) => {
        await openPickerAsync({anchorDay});
        expect(todayMark()).toBe(expected);
    });

    it("selects the app's day on Today with 'appDay'", async () => {
        const {model} = await openPickerAsync({anchorDay: 'appDay', showActionsBar: true});

        fireEvent.click(actionButton('Today'));

        expect(model.value).toEqual(new Date(2025, 8, 15));
    });

    it("applies a time edit to the app's day with 'appDay' when no date is selected", async () => {
        const {model} = await openPickerAsync({anchorDay: 'appDay', timePrecision: 'minute'});

        fireEvent.keyDown(document.querySelector('.xh-time-picker__field--hour input'), {
            key: 'ArrowUp'
        });

        expect(model.value).toEqual(new Date(2025, 8, 15, 1));
    });

    it("enables Today by the app's day with 'appDay'", async () => {
        const maxDate = new Date(2025, 8, 15);

        await openPickerAsync({maxDate, showActionsBar: true});
        expect(actionButton('Today').disabled).toBe(true);

        await openPickerAsync({maxDate, showActionsBar: true, anchorDay: 'appDay'});
        expect(actionButton('Today').disabled).toBe(false);
    });
});

// 00:30 on Sep 16 in New York is 21:30 on Sep 15 in Los Angeles.
const NY_PAST_MIDNIGHT = new Date(2025, 8, 16, 0, 30);

class FormModel extends HoistModel {
    @bindable accessor value: Date = null;
}

let rendered: ReturnType<typeof render> = null;

async function openPickerAsync(props: Partial<DateInputProps>) {
    rendered?.unmount();
    const model = new FormModel();
    onTestFinished(() => model.destroy());

    rendered = render(dateInput({model, bind: 'value', ...props}));
    onTestFinished(() => {
        rendered?.unmount();
        rendered = null;
    });

    fireEvent.click(rendered.container.querySelector('.xh-date-input__picker-icon'));
    await waitFor(() => expect(document.querySelector('.rdp-root')).not.toBeNull());
    return {model};
}

function todayMark(): string {
    return document.querySelector('.rdp-today')?.getAttribute('data-day') ?? null;
}

function actionButton(text: string): HTMLButtonElement {
    return [...document.querySelectorAll<HTMLButtonElement>('.xh-date-input__actions button')].find(
        it => it.textContent === text
    );
}
