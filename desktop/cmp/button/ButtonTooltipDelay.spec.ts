/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {button} from '@xh/hoist/cmp/button';
import {Icon} from '@xh/hoist/icon';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';

/** A tooltip that is the only label opens sooner than one that adds detail to visible text. */
describe('Button tooltip open delay', () => {
    beforeAll(() => initTestAppAsync());
    beforeEach(() => {
        vi.useFakeTimers();
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    const isOpenAfter = async (ms: number) => {
        await act(() => vi.advanceTimersByTimeAsync(ms));
        return screen.queryByRole('tooltip') != null;
    };

    it('is 200ms on an icon-only button', async () => {
        render(button({icon: Icon.add(), tooltip: 'Add', testId: 'b'}));
        fireEvent.mouseEnter(screen.getByTestId('b'));
        expect(await isOpenAfter(150)).toBe(false);
        expect(await isOpenAfter(100)).toBe(true);
    });

    it('is 500ms on a button with text', async () => {
        render(button({icon: Icon.add(), text: 'Add', tooltip: 'Add a row', testId: 'b'}));
        fireEvent.mouseEnter(screen.getByTestId('b'));
        expect(await isOpenAfter(450)).toBe(false);
        expect(await isOpenAfter(100)).toBe(true);
    });
});
