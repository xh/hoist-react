/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {dialog} from '@xh/hoist/cmp/dialog';
import {popover} from '@xh/hoist/cmp/popover';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {createElement} from 'react';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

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

    describe('with the on-screen keyboard', () => {
        it('takes the area above the keyboard while it is open', async () => {
            const viewport = stubVisualViewport(800);
            render(dialog({isOpen: true, title: 'Edit'}));
            await screen.findByRole('dialog');
            expect(overlay().style.getPropertyValue('--xh-dialog-viewport-height')).toBe('');

            // The browser shrinks the visual viewport, and pans it to reveal the focused input.
            viewport.update({height: 450, offsetTop: 60});
            expect(overlay().style.getPropertyValue('--xh-dialog-viewport-height')).toBe('450px');
            expect(overlay().style.getPropertyValue('--xh-dialog-viewport-top')).toBe('60px');

            viewport.update({height: 800, offsetTop: 0});
            expect(overlay().style.getPropertyValue('--xh-dialog-viewport-height')).toBe('');
        });

        it('does not take a zoomed page for an open keyboard', async () => {
            const viewport = stubVisualViewport(800);
            render(dialog({isOpen: true, title: 'Edit'}));
            await screen.findByRole('dialog');

            viewport.update({height: 400, scale: 2});
            expect(overlay().style.getPropertyValue('--xh-dialog-viewport-height')).toBe('');
        });
    });

    describe('on a drag', () => {
        it('prevents one that nothing under it can scroll, only while open', async () => {
            const {rerender} = render(dialog({isOpen: true, children: 'Body'}));
            const el = await screen.findByRole('dialog');
            expect(dragUp(el)).toBe('prevented');

            rerender(dialog({isOpen: false, children: 'Body'}));
            expect(dragUp(document.body)).toBe('allowed');
        });

        it('allows one that scrolls an element, until that element reaches its end', async () => {
            render(
                dialog({
                    isOpen: true,
                    children: createElement('div', {style: {overflowY: 'auto'}}, 'Long list')
                })
            );
            const el = await screen.findByText('Long list');
            // jsdom has no layout, so give the list a size.
            Object.defineProperties(el, {
                scrollHeight: {value: 500},
                offsetHeight: {value: 200}
            });
            expect(dragUp(el)).toBe('allowed');

            el.scrollTop = 300;
            expect(dragUp(el)).toBe('prevented');
        });
    });
});

//------------------
// Helpers
//------------------
const overlay = () => document.querySelector<HTMLElement>('.xh-dialog__overlay');

/** Drag a finger up over an element, and report whether the browser may pan or scroll for it. */
function dragUp(el: Element): 'allowed' | 'prevented' {
    fireEvent.touchStart(el, {touches: [{clientX: 100, clientY: 300}]});
    const allowed = fireEvent.touchMove(el, {touches: [{clientX: 100, clientY: 250}]});
    return allowed ? 'allowed' : 'prevented';
}

/** jsdom has no visual viewport. Stand one in, over a window of the given height. */
function stubVisualViewport(windowHeight: number) {
    const viewport = Object.assign(new EventTarget(), {
        height: windowHeight,
        offsetTop: 0,
        scale: 1
    });
    vi.stubGlobal('visualViewport', viewport);
    const clientHeight = vi
        .spyOn(document.documentElement, 'clientHeight', 'get')
        .mockReturnValue(windowHeight);
    // Nor has it `scrollIntoView`, which the dialog calls to keep the focused input in view.
    Element.prototype.scrollIntoView = vi.fn();
    onTestFinished(() => {
        delete Element.prototype.scrollIntoView;
        vi.unstubAllGlobals();
        clientHeight.mockRestore();
    });
    return {
        update(props: {height?: number; offsetTop?: number; scale?: number}) {
            Object.assign(viewport, props);
            act(() => void viewport.dispatchEvent(new Event('resize')));
        }
    };
}
