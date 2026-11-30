/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {span} from '@xh/hoist/cmp/layout';
import {Icon} from '@xh/hoist/icon';
import {button, menuButton, splitButton} from '@xh/hoist/cmp/button';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {beforeAll, describe, expect, it, vi} from 'vitest';

/**
 * The mobile Button renders a div with the button role. These guard the contract apps rely on -
 * clicks, disabling, and the style classes that app SCSS targets.
 */
describe('Button (mobile)', () => {
    beforeAll(() => initTestAppAsync({isMobileApp: true}));

    it('renders a native button with its text and icon', () => {
        render(button({text: 'Save', icon: Icon.save(), testId: 'save'}));
        const el = screen.getByTestId('save');
        expect(el.tagName).toBe('BUTTON');
        expect(el.getAttribute('type')).toBe('button');
        el.focus();
        expect(document.activeElement).toBe(el);
        expect(el.textContent).toBe('Save');
        expect(el.querySelector('svg')).not.toBeNull();
    });

    it('renders children after its text', () => {
        render(button({text: 'Group by ', children: span('Sector'), testId: 'grp'}));
        expect(screen.getByTestId('grp').textContent).toBe('Group by Sector');
    });

    it('renders children as its label when it has no text', () => {
        render(button({icon: Icon.save(), children: [span('A'), span('B')], testId: 'kids'}));
        const el = screen.getByTestId('kids');
        expect(el.textContent).toBe('AB');
        expect(el.querySelector('svg')).not.toBeNull();
    });

    it('calls onClick when clicked', () => {
        const onClick = vi.fn();
        render(button({text: 'Go', onClick, testId: 'go'}));
        fireEvent.click(screen.getByTestId('go'));
        expect(onClick).toHaveBeenCalledOnce();
    });

    it('does not call onClick when disabled', () => {
        const onClick = vi.fn();
        render(button({text: 'Go', onClick, disabled: true, testId: 'go'}));
        const el = screen.getByTestId('go') as HTMLButtonElement;
        expect(el.disabled).toBe(true);
        fireEvent.click(el);
        expect(onClick).not.toHaveBeenCalled();
    });

    it('keeps a role and aria-disabled set by the app', () => {
        render(button({text: 'Tab', role: 'tab', 'aria-disabled': true, testId: 't'} as any));
        const el = screen.getByTestId('t');
        expect(el.getAttribute('role')).toBe('tab');
        expect(el.getAttribute('aria-disabled')).toBe('true');
    });

    it.each([
        [{}, ['xh-button--standard', 'xh-button--intent-none', 'xh-button--enabled']],
        [{minimal: true, intent: 'primary'}, ['xh-button--minimal', 'xh-button--intent-primary']],
        [{outlined: true, intent: 'danger'}, ['xh-button--outlined', 'xh-button--intent-danger']],
        [{disabled: true, active: true}, ['xh-button--disabled', 'xh-button--active']]
    ] as const)('applies the style classes for %j', (props, classes) => {
        render(button({text: 'x', testId: 'x', ...props}));
        const el = screen.getByTestId('x');
        expect(el.classList.contains('xh-button')).toBe(true);
        classes.forEach(cls => expect(el.classList.contains(cls)).toBe(true));
    });

    it('renders a SplitButton as two native buttons, the second opening a menu', async () => {
        const onClick = vi.fn();
        render(
            splitButton({
                text: 'Save',
                onClick,
                menuItems: [{text: 'Save As...', actionFn: () => {}}],
                testId: 'split'
            })
        );
        const primary = screen.getByTestId('split-button'),
            arrow = screen.getByTestId('split-menu-button');
        expect(primary.tagName).toBe('BUTTON');
        expect(arrow.tagName).toBe('BUTTON');

        fireEvent.click(primary);
        expect(onClick).toHaveBeenCalledOnce();
        fireEvent.click(arrow);
        expect(await screen.findByText('Save As...')).toBeTruthy();
    });

    it('shows no tooltip, but names an icon-only button from its tooltip text', async () => {
        render(button({icon: Icon.refresh(), tooltip: 'Refresh', testId: 'x'}));
        const el = screen.getByTestId('x');
        expect(el.getAttribute('aria-label')).toBe('Refresh');

        fireEvent.mouseEnter(el);
        fireEvent.focus(el);
        await new Promise(resolve => setTimeout(resolve, 600));
        expect(screen.queryByRole('tooltip')).toBeNull();
    });

    it('closes a MenuButton menu when an item is tapped', async () => {
        const actionFn = vi.fn();
        render(menuButton({menuItems: [{text: 'Item A', actionFn}], testId: 'mb'}));
        fireEvent.click(screen.getByTestId('mb'));
        fireEvent.click(await screen.findByText('Item A'));
        expect(actionFn).toHaveBeenCalledOnce();
        await waitFor(() => expect(screen.queryByText('Item A')).toBeNull());
    });

    it('passes layout props as inline style', () => {
        render(button({text: 'x', testId: 'x', width: 120, marginLeft: 4}));
        const {style} = screen.getByTestId('x');
        expect(style.width).toBe('120px');
        expect(style.marginLeft).toBe('4px');
    });
});
