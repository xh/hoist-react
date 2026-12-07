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

    it('opens while the pointer rests on its target, and closes when it leaves', async () => {
        render(withTooltip());

        fireEvent.mouseEnter(screen.getByText('Target'));
        await screen.findByText('Hint');

        fireEvent.mouseLeave(screen.getByText('Target'));
        await waitFor(() => expect(screen.queryByText('Hint')).toBeNull());
    });

    it('opens when its target takes keyboard focus, and makes the target focusable', async () => {
        render(withTooltip());
        const target = screen.getByText('Target');
        expect(target.tabIndex).toBe(0);

        fireEvent.focus(target);
        await screen.findByText('Hint');
    });

    it('opens at an anchorPoint with no target, leaving focus where it is', async () => {
        const focused = createElement('button', {type: 'button'}, 'Focused');
        render(focused);
        screen.getByText('Focused').focus();

        render(tooltip({content: 'Hint', anchorPoint: {left: 100, top: 50}, isOpen: true}));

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
        const target = screen.getByText('Target');
        fireEvent.mouseEnter(target);
        await screen.findByText('Hint');

        fireEvent.pointerDown(target);
        fireEvent.focus(target);
        await new Promise(r => setTimeout(r, 20));
        expect(screen.queryByText('Hint')).toBeNull();

        fireEvent.mouseLeave(target);
        fireEvent.mouseEnter(target);
        await screen.findByText('Hint');
    });

    it('does not open while disabled', async () => {
        render(withTooltip({disabled: true}));
        fireEvent.mouseEnter(screen.getByText('Target'));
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
        fireEvent.mouseEnter(screen.getByText('Drawn'));
        await screen.findByText('Hint');
        expect(screen.getByText('Drawn').getAttribute('data-open')).toBe('true');
    });
});
