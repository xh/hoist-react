/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {contextMenu, showContextMenu} from '@xh/hoist/desktop/cmp/contextmenu';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {act, fireEvent, screen, waitFor} from '@testing-library/react';
import {afterEach, beforeAll, describe, expect, it, vi} from 'vitest';

/**
 * How showContextMenu opens a menu from app code, with no component to attach it to. Apps call it
 * from their own event handlers, such as a button click or a capture-phase right-click.
 */
describe('showContextMenu', () => {
    beforeAll(() => initTestAppAsync());

    // Each menu opens in a shared root, so close any left open.
    afterEach(async () => {
        const backdrop = document.querySelector('.xh-context-menu__backdrop');
        if (backdrop) await act(async () => fireEvent.contextMenu(backdrop));
    });

    it('shows a menu with no rendered target, and runs a chosen item', async () => {
        const actionFn = vi.fn();
        act(() =>
            showContextMenu(contextMenu({menuItems: [{text: 'Copy', testId: 'copy', actionFn}]}), {
                left: 40,
                top: 50
            })
        );

        fireEvent.click(await screen.findByTestId('copy'));

        await waitFor(() => expect(actionFn).toHaveBeenCalledTimes(1));
        await waitFor(() => expect(screen.queryByTestId('copy')).toBeNull());
    });

    it('replaces a menu that is already showing', async () => {
        act(() => showContextMenu(contextMenu({menuItems: [{text: 'Copy', testId: 'copy'}]})));
        await screen.findByTestId('copy');

        act(() => showContextMenu(contextMenu({menuItems: [{text: 'Paste', testId: 'paste'}]})));

        await screen.findByTestId('paste');
        expect(screen.queryByTestId('copy')).toBeNull();
    });
});
