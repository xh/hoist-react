/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {sparkline} from '@xh/hoist/cmp/sparkline';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render} from '@testing-library/react';
import {beforeAll, describe, expect, it, vi} from 'vitest';

/**
 * How a Sparkline behaves in a mobile app. It is the same component as on desktop, but with no
 * tooltip, since mobile has no hover.
 */
describe('Sparkline (mobile)', () => {
    beforeAll(() => initTestAppAsync({isMobileApp: true}));

    it('shows no tooltip and builds no content', () => {
        const tooltip = vi.fn(() => 'Up 4%'),
            plain = render(sparkline({data: [1, 2]})).container.firstElementChild,
            withTip = render(sparkline({data: [1, 2], tooltip})).container.firstElementChild;

        fireEvent.mouseEnter(withTip);
        expect(withTip.outerHTML).toBe(plain.outerHTML);
        expect(tooltip).not.toHaveBeenCalled();
    });
});
