/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {creates, hoistCmp, HoistModel, type HoistProps} from '@xh/hoist/core';
import {menuButton, type MenuButtonProps} from '@xh/hoist/cmp/button';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {createElement} from 'react';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * How the desktop MenuButton renders its `MenuItem` configs. App test suites locate menu items by
 * `testId`, and menus that let users toggle several items in turn rely on `keepMenuOpen`.
 */
describe('MenuButton', () => {
    beforeAll(() => initTestAppAsync());

    it('renders testIds on the button, the menu and its items', async () => {
        render(
            host({
                testId: 'group-by',
                menuItems: [
                    {heading: 'Group By'},
                    {text: 'Region', testId: 'group-by-region'},
                    {text: 'Sector', testId: 'group-by-sector'}
                ]
            })
        );

        fireEvent.click(screen.getByTestId('group-by'));
        await screen.findByTestId('group-by-menu');

        expect(screen.getByTestId('group-by-region').textContent).toBe('Region');
        expect(screen.getByTestId('group-by-sector').textContent).toBe('Sector');
    });

    it('takes arrow and typeahead keys as soon as it opens', async () => {
        const items = [
            {text: 'Region', testId: 'region'},
            {text: 'Sector', testId: 'sector'},
            {text: 'Trader', testId: 'trader'}
        ];
        render(host({testId: 'group-by', menuItems: items}));
        const open = async () => {
            fireEvent.click(screen.getByTestId('group-by'));
            await screen.findByTestId('group-by-menu');
            // The popover takes focus itself on opening, ahead of any item.
            await waitFor(() =>
                expect(document.activeElement.classList).toContain('xh-popover__floating')
            );
        };
        const close = async () => {
            fireEvent.keyDown(document.activeElement, {key: 'Escape'});
            await waitFor(() => expect(screen.queryByTestId('group-by-menu')).toBeNull());
        };

        await open();
        fireEvent.keyDown(document.activeElement, {key: 's'});
        expect(document.activeElement).toBe(screen.getByTestId('sector'));
        await close();

        await open();
        fireEvent.keyDown(document.activeElement, {key: 'ArrowUp'});
        expect(document.activeElement).toBe(screen.getByTestId('trader'));
        await close();

        await open();
        fireEvent.keyDown(document.activeElement, {key: 'ArrowDown'});
        expect(document.activeElement).toBe(screen.getByTestId('region'));
    });

    // Guards against the model in context reaching the DOM button.
    it('does not render its model as a DOM attribute', () => {
        render(host({testId: 'actions', menuItems: [{text: 'Refresh'}]}));
        expect(screen.getByTestId('actions').hasAttribute('model')).toBe(false);
    });

    it('closes when an item is clicked, unless the item sets keepMenuOpen', async () => {
        const actionFn = vi.fn();
        render(
            host({
                testId: 'series',
                menuItems: [
                    {text: 'Toggle', testId: 'toggle', keepMenuOpen: true, actionFn},
                    {text: 'Done', testId: 'done', actionFn}
                ]
            })
        );

        fireEvent.click(screen.getByTestId('series'));
        fireEvent.click(await screen.findByTestId('toggle'));
        await waitFor(() => expect(actionFn).toHaveBeenCalledTimes(1));
        expect(screen.getByTestId('series-menu')).toBeTruthy();

        fireEvent.click(screen.getByTestId('done'));
        await waitFor(() => expect(screen.queryByTestId('series-menu')).toBeNull());
        expect(actionFn).toHaveBeenCalledTimes(2);
    });

    it('does not show its tooltip when an item click returns focus to the button', async () => {
        render(
            host({
                text: 'Sort',
                testId: 'sort',
                tooltip: {content: 'Sort the list', hoverOpenDelay: 0},
                menuItems: [{text: 'Name', testId: 'name'}]
            })
        );

        fireEvent.click(screen.getByTestId('sort'));
        const item = await screen.findByTestId('name');
        // The popover takes focus itself on opening, so the click hands focus back to the button.
        await waitFor(() =>
            expect(document.activeElement.classList).toContain('xh-popover__floating')
        );
        fireEvent.click(item);
        await waitFor(() => expect(document.activeElement).toBe(screen.getByTestId('sort')));

        await new Promise(r => setTimeout(r, 20));
        expect(screen.queryByText('Sort the list')).toBeNull();
    });

    it('leaves a click on a control in rightElement to that control', async () => {
        const actionFn = vi.fn(),
            onDelete = vi.fn();
        render(
            host({
                testId: 'favs',
                menuItems: [
                    {
                        text: 'Favorite',
                        testId: 'fav',
                        actionFn,
                        rightElement: createElement(
                            'button',
                            {'data-testid': 'fav-delete', onClick: onDelete},
                            'x'
                        )
                    }
                ]
            })
        );

        fireEvent.click(screen.getByTestId('favs'));
        fireEvent.click(await screen.findByTestId('fav-delete'));
        expect(onDelete).toHaveBeenCalledTimes(1);
        expect(screen.getByTestId('favs-menu')).toBeTruthy();

        // A click on the item itself still runs its action and closes the menu.
        fireEvent.click(screen.getByTestId('fav'));
        await waitFor(() => expect(screen.queryByTestId('favs-menu')).toBeNull());
        expect(actionFn).toHaveBeenCalledTimes(1);
    });

    it('re-runs prepareFn while open when the state it reads changes', async () => {
        const model = new SelectionModel();
        onTestFinished(() => model.destroy());
        render(
            host({
                testId: 'series',
                menuItems: [
                    {
                        text: 'Price',
                        testId: 'price',
                        keepMenuOpen: true,
                        prepareFn: me => (me.active = model.selected),
                        actionFn: () => model.toggle()
                    }
                ]
            })
        );

        fireEvent.click(screen.getByTestId('series'));
        const isActive = () =>
            screen.getByTestId('price').classList.contains('xh-menu-item--active');
        expect(await screen.findByTestId('price')).toBeTruthy();
        expect(isActive()).toBe(false);

        await act(async () => fireEvent.click(screen.getByTestId('price')));
        await waitFor(() => expect(isActive()).toBe(true));
    });
});

class SelectionModel extends HoistModel {
    @bindable accessor selected = false;

    toggle() {
        this.selected = !this.selected;
    }
}

class HostModel extends HoistModel {}

/**
 * Hosts a MenuButton under a model, as every app view is. Hoist's popover has transitions off, so
 * the menu mounts and unmounts synchronously.
 */
const host = hoistCmp.factory<Omit<MenuButtonProps, 'model'> & HoistProps<HostModel>>({
    model: creates(HostModel),
    render({model, ...props}) {
        return menuButton(props);
    }
});
