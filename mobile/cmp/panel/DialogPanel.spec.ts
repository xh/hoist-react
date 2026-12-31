/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {menuButton} from '@xh/hoist/cmp/button';
import {dialogPanel} from '@xh/hoist/mobile/cmp/panel';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {beforeAll, describe, expect, it, vi} from 'vitest';

/**
 * The mobile DialogPanel shows a full-screen panel in a Dialog. Hoist's mobile column chooser,
 * zone mapper and grouping chooser build on it.
 */
describe('DialogPanel', () => {
    beforeAll(() => initTestAppAsync({isMobileApp: true}));

    it('shows its panel in a modal dialog, with the panel title and no dialog title bar', async () => {
        render(dialogPanel({isOpen: true, title: 'Columns', children: 'Body'}));
        const el = await screen.findByRole('dialog');

        expect(el.classList).toContain('xh-dialog-panel');
        expect(el.getAttribute('aria-modal')).toBe('true');
        expect(el.querySelector('.xh-dialog__header')).toBeNull();
        expect(el.querySelector('.xh-panel')).toBeTruthy();
        expect(screen.getByText('Columns')).toBeTruthy();
    });

    it('stays open on Escape and on a backdrop press', async () => {
        render(dialogPanel({isOpen: true, children: 'Body'}));
        const el = await screen.findByRole('dialog');

        fireEvent.keyDown(el, {key: 'Escape'});
        fireEvent.mouseDown(document.querySelector('.xh-dialog__backdrop'));
        expect(screen.getByRole('dialog')).toBeTruthy();
    });

    it('asks to close on browser Back', async () => {
        const onClose = vi.fn();
        render(dialogPanel({isOpen: true, onClose, children: 'Body'}));
        await screen.findByRole('dialog');

        window.history.back();
        await waitFor(() => expect(onClose).toHaveBeenCalledOnce());
    });

    it('closes only a menu open within it on browser Back', async () => {
        const onClose = vi.fn();
        render(
            dialogPanel({
                isOpen: true,
                onClose,
                children: menuButton({text: 'More', menuItems: [{text: 'Archive'}]})
            })
        );
        fireEvent.click(await screen.findByText('More'));
        await screen.findByText('Archive');

        window.history.back();
        await waitFor(() => expect(screen.queryByText('Archive')).toBeNull());
        expect(onClose).not.toHaveBeenCalled();
    });

    it('renders nothing while closed', async () => {
        render(dialogPanel({isOpen: false, children: 'Body'}));
        await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    });
});
