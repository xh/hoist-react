/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {button} from '@xh/hoist/cmp/button';
import {menu} from '@xh/hoist/desktop/cmp/menu';
import {wait} from '@xh/hoist/promise';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {createElement} from 'react';
import {beforeAll, describe, expect, it, vi} from 'vitest';

/**
 * Keyboard and submenu behavior of the desktop Menu. Every desktop menu - MenuButton, the app
 * menu, context menus - renders through it, so keyboard users depend on these keys.
 */
describe('Menu', () => {
    beforeAll(() => initTestAppAsync());

    const items = () => [
        {text: 'Apple', testId: 'apple'},
        {text: 'Banana', testId: 'banana'},
        {text: 'Blueberry', testId: 'blueberry', disabled: true},
        {text: 'Cherry', testId: 'cherry'}
    ];

    const key = (k: string) => fireEvent.keyDown(document.activeElement, {key: k});

    it('moves focus between enabled items with the arrow, Home and End keys', () => {
        render(menu({menuItems: items()}));
        screen.getByTestId('apple').focus();

        key('ArrowDown');
        expect(document.activeElement).toBe(screen.getByTestId('banana'));
        key('ArrowDown'); // Skips the disabled Blueberry.
        expect(document.activeElement).toBe(screen.getByTestId('cherry'));
        key('ArrowDown'); // Wraps around.
        expect(document.activeElement).toBe(screen.getByTestId('apple'));
        key('End');
        expect(document.activeElement).toBe(screen.getByTestId('cherry'));
        key('Home');
        expect(document.activeElement).toBe(screen.getByTestId('apple'));
        key('ArrowUp');
        expect(document.activeElement).toBe(screen.getByTestId('cherry'));
    });

    it('moves focus to the next item starting with the characters typed', () => {
        render(menu({menuItems: items()}));
        screen.getByTestId('apple').focus();

        key('c');
        expect(document.activeElement).toBe(screen.getByTestId('cherry'));
        key('a'); // "ca" matches nothing, so focus stays.
        expect(document.activeElement).toBe(screen.getByTestId('cherry'));
    });

    it('cycles through the items that start with a letter typed repeatedly', () => {
        render(
            menu({
                menuItems: ['Apple', 'Banana', 'Bread', 'Cherry'].map(text => ({
                    text,
                    testId: text.toLowerCase()
                }))
            })
        );
        screen.getByTestId('apple').focus();

        key('b');
        expect(document.activeElement).toBe(screen.getByTestId('banana'));
        key('b');
        expect(document.activeElement).toBe(screen.getByTestId('bread'));
        key('b');
        expect(document.activeElement).toBe(screen.getByTestId('banana'));
    });

    it('takes a space as part of a search in progress, and as activation otherwise', async () => {
        const saveFn = vi.fn();
        render(
            menu({
                menuItems: [
                    {text: 'Save', testId: 'save', actionFn: saveFn},
                    {text: 'Save As...', testId: 'save-as'}
                ]
            })
        );
        screen.getByTestId('save').focus();

        for (const k of ['s', 'a', 'v', 'e', ' ', 'a']) key(k);
        expect(document.activeElement).toBe(screen.getByTestId('save-as'));

        // Once the search resets, Space activates the focused item.
        screen.getByTestId('save').focus();
        await new Promise(resolve => setTimeout(resolve, 800));
        key(' ');
        await waitFor(() => expect(saveFn).toHaveBeenCalledTimes(1));
    });

    it('moves focus to an item under the pointer only when focus is already in the menu', () => {
        const input = document.createElement('input');
        document.body.appendChild(input);
        try {
            render(menu({menuItems: items()}));

            input.focus();
            fireEvent.mouseEnter(screen.getByTestId('banana'));
            expect(document.activeElement).toBe(input);

            screen.getByTestId('apple').focus();
            fireEvent.mouseEnter(screen.getByTestId('cherry'));
            expect(document.activeElement).toBe(screen.getByTestId('cherry'));
        } finally {
            input.remove();
        }
    });

    it("calls an item's onMouseEnter and onMouseLeave as the pointer enters and leaves it", () => {
        const entered: EventTarget[] = [],
            onMouseEnter = vi.fn(e => entered.push(e.currentTarget)),
            onMouseLeave = vi.fn();
        render(
            menu({
                menuItems: [
                    {text: 'Rows', testId: 'rows', onMouseEnter, onMouseLeave},
                    {
                        text: 'Columns',
                        testId: 'columns',
                        onMouseEnter,
                        onMouseLeave,
                        items: [{text: 'Name'}]
                    },
                    {text: 'Hidden', testId: 'off', disabled: true, onMouseEnter, onMouseLeave}
                ]
            })
        );

        const rows = screen.getByTestId('rows');
        fireEvent.mouseEnter(rows);
        expect(entered).toEqual([rows]);
        fireEvent.mouseLeave(rows);
        expect(onMouseLeave).toHaveBeenCalledTimes(1);

        // An item with a submenu calls them too.
        fireEvent.mouseEnter(screen.getByTestId('columns'));
        fireEvent.mouseLeave(screen.getByTestId('columns'));
        expect(onMouseEnter).toHaveBeenCalledTimes(2);
        expect(onMouseLeave).toHaveBeenCalledTimes(2);

        // A disabled item calls neither.
        fireEvent.mouseEnter(screen.getByTestId('off'));
        fireEvent.mouseLeave(screen.getByTestId('off'));
        expect(onMouseEnter).toHaveBeenCalledTimes(2);
        expect(onMouseLeave).toHaveBeenCalledTimes(2);
    });

    it('runs an item action on Enter', async () => {
        const actionFn = vi.fn();
        render(menu({menuItems: [{text: 'Run', testId: 'run', actionFn}]}));
        screen.getByTestId('run').focus();

        key('Enter');
        await waitFor(() => expect(actionFn).toHaveBeenCalledTimes(1));
    });

    it('leaves keys on a control in rightElement to that control', async () => {
        const actionFn = vi.fn(),
            onKeyDown = vi.fn();
        render(
            menu({
                menuItems: [
                    {
                        text: 'Favorite',
                        testId: 'fav',
                        actionFn,
                        rightElement: createElement(
                            'button',
                            {'data-testid': 'fav-delete', onKeyDown},
                            'x'
                        )
                    }
                ]
            })
        );
        screen.getByTestId('fav-delete').focus();

        key('Enter');
        expect(onKeyDown).toHaveBeenCalledTimes(1);
        await new Promise(resolve => setTimeout(resolve, 10));
        expect(actionFn).not.toHaveBeenCalled();
    });

    it('makes a button in rightElement compact, so it fits the row', () => {
        render(
            menu({
                menuItems: [{text: 'Fav', rightElement: button({text: 'x', testId: 'star'})}]
            })
        );
        expect(screen.getByTestId('star').classList).toContain('xh-button--compact');
    });

    it('treats a click on non-control content in rightElement as a click on the item', async () => {
        const actionFn = vi.fn();
        render(
            menu({
                menuItems: [
                    {
                        text: 'Copy',
                        actionFn,
                        rightElement: createElement('span', {'data-testid': 'shortcut'}, 'Ctrl+C')
                    }
                ]
            })
        );

        fireEvent.click(screen.getByTestId('shortcut'));
        await waitFor(() => expect(actionFn).toHaveBeenCalledTimes(1));
    });

    it('renders hoverRightElement beside rightElement, whose controls act alone', async () => {
        const actionFn = vi.fn(),
            onPin = vi.fn();
        render(
            menu({
                menuItems: [
                    {
                        text: 'Report',
                        testId: 'report',
                        actionFn,
                        rightElement: createElement('span', {'data-testid': 'status'}, 'Draft'),
                        hoverRightElement: button({text: 'Pin', testId: 'pin', onClick: onPin})
                    }
                ]
            })
        );

        const item = screen.getByTestId('report');
        expect(item.querySelector('.xh-menu-item__rest [data-testid=status]')).not.toBeNull();
        expect(item.querySelector('.xh-menu-item__hover [data-testid=pin]')).not.toBeNull();

        fireEvent.click(screen.getByTestId('pin'));
        expect(onPin).toHaveBeenCalledOnce();
        await wait(20);
        expect(actionFn).not.toHaveBeenCalled();
    });

    // The swap is CSS on `:hover` and `:focus-within`, so focus within the item keeps it shown.
    it('keeps focus within an item while its hoverRightElement holds focus', () => {
        render(
            menu({
                menuItems: [
                    {
                        text: 'Report',
                        testId: 'report',
                        hoverRightElement: button({text: 'Pin', testId: 'pin'})
                    },
                    {text: 'Other', testId: 'other'}
                ]
            })
        );
        const item = screen.getByTestId('report'),
            pin = screen.getByTestId('pin');

        item.focus();
        pin.focus();
        fireEvent.mouseEnter(item);

        expect(item.matches(':focus-within')).toBe(true);
        expect(screen.getByTestId('other').matches(':focus-within')).toBe(false);
    });

    const linkMenu = () =>
        menu({
            menuItems: [
                {text: 'Home', testId: 'home', href: 'https://xh.io', target: '_blank'},
                {text: 'Offline', testId: 'offline', href: 'https://xh.io', disabled: true},
                {
                    text: 'Docs',
                    testId: 'docs',
                    rightElement: createElement(
                        'a',
                        {href: 'https://xh.io', 'data-testid': 'docs-link'},
                        'Open'
                    )
                }
            ]
        });

    it('renders only an enabled item with an href as a link, opening in its target', () => {
        render(linkMenu());

        const home = screen.getByTestId('home');
        expect(home.getAttribute('href')).toBe('https://xh.io');
        expect(home.getAttribute('target')).toBe('_blank');
        expect(screen.getByTestId('offline').tagName).toBe('DIV');
        expect(screen.getByTestId('docs').tagName).toBe('DIV');
    });

    it('shows the browser menu on a right-click on a link, and on nothing else in the menu', () => {
        render(linkMenu());

        // fireEvent returns false when a handler called preventDefault().
        expect(fireEvent.contextMenu(screen.getByTestId('home'))).toBe(true);
        expect(fireEvent.contextMenu(screen.getByTestId('docs-link'))).toBe(true);
        expect(fireEvent.contextMenu(screen.getByTestId('docs'))).toBe(false);
        expect(fireEvent.contextMenu(screen.getByTestId('offline'))).toBe(false);
    });

    it('keeps a right-click within the menu from reaching a context menu beneath it', () => {
        const onContextMenu = vi.fn();
        render(createElement('div', {onContextMenu}, linkMenu()));

        fireEvent.contextMenu(screen.getByTestId('home'));
        fireEvent.contextMenu(screen.getByTestId('docs-link'));
        fireEvent.contextMenu(screen.getByTestId('docs'));
        expect(onContextMenu).not.toHaveBeenCalled();
    });

    it('opens a submenu with ArrowRight and closes it with ArrowLeft', async () => {
        render(
            menu({
                menuItems: [
                    {text: 'Export', testId: 'export', items: [{text: 'CSV', testId: 'csv'}]}
                ]
            })
        );
        const parent = screen.getByTestId('export');
        parent.focus();

        key('ArrowRight');
        await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId('csv')));
        expect(parent.getAttribute('aria-expanded')).toBe('true');

        key('ArrowLeft');
        await waitFor(() => expect(screen.queryByTestId('csv')).toBeNull());
        expect(document.activeElement).toBe(parent);
    });

    it('opens a submenu outside its parent menu, which scrolls and would clip it', async () => {
        render(
            menu({
                menuItems: [
                    {text: 'Export', testId: 'export', items: [{text: 'CSV', testId: 'csv'}]}
                ]
            })
        );
        const parent = screen.getByTestId('export');
        parent.focus();

        key('ArrowRight');
        const submenuItem = await screen.findByTestId('csv');
        expect(parent.closest('.xh-menu-list').contains(submenuItem)).toBe(false);
    });

    it('marks items, headings and submenus with xh-* classes only', async () => {
        const {container} = render(
            menu({
                menuItems: [
                    {heading: 'Section'},
                    {text: 'Go', testId: 'go', intent: 'danger', active: true},
                    {text: 'Off', testId: 'off', disabled: true},
                    '-',
                    {text: 'More', testId: 'more', items: [{text: 'Sub', testId: 'sub'}]}
                ]
            })
        );
        const go = screen.getByTestId('go'),
            more = screen.getByTestId('more');
        expect(go.className).toContain('xh-menu-item--intent-danger');
        expect(go.className).toContain('xh-menu-item--active');
        expect(screen.getByTestId('off').className).toContain('xh-menu-item--disabled');
        expect(container.querySelector('.xh-menu-header__title').textContent).toBe('Section');
        expect(container.querySelector('.xh-menu-divider')).not.toBeNull();
        expect(more.querySelector('.xh-menu-item__submenu-icon')).not.toBeNull();

        more.focus();
        key('ArrowRight');
        const sub = await screen.findByTestId('sub');
        expect(sub.closest('.xh-menu__submenu')).not.toBeNull();
        for (const el of [container, sub.closest('.xh-menu__submenu')]) {
            const classes = [el, ...el.querySelectorAll('*')].flatMap(e => [...e.classList]);
            expect(
                classes.filter(c =>
                    /^bp6-(menu|submenu|heading|icon|fill|text|intent|active|disabled)/.test(c)
                )
            ).toEqual([]);
        }
    });
});
