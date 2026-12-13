/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {span} from '@xh/hoist/cmp/layout';
import {statCard, statCardStrip} from '@xh/hoist/cmp/statcard';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import {toolbar} from '@xh/hoist/desktop/cmp/toolbar';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen} from '@testing-library/react';
import {beforeAll, describe, expect, it, vi} from 'vitest';

/**
 * StatCard truncates its secondary lines, so a tooltip on a truncated line is how users read its
 * full text. A clickable card must work from the keyboard as well as the mouse. In a toolbar or
 * panel header, a card fits the bar unless the app sizes it. StatCardStrip takes cards that apps
 * leave out with `omit`.
 */
describe('StatCard', () => {
    beforeAll(() => initTestAppAsync());

    it('gives a truncated line a tooltip with its full text, including element content', () => {
        const {container} = render(
            statCard({title: 'Capacity', value: 1, detail: span('Across ', span('42 sites'))})
        );
        const detail = line(container, 'detail');

        setOverflow(detail, true);
        fireEvent.mouseEnter(detail);
        expect(detail.getAttribute('title')).toBe('Across 42 sites');

        setOverflow(detail, false);
        fireEvent.mouseEnter(detail);
        expect(detail.hasAttribute('title')).toBe(false);
    });

    it('omits the sub-value, info icon and detail unless given', () => {
        const {container} = render(statCard({title: 'Orders', value: 18375}));

        expect(line(container, 'sub-value')).toBeNull();
        expect(line(container, 'info')).toBeNull();
        expect(line(container, 'detail')).toBeNull();
    });

    it('shows element content in the info tooltip on desktop, on a custom icon', async () => {
        const {container} = render(
            statCard({
                title: 'Orders',
                value: 1,
                infoTooltip: span({className: 'custom-tip', children: 'Shipped orders only'}),
                infoIcon: span({className: 'custom-icon'})
            })
        );
        const info = line(container, 'info');
        expect(info.querySelector('.custom-icon')).not.toBeNull();

        fireEvent.mouseEnter(info);
        expect((await screen.findByText('Shipped orders only')).className).toBe('custom-tip');
    });

    it('applies intent and accent to the card, alongside layout props', () => {
        const {container} = render(
            statCard({title: 'Europe', value: 1, intent: 'danger', accent: 'red', width: 200})
        );
        const card = container.querySelector<HTMLElement>('.xh-stat-card');

        expect(card.classList).toContain('xh-stat-card--intent-danger');
        expect(card.classList).toContain('xh-stat-card--accented');
        expect(card.style.getPropertyValue('--xh-stat-card-accent-color')).toBe('var(--xh-red)');
        expect(card.style.width).toBe('200px');
    });

    it('takes any CSS color as an accent', () => {
        const {container} = render(statCard({title: 'Europe', value: 1, accent: '#0a8f8a'}));
        const card = container.querySelector<HTMLElement>('.xh-stat-card');

        expect(card.style.getPropertyValue('--xh-stat-card-accent-color')).toBe('#0a8f8a');
    });

    it('marks a large or compact card with a modifier class, and a standard one with none', () => {
        const {container} = render(
            statCardStrip(
                statCard({title: 'Large', value: 1, size: 'large'}),
                statCard({title: 'Compact', value: 2, size: 'compact'}),
                statCard({title: 'Standard', value: 3, size: 'standard'})
            )
        );
        const [large, compact, standard] = cards(container);

        expect(large.classList).toContain('xh-stat-card--large');
        expect(compact.classList).toContain('xh-stat-card--compact');
        expect(standard.className).not.toMatch(/--large|--compact|--standard|--in-row/);
    });

    it('defaults to compact with its title on top in a standard toolbar or panel header', () => {
        const {container} = render(
            panel({
                headerItems: [statCard({title: 'Header', value: 1})],
                tbar: toolbar(statCard({title: 'Toolbar', value: 2}))
            })
        );

        expect(cards(container)).toHaveLength(2);
        for (const card of cards(container)) {
            expect(card.classList).toContain('xh-stat-card--in-row');
            expect(card.classList).toContain('xh-stat-card--compact');
            expect(card.classList).not.toContain('xh-stat-card--title-left');
        }
    });

    it('puts its title on the left in a compact toolbar or panel header', () => {
        const {container} = render(
            panel({
                compactHeader: true,
                headerItems: [statCard({title: 'Header', value: 1})],
                tbar: toolbar({compact: true, children: statCard({title: 'Toolbar', value: 2})})
            })
        );

        expect(cards(container)).toHaveLength(2);
        for (const card of cards(container)) {
            expect(card.classList).toContain('xh-stat-card--compact');
            expect(card.classList).toContain('xh-stat-card--title-left');
        }
    });

    it('puts the info icon after the title, or after the value when the title is on the left', () => {
        const {container} = render(
            statCardStrip(
                statCard({title: 'Top', value: 1, infoTooltip: 'Tip'}),
                statCard({title: 'Left', value: 2, infoTooltip: 'Tip', titleSide: 'left'})
            )
        );
        const [top, left] = cards(container),
            order = (card: HTMLElement) =>
                Array.from(card.children).map(it => it.className.match(/xh-stat-card__\w+/)?.[0]);

        expect(top.querySelector('.xh-stat-card__header .xh-stat-card__info')).not.toBeNull();
        expect(order(left)).toEqual([
            'xh-stat-card__header',
            'xh-stat-card__value',
            'xh-stat-card__info'
        ]);
    });

    it('takes its own size and title side over the defaults of a toolbar', () => {
        const {container} = render(
            toolbar({
                compact: true,
                children: statCard({title: 'Orders', value: 1, size: 'standard', titleSide: 'top'})
            })
        );
        const [card] = cards(container);

        expect(card.className).not.toMatch(/--compact|--title-left/);
        expect(card.classList).toContain('xh-stat-card--in-row');
    });

    it('drops intent and accent in a toolbar, where the card has no border', () => {
        const {container} = render(
            toolbar(statCard({title: 'Europe', value: 1, intent: 'danger', accent: 'red'}))
        );
        const [card] = cards(container);

        expect(card.className).not.toMatch(/--intent|--accented/);
        expect(card.style.getPropertyValue('--xh-stat-card-accent-color')).toBe('');
    });

    it('is a group labelled by its title when not clickable', () => {
        const {container} = render(statCard({title: 'Orders', value: 1}));
        const card = container.querySelector('.xh-stat-card');

        expect(card.getAttribute('role')).toBe('group');
        expect(card.getAttribute('aria-labelledby')).toBe(line(container, 'title').id);
    });

    it('calls onClick on a click, Enter or Space, as a focusable button', () => {
        const onClick = vi.fn(),
            {container} = render(statCard({title: 'Orders', value: 1, onClick}));
        const card = container.querySelector('.xh-stat-card');

        expect(card.getAttribute('role')).toBe('button');
        expect(card.getAttribute('tabindex')).toBe('0');

        fireEvent.click(card);
        fireEvent.keyDown(card, {key: 'Enter'});
        fireEvent.keyDown(card, {key: ' '});
        fireEvent.keyDown(card, {key: 'a'});
        expect(onClick).toHaveBeenCalledTimes(3);
    });
});

describe('StatCardStrip', () => {
    beforeAll(() => initTestAppAsync());

    it('renders each card not omitted', () => {
        const {container} = render(
            statCardStrip(
                statCard({title: 'A', value: 1}),
                statCard({title: 'B', value: 2, omit: true}),
                statCard({title: 'C', value: 3})
            )
        );

        expect(container.querySelectorAll('.xh-stat-card')).toHaveLength(2);
    });

    it('renders nothing when given no cards, or only omitted ones', () => {
        expect(render(statCardStrip()).container.innerHTML).toBe('');
        expect(
            render(statCardStrip(statCard({title: 'A', value: 1, omit: true}))).container.innerHTML
        ).toBe('');
    });

    it("lets a card's flex override its equal share", () => {
        const {container} = render(statCardStrip(statCard({title: 'A', value: 1, flex: 2})));

        expect(container.querySelector<HTMLElement>('.xh-stat-card').style.flex).toMatch(/^2/);
    });
});

function line(container: HTMLElement, name: string): HTMLElement {
    return container.querySelector(`.xh-stat-card__${name}`);
}

/** jsdom has no layout, so stand in for a line whose text does or does not overflow. */
function setOverflow(el: HTMLElement, overflows: boolean) {
    Object.defineProperty(el, 'clientWidth', {configurable: true, value: 100});
    Object.defineProperty(el, 'scrollWidth', {configurable: true, value: overflows ? 150 : 100});
}

function cards(container: HTMLElement): HTMLElement[] {
    return Array.from(container.querySelectorAll<HTMLElement>('.xh-stat-card'));
}
