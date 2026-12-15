/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {dialog} from '@xh/hoist/cmp/dialog';
import {popover} from '@xh/hoist/cmp/popover';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {createElement} from 'react';
import {beforeAll, describe, expect, it, vi} from 'vitest';

/** The shared Dialog in a mobile app, where popovers and pickers open from within it. */
describe('Dialog on mobile', () => {
    beforeAll(() => initTestAppAsync({isMobileApp: true}));

    it('closes only a popover within it on Escape', async () => {
        const onClose = vi.fn();
        render(
            dialog({
                isOpen: true,
                title: 'Edit',
                onClose,
                children: popover({
                    content: createElement('button', {type: 'button'}, 'Choice'),
                    children: createElement('button', {type: 'button'}, 'Choose')
                })
            })
        );
        fireEvent.click(await screen.findByText('Choose'));
        const choice = await screen.findByText('Choice');

        fireEvent.keyDown(choice, {key: 'Escape'});
        await waitFor(() => expect(screen.queryByText('Choice')).toBeNull());
        expect(onClose).not.toHaveBeenCalled();
        expect(screen.getByRole('dialog')).toBeTruthy();
    });
});
