/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {drawer, type DrawerProps} from '@xh/hoist/cmp/drawer';
import {popover} from '@xh/hoist/cmp/popover';
import {XH} from '@xh/hoist/core';
import {dialog} from '@xh/hoist/cmp/dialog';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {createElement, Fragment, type ReactNode} from 'react';
import {beforeAll, describe, expect, it, vi} from 'vitest';

/**
 * How the Drawer docks, opens, closes and holds focus. Apps build menu blades and side panels on it,
 * often opening Hoist's own dialogs from within it.
 */
describe('Drawer', () => {
    beforeAll(() => initTestAppAsync());

    const open = (props: DrawerProps = {}) =>
        drawer({
            isOpen: true,
            title: 'Menu',
            children: createElement('button', {type: 'button'}, 'Inside'),
            ...props
        });

    const both = (...children: ReactNode[]) => createElement(Fragment, null, ...children);

    const addTrigger = () => {
        const trigger = document.createElement('button');
        document.body.appendChild(trigger);
        trigger.focus();
        return trigger;
    };

    it('docks to the left by default, sized by size', async () => {
        render(open({size: 280}));
        await screen.findByRole('dialog');
        expect(document.querySelector('.xh-drawer__overlay').classList).toContain(
            'xh-drawer--left'
        );
        expect(document.querySelector<HTMLElement>('.xh-drawer').style.width).toBe('280px');
    });

    it('docks to the given side, sizing height for top and bottom', async () => {
        render(open({side: 'bottom', size: '50%'}));
        await screen.findByRole('dialog');
        expect(document.querySelector('.xh-drawer__overlay').classList).toContain(
            'xh-drawer--bottom'
        );
        const el = document.querySelector<HTMLElement>('.xh-drawer');
        expect(el.style.height).toBe('50%');
        expect(el.style.width).toBe('');
    });

    it('takes a width layout prop over its size', async () => {
        render(open({size: 280, width: 400}));
        const el = await screen.findByRole('dialog');
        expect(el.style.width).toBe('400px');
    });

    it('uses its defaults when side, size and animate are null', async () => {
        render(open({side: null, size: null, animate: null}));
        await screen.findByRole('dialog');
        expect(document.querySelector('.xh-drawer__overlay').classList).toContain(
            'xh-drawer--left'
        );
        expect(document.querySelector<HTMLElement>('.xh-drawer').style.width).toBe(
            'min(320px, 85%)'
        );
    });

    it('asks to close on Escape, on the close button and on a click outside', async () => {
        const onClose = vi.fn();
        render(open({onClose}));
        const el = await screen.findByRole('dialog');

        fireEvent.keyDown(el, {key: 'Escape'});
        fireEvent.click(screen.getByLabelText('Close'));
        fireEvent.mouseDown(document.querySelector('.xh-drawer__backdrop'));
        expect(onClose).toHaveBeenCalledTimes(3);
    });

    it('renders no header without a title, and is still a dialog', async () => {
        render(open({title: null}));
        expect(await screen.findByRole('dialog')).toBeTruthy();
        expect(document.querySelector('.xh-drawer__header')).toBeNull();
    });

    it('moves focus in on open and back on close', async () => {
        const trigger = addTrigger(),
            {rerender} = render(open());
        const el = await screen.findByRole('dialog');
        await waitFor(() => expect(el.contains(document.activeElement)).toBe(true));

        rerender(open({isOpen: false}));
        await waitFor(() => expect(document.activeElement).toBe(trigger));
        trigger.remove();
    });

    it('keeps open when a popover within it is used', async () => {
        const onClose = vi.fn();
        render(
            open({
                onClose,
                children: popover({
                    content: createElement('button', {type: 'button'}, 'Choice'),
                    children: createElement('button', {type: 'button'}, 'Choose')
                })
            })
        );
        fireEvent.click(await screen.findByText('Choose'));
        const choice = await screen.findByText('Choice');
        fireEvent.mouseDown(choice);
        fireEvent.click(choice);

        expect(onClose).not.toHaveBeenCalled();
        expect(screen.getByRole('dialog')).toBeTruthy();
    });

    it('keeps the page locked until both a drawer and a dialog within it close', async () => {
        const inner = (isOpen: boolean) => dialog({isOpen, title: 'Confirm'}),
            {rerender} = render(open({children: inner(true)}));
        await screen.findByText('Confirm');

        rerender(open({children: inner(false)}));
        await waitFor(() => expect(screen.queryByText('Confirm')).toBeNull());
        expect(document.body.classList.contains('xh-overlay-open')).toBe(true);

        rerender(open({isOpen: false, children: inner(false)}));
        await waitFor(() =>
            expect(document.body.classList.contains('xh-overlay-open')).toBe(false)
        );
    });

    it('asks to close when the route changes', async () => {
        const onClose = vi.fn();
        render(open({onClose}));
        await screen.findByRole('dialog');

        // The router does not run in tests - set its state as a navigation would.
        act(() => XH.routerModel['setCurrentState']({name: 'other', params: {}}));
        await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    });

    it('lets a sibling dialog opened over it take Escape', async () => {
        const onDrawerClose = vi.fn(),
            onDialogClose = vi.fn();
        render(
            both(
                open({onClose: onDrawerClose}),
                dialog({isOpen: true, title: 'Confirm', onClose: onDialogClose})
            )
        );
        const dialogEl = (await screen.findByText('Confirm')).closest('.xh-dialog');
        const drawerEl = document.querySelector('.xh-drawer');
        expect(
            drawerEl.compareDocumentPosition(dialogEl) & Node.DOCUMENT_POSITION_FOLLOWING
        ).toBeTruthy();

        fireEvent.keyDown(dialogEl, {key: 'Escape'});
        expect(onDialogClose).toHaveBeenCalledTimes(1);
        expect(onDrawerClose).not.toHaveBeenCalled();
    });

    it.each([
        {animate: false, dialogFirst: false},
        {animate: true, dialogFirst: false},
        {animate: false, dialogFirst: true},
        {animate: true, dialogFirst: true}
    ])(
        'returns focus sanely when an item closes the drawer and opens a dialog at once (%o)',
        async ({animate, dialogFirst}) => {
            const trigger = addTrigger(),
                item = createElement('button', {type: 'button'}, 'About'),
                view = (drawerOpen: boolean, dialogOpen: boolean) => {
                    const drawerEl = open({isOpen: drawerOpen, animate, children: item}),
                        dialogEl = dialog({isOpen: dialogOpen, title: 'About app'});
                    return dialogFirst ? both(dialogEl, drawerEl) : both(drawerEl, dialogEl);
                };

            const {rerender} = render(view(true, false));
            const itemEl = await screen.findByText('About');
            itemEl.focus();

            rerender(view(false, true));
            const dialogEl = (await screen.findByText('About app')).closest('.xh-dialog');
            await waitFor(() => expect(dialogEl.contains(document.activeElement)).toBe(true));
            await waitFor(() => expect(document.querySelector('.xh-drawer')).toBeNull());

            rerender(view(false, false));
            await waitFor(() => expect(document.activeElement).toBe(trigger));
            trigger.remove();
        }
    );

    describe('with inline', () => {
        // A drawer within a panel, with a button elsewhere in the app beside it.
        const app = (props: DrawerProps = {}) =>
            createElement(
                'div',
                null,
                createElement('button', {type: 'button'}, 'Elsewhere'),
                createElement('div', {className: 'host'}, open({inline: true, ...props}))
            );

        it('renders within its parent, not in a portal', async () => {
            render(app());
            const el = await screen.findByRole('dialog');
            expect(document.querySelector('.host').contains(el)).toBe(true);
            expect(el.closest('[data-floating-ui-portal]')).toBeNull();
            expect(document.querySelector('.xh-drawer__overlay').classList).toContain(
                'xh-drawer--inline'
            );
        });

        it('leaves the rest of the app usable and the page free to scroll', async () => {
            render(app());
            const el = await screen.findByRole('dialog');
            const elsewhere = screen.getByText('Elsewhere');
            await waitFor(() => expect(el.contains(document.activeElement)).toBe(true));

            expect(el.getAttribute('aria-modal')).toBe('false');
            expect(elsewhere.closest('[aria-hidden="true"], [inert]')).toBeNull();
            expect(document.body.classList.contains('xh-overlay-open')).toBe(false);
        });

        it('asks to close on its backdrop and on Escape, but not on a click elsewhere', async () => {
            const onClose = vi.fn();
            render(app({onClose}));
            const el = await screen.findByRole('dialog');

            fireEvent.mouseDown(screen.getByText('Elsewhere'));
            expect(onClose).not.toHaveBeenCalled();

            fireEvent.mouseDown(document.querySelector('.xh-drawer__backdrop'));
            fireEvent.keyDown(el, {key: 'Escape'});
            expect(onClose).toHaveBeenCalledTimes(2);
        });

        it('leaves focus where the user moved it when it closes', async () => {
            const {rerender} = render(app());
            const el = await screen.findByRole('dialog');
            await waitFor(() => expect(el.contains(document.activeElement)).toBe(true));

            const elsewhere = screen.getByText('Elsewhere');
            elsewhere.focus();
            rerender(app({isOpen: false}));
            await waitFor(() => expect(document.querySelector('.xh-drawer')).toBeNull());
            expect(document.activeElement).toBe(elsewhere);
        });
    });

    describe('with animate', () => {
        const overlay = () => document.querySelector<HTMLElement>('.xh-drawer__overlay');

        it('stays mounted until an animated close ends', async () => {
            const {rerender} = render(open({animate: true}));
            await screen.findByRole('dialog');

            rerender(open({animate: true, isOpen: false}));
            expect(document.querySelector('.xh-drawer')).toBeTruthy();
            expect(overlay().dataset.status).toBe('close');
            await waitFor(() => expect(document.querySelector('.xh-drawer')).toBeNull());
        });

        it('adds no status attribute when not animated, as for a dialog', async () => {
            render(both(open(), dialog({isOpen: true, title: 'Confirm'})));
            await screen.findByText('Confirm');
            expect(overlay().hasAttribute('data-status')).toBe(false);
            expect(document.querySelector('.xh-dialog__overlay').hasAttribute('data-status')).toBe(
                false
            );
        });

        it('unmounts at once when not animated', async () => {
            const {rerender} = render(open());
            await screen.findByRole('dialog');

            rerender(open({isOpen: false}));
            expect(document.querySelector('.xh-drawer')).toBeNull();
        });

        it('returns focus as an animated close starts', async () => {
            const trigger = addTrigger(),
                {rerender} = render(open({animate: true}));
            const el = await screen.findByRole('dialog');
            await waitFor(() => expect(el.contains(document.activeElement)).toBe(true));

            rerender(open({animate: true, isOpen: false}));
            await waitFor(() => expect(document.activeElement).toBe(trigger), {timeout: 100});
            expect(document.querySelector('.xh-drawer')).toBeTruthy();
            trigger.remove();
        });

        it('ignores Escape and clicks outside while closing', async () => {
            const onClose = vi.fn(),
                {rerender} = render(open({animate: true, onClose}));
            await screen.findByRole('dialog');

            rerender(open({animate: true, onClose, isOpen: false}));
            fireEvent.keyDown(document.querySelector('.xh-drawer'), {key: 'Escape'});
            fireEvent.mouseDown(document.querySelector('.xh-drawer__backdrop'));
            expect(onClose).not.toHaveBeenCalled();
        });

        it('ends open when reopened during an animated close', async () => {
            const {rerender} = render(open({animate: true}));
            await screen.findByRole('dialog');

            rerender(open({animate: true, isOpen: false}));
            rerender(open({animate: true}));
            await new Promise(resolve => setTimeout(resolve, 300));
            expect(document.querySelector('.xh-drawer')).toBeTruthy();
            expect(overlay().dataset.status).toBe('open');
        });

        it('does not animate when reduced motion is preferred', async () => {
            const spy = vi.spyOn(window, 'matchMedia').mockImplementation(
                query =>
                    ({
                        matches: query.includes('prefers-reduced-motion: reduce'),
                        media: query,
                        addEventListener: () => {},
                        removeEventListener: () => {}
                    }) as unknown as MediaQueryList
            );
            const {rerender} = render(open({animate: true}));
            await screen.findByRole('dialog');

            rerender(open({animate: true, isOpen: false}));
            expect(document.querySelector('.xh-drawer')).toBeNull();
            spy.mockRestore();
        });
    });
});
