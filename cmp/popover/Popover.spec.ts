/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {popover, type PopoverProps} from '@xh/hoist/cmp/popover';
import {portalContainerProvider} from '@xh/hoist/cmp/popover/impl/PortalContainerProvider';
import {XH} from '@xh/hoist/core';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {createElement, Fragment} from 'react';
import {afterEach, beforeAll, beforeEach, describe, expect, it, vi} from 'vitest';

/**
 * How Hoist's Popover opens, closes and nests. Menus, pickers and choosers across desktop build on
 * it, and app tests drive it through these same interactions.
 */
describe('Popover', () => {
    beforeAll(() => initTestAppAsync());

    const target = (text = 'Open') => createElement('button', {type: 'button'}, text);

    const withPopover = (props: PopoverProps = {}) =>
        popover({content: createElement('div', null, 'Body'), children: target(), ...props});

    it('opens on a click of its target and closes on a second click', async () => {
        render(withPopover());

        fireEvent.click(screen.getByText('Open'));
        await screen.findByText('Body');

        fireEvent.click(screen.getByText('Open'));
        await waitFor(() => expect(screen.queryByText('Body')).toBeNull());
    });

    it('marks the element it targets, inside its wrapper', () => {
        render(withPopover());
        const button = screen.getByText('Open');
        expect(button.classList.contains('xh-popover__target')).toBe(true);
        expect(button.parentElement.classList.contains('xh-popover__target-wrapper')).toBe(true);
        expect(button.parentElement.classList.contains('xh-popover__target')).toBe(false);
    });

    it('marks its target active while open, unless controlled', async () => {
        const {unmount} = render(withPopover());
        const isActive = () =>
            screen.getByText('Open').classList.contains('xh-popover__target--active');
        expect(isActive()).toBe(false);
        fireEvent.click(screen.getByText('Open'));
        await screen.findByText('Body');
        expect(isActive()).toBe(true);
        unmount();

        render(withPopover({isOpen: true}));
        await screen.findByText('Body');
        expect(isActive()).toBe(false);
    });

    it.each<[PopoverProps['matchTargetWidth'], 'width' | 'minWidth']>([
        [true, 'width'],
        ['min', 'minWidth']
    ])('sizes to its target with matchTargetWidth %s', async (matchTargetWidth, prop) => {
        render(withPopover({isOpen: true, matchTargetWidth}));
        const floating = (await screen.findByText('Body')).closest<HTMLElement>(
            '.xh-popover__floating'
        );
        const other = prop === 'width' ? 'minWidth' : 'width';
        await waitFor(() => expect(floating.style[prop]).toMatch(/px$/));
        expect(floating.style[other]).toBe('');
    });

    it('publishes the height available to its content, for a long menu to scroll within', async () => {
        render(withPopover({isOpen: true}));
        const floating = (await screen.findByText('Body')).closest<HTMLElement>(
            '.xh-popover__floating'
        );
        await waitFor(() =>
            expect(floating.style.getPropertyValue('--xh-popover-available-height')).toMatch(
                /^\d+px$/
            )
        );
    });

    it('targets the child of a fragment given as its target', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        render(withPopover({children: createElement(Fragment, null, target())}));

        const button = screen.getByText('Open');
        expect(button.getAttribute('aria-haspopup')).toBe('menu');
        expect(error).not.toHaveBeenCalled();
        error.mockRestore();

        fireEvent.click(button);
        await screen.findByText('Body');
    });

    it('closes when the route changes', async () => {
        render(withPopover());
        fireEvent.click(screen.getByText('Open'));
        await screen.findByText('Body');

        // The router does not run in tests - set its state as a navigation would.
        act(() => XH.routerModel['setCurrentState']({name: 'other', params: {}}));
        await waitFor(() => expect(screen.queryByText('Body')).toBeNull());
    });

    it('renders a component given as content', async () => {
        const content = () => createElement('div', null, 'From function');
        render(withPopover({content, isOpen: true}));
        expect(await screen.findByText('From function')).toBeTruthy();
    });

    it('dims the page behind it with backdrop', async () => {
        render(withPopover({isOpen: true, backdrop: true}));
        await screen.findByText('Body');
        expect(document.querySelector('.xh-popover__content-overlay--backdrop')).not.toBeNull();
    });

    it('reports interaction without changing state when controlled', async () => {
        const onInteraction = vi.fn();
        render(withPopover({isOpen: true, onInteraction}));
        await screen.findByText('Body');

        fireEvent.keyDown(screen.getByText('Body'), {key: 'Escape'});
        expect(onInteraction).toHaveBeenCalledWith(false, expect.anything());
        expect(screen.getByText('Body')).toBeTruthy();
    });

    it('closes on Escape and returns focus to its target', async () => {
        render(withPopover());
        fireEvent.click(screen.getByText('Open'));
        const body = await screen.findByText('Body');

        fireEvent.keyDown(body, {key: 'Escape'});
        await waitFor(() => expect(screen.queryByText('Body')).toBeNull());
        await waitFor(() => expect(document.activeElement).toBe(screen.getByText('Open')));
    });

    it('returns focus to its target when closed by its owner while focus is inside', async () => {
        const field = createElement('input', {'aria-label': 'Name'}),
            {rerender} = render(withPopover({isOpen: true, content: field}));
        const input = await screen.findByLabelText('Name');
        act(() => input.focus());

        rerender(withPopover({isOpen: false, content: field}));
        await waitFor(() => expect(screen.queryByLabelText('Name')).toBeNull());
        await waitFor(() => expect(document.activeElement).toBe(screen.getByText('Open')));
    });

    it('leaves focus where it went after closing, such as in a dialog its action opened', async () => {
        const field = createElement('input', {'aria-label': 'Name'}),
            other = createElement('button', {type: 'button'}, 'Dialog'),
            page = (isOpen: boolean) =>
                createElement(Fragment, null, withPopover({isOpen, content: field}), other),
            {rerender} = render(page(true));
        act(() => screen.getByLabelText('Name').focus());

        rerender(page(false));
        act(() => screen.getByText('Dialog').focus());
        await act(() => new Promise(resolve => setTimeout(resolve, 10)));
        expect(document.activeElement).toBe(screen.getByText('Dialog'));
    });

    it('closes on a click outside it', async () => {
        render(
            createElement(
                'div',
                null,
                withPopover(),
                createElement('button', {type: 'button'}, 'Elsewhere')
            )
        );
        fireEvent.click(screen.getByText('Open'));
        await screen.findByText('Body');

        fireEvent.pointerDown(screen.getByText('Elsewhere'));
        fireEvent.mouseDown(screen.getByText('Elsewhere'));
        await waitFor(() => expect(screen.queryByText('Body')).toBeNull());
    });

    it('closes when an element with the dismiss class is clicked, unless it is disabled', async () => {
        render(
            withPopover({
                content: createElement(
                    'div',
                    null,
                    createElement(
                        'button',
                        {className: 'xh-popover-dismiss', disabled: true},
                        'Off'
                    ),
                    createElement('button', {className: 'xh-popover-dismiss'}, 'Done')
                )
            })
        );
        fireEvent.click(screen.getByText('Open'));

        fireEvent.click(await screen.findByText('Off'));
        expect(screen.getByText('Done')).toBeTruthy();

        fireEvent.click(screen.getByText('Done'));
        await waitFor(() => expect(screen.queryByText('Done')).toBeNull());
    });

    it('moves focus to its target as a dismiss click closes it, for a dialog it opens to return to', async () => {
        render(
            withPopover({
                content: createElement('button', {className: 'xh-popover-dismiss'}, 'Done')
            })
        );
        fireEvent.click(screen.getByText('Open'));
        const done = await screen.findByText('Done');
        act(() => done.focus());

        fireEvent.click(done);
        expect(document.activeElement).toBe(screen.getByText('Open'));
    });

    it('stays open while a popover opened from within it is used', async () => {
        render(
            withPopover({
                content: popover({
                    content: createElement('button', {type: 'button'}, 'Inner item'),
                    children: target('Open inner')
                })
            })
        );
        fireEvent.click(screen.getByText('Open'));
        fireEvent.click(await screen.findByText('Open inner'));
        const inner = await screen.findByText('Inner item');

        fireEvent.pointerDown(inner);
        fireEvent.mouseDown(inner);
        fireEvent.click(inner);
        expect(screen.getByText('Open inner')).toBeTruthy();
    });

    it('stays open while an overlay from another library, opened after it, is used', async () => {
        // Floating UI ignores such presses itself only while it manages focus, so test without.
        render(withPopover({autoFocus: false}));
        fireEvent.click(screen.getByText('Open'));
        await screen.findByText('Body');

        // As a react-select menu or AG Grid popup does, mount a layer on the body after the popover.
        const layer = document.createElement('div');
        layer.textContent = 'Foreign layer';
        document.body.appendChild(layer);

        fireEvent.pointerDown(layer);
        fireEvent.mouseDown(layer);
        expect(screen.getByText('Body')).toBeTruthy();
        layer.remove();
    });

    it('opens while hovered, after its delay, when interactionKind is hover', async () => {
        render(withPopover({interactionKind: 'hover', hoverOpenDelay: 10, hoverCloseDelay: 10}));
        const wrapper = screen.getByText('Open').closest('.xh-popover__target-wrapper');

        fireEvent.mouseEnter(wrapper);
        await screen.findByText('Body');

        fireEvent.mouseLeave(wrapper);
        fireEvent.mouseMove(document.body);
        await waitFor(() => expect(screen.queryByText('Body')).toBeNull());
    });

    it('stays closed when it returns focus to its target, when interactionKind is hover', async () => {
        render(
            withPopover({
                interactionKind: 'hover',
                hoverOpenDelay: 0,
                hoverCloseDelay: 0,
                content: createElement('button', {type: 'button'}, 'Inside')
            })
        );
        fireEvent.mouseEnter(screen.getByText('Open').closest('.xh-popover__target-wrapper'));
        const inside = await screen.findByText('Inside'),
            floating = inside.closest<HTMLElement>('.xh-popover__floating');
        fireEvent.mouseEnter(floating);
        act(() => inside.focus());

        fireEvent.mouseLeave(floating);
        await waitFor(() => expect(document.activeElement.textContent).toBe('Open'));
        await new Promise(r => setTimeout(r, 20));
        expect(screen.queryByText('Inside')).toBeNull();
    });

    it.each<[PopoverProps['interactionKind'], boolean]>([
        ['hover-target', true],
        ['hover', false]
    ])('lets the pointer through a %s popover: %s', async (interactionKind, expected) => {
        render(withPopover({interactionKind, defaultIsOpen: true}));

        const floating = (await screen.findByText('Body')).closest('.xh-popover__floating');
        expect(floating.classList.contains('xh-popover__floating--hover-target')).toBe(expected);
    });

    it('does not open while disabled', () => {
        render(withPopover({disabled: true}));
        fireEvent.click(screen.getByText('Open'));
        expect(screen.queryByText('Body')).toBeNull();
    });

    it('portals into the container set by portalContainerProvider', async () => {
        const container = document.createElement('div');
        document.body.appendChild(container);
        render(portalContainerProvider({container, children: withPopover({defaultIsOpen: true})}));

        const body = await screen.findByText('Body');
        expect(container.contains(body)).toBe(true);
        container.remove();
    });

    it('puts its testId on the target wrapper', () => {
        render(withPopover({testId: 'my-popover'}));
        expect(screen.getByTestId('my-popover').contains(screen.getByText('Open'))).toBe(true);
    });

    it('passes its mounted element to onOpened and onClosed', async () => {
        const opened = vi.fn(),
            closed = vi.fn();
        render(withPopover({onOpened: opened, onClosed: closed}));

        fireEvent.click(screen.getByText('Open'));
        const body = await screen.findByText('Body');
        await waitFor(() => expect(opened).toHaveBeenCalledOnce());
        expect(opened.mock.calls[0][0]?.contains(body)).toBe(true);

        fireEvent.click(screen.getByText('Open'));
        await waitFor(() => expect(closed).toHaveBeenCalledOnce());
        expect(closed.mock.calls[0][0]).toBe(opened.mock.calls[0][0]);
    });

    describe('with anchor', () => {
        // jsdom has no layout, so give the viewport a size for the popover to fit in.
        beforeEach(() => {
            const root = document.documentElement;
            vi.spyOn(root, 'clientWidth', 'get').mockReturnValue(1000);
            vi.spyOn(root, 'clientHeight', 'get').mockReturnValue(800);
        });
        afterEach(() => vi.restoreAllMocks());

        const anchored = (anchor: PopoverProps['anchor']) =>
            popover({
                anchor,
                isOpen: true,
                minimal: true,
                position: 'bottom-left',
                content: createElement('div', null, 'Body')
            });

        // The popover is 0 x 0 in jsdom, so its corner is where it opens.
        const corner = async () => {
            const floating = (await screen.findByText('Body')).closest<HTMLElement>(
                '.xh-popover__floating'
            );
            return waitFor(() => {
                expect(floating.style.transform).not.toBe('');
                return floating.style.transform;
            });
        };

        it('opens at a point, with no target', async () => {
            render(anchored({left: 100, top: 50}));

            expect(await corner()).toBe('translate(100px, 50px)');
            expect(document.querySelector('.xh-popover__target')).toBeNull();
        });

        it('opens beside a rect, and follows it as it changes', async () => {
            const {rerender} = render(anchored({left: 100, top: 50, width: 20, height: 10}));
            expect(await corner()).toBe('translate(100px, 60px)');

            rerender(anchored({left: 100, top: 50, width: 20, height: 30}));
            await waitFor(async () => expect(await corner()).toBe('translate(100px, 80px)'));
        });

        it('opens beside its target once its anchor is dropped for one', async () => {
            const getRect = Element.prototype.getBoundingClientRect;
            vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
                this: Element
            ) {
                const isTarget =
                    this.id === 'target' || this.classList.contains('xh-popover__target-wrapper');
                return isTarget
                    ? DOMRect.fromRect({x: 300, y: 200, width: 40, height: 20})
                    : getRect.call(this);
            });
            const {rerender} = render(anchored({left: 100, top: 50}));
            expect(await corner()).toBe('translate(100px, 50px)');

            rerender(
                popover({
                    isOpen: true,
                    minimal: true,
                    position: 'bottom-left',
                    content: createElement('div', null, 'Body'),
                    children: createElement('button', {id: 'target', type: 'button'}, 'Open')
                })
            );
            await waitFor(async () => expect(await corner()).toBe('translate(300px, 220px)'));
        });
    });
});
