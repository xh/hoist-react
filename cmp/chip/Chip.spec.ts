/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {chip} from '@xh/hoist/cmp/chip';
import type {ChipProps} from '@xh/hoist/cmp/chip';
import {div} from '@xh/hoist/cmp/layout';
import {layoutProvider} from '@xh/hoist/core/impl/LayoutContext';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {act, fireEvent, render, screen} from '@testing-library/react';
import type {Mock} from 'vitest';
import {afterEach, beforeAll, describe, expect, it, vi} from 'vitest';

/**
 * Chips sit inside other interactive surfaces - inspectors, toolbars, canvas widget headers - so
 * the keys a chip handles must not also reach an ancestor's shortcuts, and its remove button must
 * never fire the chip's own click. A chip with no handlers must stay out of the tab order.
 */
describe('Chip', () => {
    beforeAll(() => initTestAppAsync());

    let docKeyDown: Mock<(e: Event) => void>;
    afterEach(() => docKeyDown && document.removeEventListener('keydown', docKeyDown));

    it('renders a plain, unfocusable label when given no handlers', () => {
        const el = renderChip({children: 'Draft'});

        expect(el.textContent).toBe('Draft');
        expect(el.hasAttribute('role')).toBe(false);
        expect(el.hasAttribute('tabindex')).toBe(false);
        expect(part(el, 'remove')).toBeNull();
    });

    describe('tooltip', () => {
        afterEach(() => vi.useRealTimers());

        it('shows on hover without wrapping the chip', async () => {
            const {container} = render(
                chip({tooltip: {content: 'Not yet sent', hoverOpenDelay: 0}, children: 'Draft'})
            );
            const el = container.firstElementChild;
            expect(el.classList).toContain('xh-chip');

            fireEvent.mouseEnter(el);
            await screen.findByText('Not yet sent');
        });

        it('waits longer to open on a clickable chip than on a plain one', () => {
            vi.useFakeTimers();
            const isOpenAfter = (ms: number, props: ChipProps) => {
                const {container, unmount} = render(chip({tooltip: 'Hint', ...props}));
                fireEvent.mouseEnter(container.firstElementChild);
                act(() => vi.advanceTimersByTime(ms));
                const ret = !!screen.queryByText('Hint');
                unmount();
                return ret;
            };

            expect(isOpenAfter(190, {})).toBe(false);
            expect(isOpenAfter(210, {})).toBe(true);
            expect(isOpenAfter(490, {onClick: vi.fn()})).toBe(false);
            expect(isOpenAfter(510, {onClick: vi.fn()})).toBe(true);
        });

        it("leaves the chip's own handlers in place", async () => {
            const onClick = vi.fn(),
                el = renderChip({tooltip: 'Show rates', onClick, children: 'Rates'});

            fireEvent.click(el);
            fireEvent.keyDown(el, {key: 'Enter'});
            expect(onClick).toHaveBeenCalledTimes(2);
        });
    });

    describe('onClick', () => {
        it('makes the chip a focusable button, called by click, Enter and Space', () => {
            const onClick = vi.fn(),
                el = renderChip({onClick, children: 'Rates'});

            expect(el.getAttribute('role')).toBe('button');
            expect(el.getAttribute('tabindex')).toBe('0');

            fireEvent.click(el);
            fireEvent.keyDown(el, {key: 'Enter'});
            fireEvent.keyDown(el, {key: ' '});
            expect(onClick).toHaveBeenCalledTimes(3);
        });

        it('stops Enter and Space from reaching ancestor key handlers', () => {
            const {el, ancestorKeyDown} = renderInAncestor({onClick: vi.fn(), children: 'Rates'});

            fireEvent.keyDown(el, {key: 'Enter'});
            fireEvent.keyDown(el, {key: ' '});
            expect(ancestorKeyDown).not.toHaveBeenCalled();
            expect(docKeyDown).not.toHaveBeenCalled();
        });

        it('lets keys it does not handle bubble', () => {
            const {el, ancestorKeyDown} = renderInAncestor({onClick: vi.fn(), children: 'Rates'});

            fireEvent.keyDown(el, {key: 'ArrowDown'});
            expect(ancestorKeyDown).toHaveBeenCalledTimes(1);
            expect(docKeyDown).toHaveBeenCalledTimes(1);
        });

        it('sets aria-pressed only when active is defined', () => {
            expect(renderChip({onClick: vi.fn(), active: true}).getAttribute('aria-pressed')).toBe(
                'true'
            );
            expect(renderChip({onClick: vi.fn(), active: false}).getAttribute('aria-pressed')).toBe(
                'false'
            );
            expect(renderChip({onClick: vi.fn()}).hasAttribute('aria-pressed')).toBe(false);
        });
    });

    describe('onRemove', () => {
        it('shows a remove button, named for the chip, that does not fire onClick', () => {
            const onClick = vi.fn(),
                onRemove = vi.fn(),
                el = renderChip({onClick, onRemove, children: 'risk-limits.xlsx'}),
                remove = part(el, 'remove');

            expect(remove.tagName).toBe('BUTTON');
            expect(remove.getAttribute('aria-label')).toBe('Remove risk-limits.xlsx');

            fireEvent.click(remove);
            expect(onRemove).toHaveBeenCalledTimes(1);
            expect(onClick).not.toHaveBeenCalled();
        });

        it('is called by Backspace and Delete on the chip or its remove button', () => {
            const onRemove = vi.fn(),
                el = renderChip({onClick: vi.fn(), onRemove, children: 'Rates'});

            fireEvent.keyDown(el, {key: 'Backspace'});
            fireEvent.keyDown(el, {key: 'Delete'});
            fireEvent.keyDown(part(el, 'remove'), {key: 'Delete'});
            expect(onRemove).toHaveBeenCalledTimes(3);
        });

        it('stops Backspace and Delete from reaching ancestor key handlers', () => {
            const {el, ancestorKeyDown} = renderInAncestor({onRemove: vi.fn(), children: 'Rates'});

            fireEvent.keyDown(part(el, 'remove'), {key: 'Backspace'});
            fireEvent.keyDown(part(el, 'remove'), {key: 'Delete'});
            expect(ancestorKeyDown).not.toHaveBeenCalled();
            expect(docKeyDown).not.toHaveBeenCalled();
        });

        it('leaves a clickable, removable chip as one tab stop, with a pointer-only button', () => {
            const el = renderChip({onClick: vi.fn(), onRemove: vi.fn(), children: 'Rates'}),
                remove = part(el, 'remove');

            expect(el.tabIndex).toBe(0);
            expect(remove.tabIndex).toBe(-1);
            expect(remove.getAttribute('aria-hidden')).toBe('true');
        });

        it('keeps a removable chip with no onClick out of the tab order - its button is the stop', () => {
            const el = renderChip({onRemove: vi.fn(), children: 'Rates'});

            expect(el.hasAttribute('tabindex')).toBe(false);
            expect(part(el, 'remove').tabIndex).toBe(0);
        });
    });

    it('calls no handler and leaves the tab order when disabled', () => {
        const onClick = vi.fn(),
            onRemove = vi.fn(),
            el = renderChip({onClick, onRemove, disabled: true, children: 'Rates'});

        fireEvent.click(el);
        fireEvent.keyDown(el, {key: 'Enter'});
        fireEvent.keyDown(el, {key: 'Delete'});
        fireEvent.click(part(el, 'remove'));

        expect(onClick).not.toHaveBeenCalled();
        expect(onRemove).not.toHaveBeenCalled();
        expect(el.getAttribute('aria-disabled')).toBe('true');
        expect(el.hasAttribute('tabindex')).toBe(false);
        expect(part(el, 'remove').hasAttribute('disabled')).toBe(true);
    });

    it('lets a color take precedence over an intent', () => {
        const el = renderChip({intent: 'primary', color: 'purple', children: 'Preset'});

        expect(el.style.getPropertyValue('--_color')).toBe('var(--xh-purple)');
        expect(el.style.getPropertyValue('--_color-text-color')).toBe(
            'var(--xh-purple-text-color)'
        );
        expect(el.classList).toContain('xh-chip--colored');
        expect(el.className).not.toMatch(/--intent-/);
    });

    it('takes its intent family as its color', () => {
        const el = renderChip({intent: 'warning', children: 'Stale'});

        expect(el.style.getPropertyValue('--_color-label-color')).toBe(
            'var(--xh-intent-warning-label-color)'
        );
        expect(el.classList).toContain('xh-chip--colored');
    });

    it('derives a family from a CSS color', () => {
        const el = renderChip({color: 'var(--app-brand)', children: 'Acme'});

        expect(el.style.getPropertyValue('--_color')).toBe('var(--app-brand)');
        expect(el.style.getPropertyValue('--_color-text-color')).toBe(
            'oklch(from var(--app-brand) var(--xh-text-lightness) c h)'
        );
    });

    it('takes a size class for each size set, and none when size is unset', () => {
        const sizeClasses = (props: ChipProps) =>
            [...renderChip({children: 'Draft', ...props}).classList].filter(it =>
                /--(compact|standard|large)$/.test(it)
            );

        expect(sizeClasses({})).toEqual([]);
        expect(sizeClasses({size: 'standard'})).toEqual(['xh-chip--standard']);
        expect(sizeClasses({size: 'compact'})).toEqual(['xh-chip--compact']);
    });

    it('takes the size of a compact row, unless it has a size of its own', () => {
        const inCompactRow = (props: ChipProps) =>
            render(
                layoutProvider({kind: 'row', size: 'compact', children: chip(props)})
            ).container.querySelector('.xh-chip').classList;

        expect(inCompactRow({children: 'Draft'})).toContain('xh-chip--compact');
        expect(inCompactRow({size: 'large', children: 'Draft'})).toContain('xh-chip--large');
    });

    it('keeps a role and tab index set by the app when it is not clickable', () => {
        const el = renderChip({role: 'listitem', tabIndex: -1, children: 'Rates'});

        expect(el.getAttribute('role')).toBe('listitem');
        expect(el.tabIndex).toBe(-1);
    });

    it('applies layout props, a class name and a test ID to its root', () => {
        const el = renderChip({
            className: 'my-chip',
            maxWidth: 140,
            testId: 'fund-chip',
            children: 'Rates'
        });

        expect(el.classList).toContain('my-chip');
        expect(el.style.maxWidth).toBe('140px');
        expect(el.getAttribute('data-testid')).toBe('fund-chip');
    });

    //------------------
    // Helpers
    //------------------
    function renderInAncestor(props: ChipProps) {
        const ancestorKeyDown = vi.fn();
        docKeyDown = vi.fn<(e: Event) => void>();
        document.addEventListener('keydown', docKeyDown);
        const el = render(
            div({onKeyDown: ancestorKeyDown, children: chip(props)})
        ).container.querySelector<HTMLElement>('.xh-chip');
        return {el, ancestorKeyDown};
    }
});

function renderChip(props: ChipProps): HTMLElement {
    return render(chip(props)).container.querySelector('.xh-chip');
}

function part(el: HTMLElement, name: string): HTMLElement {
    return el.querySelector(`.xh-chip__${name}`);
}
