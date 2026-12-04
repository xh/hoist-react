/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {span} from '@xh/hoist/cmp/layout';
import {statCard} from '@xh/hoist/cmp/statcard';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen} from '@testing-library/react';
import {beforeAll, describe, expect, it} from 'vitest';

/**
 * How a StatCard behaves in a mobile app. It is the same component as on desktop, but its info
 * icon shows no tooltip, since mobile has no hover.
 */
describe('StatCard (mobile)', () => {
    beforeAll(() => initTestAppAsync({isMobileApp: true}));

    it('shows the info icon but no tooltip', () => {
        const {container} = render(
            statCard({
                title: 'Orders',
                value: 1,
                infoTooltip: 'Shipped orders only',
                infoIcon: span({className: 'custom-icon'})
            })
        );
        const info = container.querySelector('.xh-stat-card__info');
        expect(info.tagName).toBe('SPAN');
        expect(info.classList).not.toContain('xh-popover__target-wrapper');
        expect(info.querySelector('.custom-icon')).not.toBeNull();

        fireEvent.mouseEnter(info);
        expect(screen.queryByText('Shipped orders only')).toBeNull();
    });
});
