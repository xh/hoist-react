/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {badge} from '@xh/hoist/cmp/badge';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen} from '@testing-library/react';
import {beforeAll, describe, expect, it} from 'vitest';

/** A badge fills with a color family, from its `color` or its `intent`, and labels it to match. */
describe('Badge', () => {
    beforeAll(() => initTestAppAsync());

    const renderBadge = (props: any) =>
        render(badge({children: '3', ...props})).container.firstElementChild as HTMLElement;

    it('fills with its intent family', () => {
        const el = renderBadge({intent: 'danger'});

        expect(el.classList).toContain('xh-badge--colored');
        expect(el.style.getPropertyValue('--_color')).toBe('var(--xh-intent-danger)');
    });

    it('lets a color take precedence over an intent', () => {
        const el = renderBadge({intent: 'danger', color: 'pink'});

        expect(el.style.getPropertyValue('--_color')).toBe('var(--xh-pink)');
        expect(el.style.getPropertyValue('--_color-label-color')).toBe(
            'var(--xh-pink-label-color)'
        );
    });

    it('shows its tooltip on hover, without a wrapper element', async () => {
        const el = renderBadge({tooltip: {content: '3 unread', hoverOpenDelay: 0}});
        expect(el.classList).toContain('xh-badge');

        fireEvent.mouseEnter(el);
        await screen.findByText('3 unread');
    });

    it('keeps the neutral badge colors with no color or intent', () => {
        expect(renderBadge({}).classList).not.toContain('xh-badge--colored');
    });
});
