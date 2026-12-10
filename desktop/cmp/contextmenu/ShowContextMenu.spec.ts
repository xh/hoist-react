/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {MenuItem} from '@xh/hoist/core';
import {contextMenu, showContextMenu} from '@xh/hoist/desktop/cmp/contextmenu';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {act, fireEvent, screen} from '@testing-library/react';
import {beforeAll, describe, expect, it} from 'vitest';

/**
 * `showContextMenu` opens a menu at a point. A menu with no visible item opens nothing, so the
 * user's next click is not lost to an empty popover's backdrop.
 */
describe('showContextMenu', () => {
    beforeAll(() => initTestAppAsync());

    const hideAll = (me: MenuItem) => (me.hidden = true);

    it('opens nothing when a prepareFn hides every item', async () => {
        await act(async () =>
            showContextMenu(
                contextMenu({
                    menuItems: [
                        {text: 'Rename', prepareFn: hideAll},
                        '-',
                        {text: 'Close', prepareFn: hideAll}
                    ]
                })
            )
        );

        expect(document.querySelector('.xh-context-menu__backdrop')).toBeNull();
    });

    it('opens a menu with at least one visible item', async () => {
        await act(async () =>
            showContextMenu(
                contextMenu({menuItems: [{text: 'Rename', prepareFn: hideAll}, {text: 'Close'}]})
            )
        );

        expect(await screen.findByText('Close')).toBeTruthy();
        expect(screen.queryByText('Rename')).toBeNull();

        fireEvent.click(document.querySelector('.xh-context-menu__backdrop'));
    });
});
