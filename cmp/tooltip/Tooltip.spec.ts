/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {tooltip, type TooltipProps} from '@xh/hoist/cmp/tooltip';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {createElement} from 'react';
import {beforeAll, describe, expect, it} from 'vitest';

/**
 * How Hoist's Tooltip opens and how assistive tech sees it. Form validation messages, tab and card
 * hints, and sparkline values show in it.
 */
describe('Tooltip', () => {
    beforeAll(() => initTestAppAsync());

    const withTooltip = (props: TooltipProps = {}) =>
        tooltip({
            content: 'Hint',
            hoverOpenDelay: 0,
            children: createElement('span', null, 'Target'),
            ...props
        });

    // The pointer enters and leaves the target's wrapper, as a browser fires those events on each
    // element it crosses.
    const wrapperOf = (text: string) =>
        screen.getByText(text).closest('.xh-popover__target-wrapper');

    it('opens while the pointer rests on its target, and closes when it moves elsewhere', async () => {
        render(withTooltip());
        const wrapper = wrapperOf('Target');
        fireEvent.mouseEnter(wrapper);
        await screen.findByText('Hint');

        fireEvent.mouseLeave(wrapper);
        fireEvent.mouseMove(document.body);
        await waitFor(() => expect(screen.queryByText('Hint')).toBeNull());
    });

    it('closes as the pointer leaves its target, when interactionKind is hover-target', async () => {
        render(withTooltip({interactionKind: 'hover-target'}));
        const wrapper = wrapperOf('Target');
        fireEvent.mouseEnter(wrapper);
        await screen.findByText('Hint');

        fireEvent.mouseLeave(wrapper);
        await waitFor(() => expect(screen.queryByText('Hint')).toBeNull());
    });

    it('opens when its target takes keyboard focus, and makes the target focusable', async () => {
        render(withTooltip());
        const target = screen.getByText('Target');
        expect(target.tabIndex).toBe(0);

        fireEvent.focus(target);
        await screen.findByText('Hint');
    });

    it('opens at an anchor with no target, leaving focus where it is', async () => {
        const focused = createElement('button', {type: 'button'}, 'Focused');
        render(focused);
        screen.getByText('Focused').focus();

        render(tooltip({content: 'Hint', anchor: {left: 100, top: 50}, isOpen: true}));

        expect((await screen.findByRole('tooltip')).textContent).toBe('Hint');
        expect(document.querySelector('.xh-popover__target')).toBeNull();
        expect(document.activeElement.textContent).toBe('Focused');
    });

    it('presents itself as a tooltip, not a popup menu', async () => {
        render(withTooltip({defaultIsOpen: true}));
        await screen.findByText('Hint');

        expect(screen.getByRole('tooltip').textContent).toBe('Hint');
        expect(screen.getByText('Target').hasAttribute('aria-haspopup')).toBe(false);
    });

    it('closes when its target is pressed, and stays closed until the pointer leaves', async () => {
        render(withTooltip());
        const target = screen.getByText('Target'),
            wrapper = wrapperOf('Target');
        fireEvent.mouseEnter(wrapper);
        await screen.findByText('Hint');

        fireEvent.pointerDown(target);
        fireEvent.focus(target);
        fireEvent.mouseMove(wrapper);
        await new Promise(r => setTimeout(r, 20));
        expect(screen.queryByText('Hint')).toBeNull();

        fireEvent.mouseLeave(wrapper);
        fireEvent.mouseEnter(wrapper);
        await screen.findByText('Hint');
    });

    it.each<[string, TooltipProps, boolean]>([
        ['by default', {}, false],
        ['with interactionKind hover-target', {interactionKind: 'hover-target'}, true],
        ['with an anchor', {anchor: {left: 100, top: 50}, isOpen: true}, true]
    ])('lets the pointer pass through it %s: %s', async (_, props, expected) => {
        render(withTooltip({defaultIsOpen: true, ...props}));
        const floating = (await screen.findByText('Hint')).closest('.xh-popover__floating');
        expect(floating.classList.contains('xh-popover__floating--hover-target')).toBe(expected);
    });

    it('stays open while the pointer moves onto it, until it leaves', async () => {
        render(withTooltip());
        const wrapper = wrapperOf('Target');
        fireEvent.mouseEnter(wrapper);
        const hint = await screen.findByText('Hint'),
            floating = hint.closest('.xh-popover__floating');

        fireEvent.mouseLeave(wrapper, {relatedTarget: floating});
        fireEvent.mouseEnter(floating);
        fireEvent.mouseMove(hint);
        await new Promise(r => setTimeout(r, 20));
        expect(screen.getByText('Hint')).toBeTruthy();

        // No move follows, as when the pointer leaves the window.
        fireEvent.mouseLeave(floating);
        await waitFor(() => expect(screen.queryByText('Hint')).toBeNull());
    });

    it('stays open as its focused target blurs from a press on it', async () => {
        render(withTooltip());
        const target = screen.getByText('Target');
        fireEvent.focus(target);
        const floating = (await screen.findByText('Hint')).closest('.xh-popover__floating');

        fireEvent.mouseEnter(floating);
        fireEvent.blur(target);
        await new Promise(r => setTimeout(r, 20));
        expect(screen.getByText('Hint')).toBeTruthy();

        fireEvent.mouseLeave(floating);
        await waitFor(() => expect(screen.queryByText('Hint')).toBeNull());
    });

    it('keeps clicks on it from reaching the elements that hold it', async () => {
        // A tab's title holds its tooltip, and selects, removes or opens a menu for the tab.
        const calls = [];
        render(
            createElement(
                'div',
                {
                    onClick: () => calls.push('click'),
                    onAuxClick: () => calls.push('auxclick'),
                    onContextMenu: () => calls.push('contextmenu')
                },
                withTooltip({defaultIsOpen: true})
            )
        );
        const hint = await screen.findByText('Hint');

        fireEvent.click(hint);
        fireEvent(hint, new MouseEvent('auxclick', {bubbles: true, button: 1}));
        fireEvent.contextMenu(hint);
        expect(calls).toEqual([]);
    });

    it('stays open as the pointer moves from it back to its target', async () => {
        render(withTooltip({hoverOpenDelay: 50}));
        const wrapper = wrapperOf('Target');
        fireEvent.mouseEnter(wrapper);
        const floating = (await screen.findByText('Hint')).closest('.xh-popover__floating');
        fireEvent.mouseEnter(floating);

        fireEvent.mouseLeave(floating, {relatedTarget: screen.getByText('Target')});
        await new Promise(r => setTimeout(r, 20));
        expect(screen.getByText('Hint')).toBeTruthy();
    });

    it('presents itself as a tooltip when interactionKind is hover-target', async () => {
        render(withTooltip({interactionKind: 'hover-target', defaultIsOpen: true}));
        await screen.findByRole('tooltip');
        expect(screen.getByText('Target').hasAttribute('aria-haspopup')).toBe(false);
    });

    it('does not open while disabled', async () => {
        render(withTooltip({disabled: true}));
        fireEvent.mouseEnter(wrapperOf('Target'));
        await new Promise(r => setTimeout(r, 20));
        expect(screen.queryByText('Hint')).toBeNull();
    });

    it('leaves its target enabled while disabled', () => {
        // A form field disables its validation tooltip while the field is valid.
        render(
            withTooltip({disabled: true, children: createElement('input', {'aria-label': 'Name'})})
        );
        expect(screen.getByLabelText<HTMLInputElement>('Name').disabled).toBe(false);
    });

    it('opens from a target drawn by renderTarget', async () => {
        render(
            tooltip({
                content: 'Hint',
                hoverOpenDelay: 0,
                renderTarget: ({isOpen, ...props}) =>
                    createElement('span', {...props, 'data-open': String(isOpen)}, 'Drawn')
            })
        );
        fireEvent.mouseEnter(wrapperOf('Drawn'));
        await screen.findByText('Hint');
        expect(screen.getByText('Drawn').getAttribute('data-open')).toBe('true');
    });
});
