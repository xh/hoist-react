/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {drawer} from '@xh/hoist/cmp/drawer';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {stubVisualViewport} from '@xh/hoist/test-support/dom';
import {fireEvent, render, screen} from '@testing-library/react';
import {createElement} from 'react';
import {beforeAll, describe, expect, it, vi} from 'vitest';

/** The Drawer in a mobile app, where it serves as a navigation blade. */
describe('Drawer on mobile', () => {
    beforeAll(() => initTestAppAsync({isMobileApp: true}));

    it('closes on a tap on the backdrop', async () => {
        const onClose = vi.fn();
        render(drawer({isOpen: true, onClose, children: 'Nav'}));
        await screen.findByText('Nav');

        fireEvent.mouseDown(document.querySelector('.xh-drawer__backdrop'));
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it('shows a minimal close button in its title bar', async () => {
        render(drawer({isOpen: true, title: 'Menu', onClose: vi.fn(), children: 'Nav'}));
        const close = await screen.findByLabelText('Close');
        expect(close.classList).toContain('xh-button--minimal');
    });

    it('renders its children in a portal over the app', async () => {
        const {container} = render(
            drawer({isOpen: true, children: createElement('nav', null, 'Nav')})
        );
        const nav = await screen.findByText('Nav');
        expect(container.contains(nav)).toBe(false);
        expect(nav.closest('[data-floating-ui-portal]')).toBeTruthy();
    });

    it('renders within its parent when inline', async () => {
        const {container} = render(
            drawer({isOpen: true, inline: true, children: createElement('nav', null, 'Nav')})
        );
        expect(container.contains(await screen.findByText('Nav'))).toBe(true);
        expect(document.body.classList.contains('xh-overlay-open')).toBe(false);
    });

    it('takes the area above the on-screen keyboard while it is open', async () => {
        const viewport = stubVisualViewport(800);
        render(drawer({isOpen: true, children: 'Form'}));
        await screen.findByText('Form');
        const overlay = document.querySelector<HTMLElement>('.xh-drawer__overlay'),
            openClass = 'xh-drawer__overlay--keyboard-open';
        expect(overlay.classList).not.toContain(openClass);

        viewport.update({height: 450, offsetTop: 60});
        expect(overlay.classList).toContain(openClass);
        expect(overlay.style.getPropertyValue('--xh-dialog-viewport-height')).toBe('450px');
        expect(overlay.style.getPropertyValue('--xh-dialog-viewport-top')).toBe('60px');

        viewport.update({height: 800, offsetTop: 0});
        expect(overlay.classList).not.toContain(openClass);
    });

    it('keeps to its parent when inline, with the on-screen keyboard open', async () => {
        const viewport = stubVisualViewport(800);
        render(drawer({isOpen: true, inline: true, children: 'Form'}));
        await screen.findByText('Form');

        viewport.update({height: 450});
        expect(document.querySelector('.xh-drawer__overlay--keyboard-open')).toBeNull();
    });
});
