/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {asyncContent} from '@xh/hoist/cmp/asynccontent';
import {errorBoundary, ErrorBoundaryModel} from '@xh/hoist/cmp/error';
import {div} from '@xh/hoist/cmp/layout';
import {mask} from '@xh/hoist/cmp/mask';
import {popover} from '@xh/hoist/cmp/popover';
import {TabContainerModel} from '@xh/hoist/cmp/tab';
import type {Content} from '@xh/hoist/core';
import {creates, hoistCmp, HoistModel, XH} from '@xh/hoist/core';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {elementFromContent} from '@xh/hoist/utils/react';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {beforeAll, describe, expect, it, vi} from 'vitest';

/**
 * asyncContent defers loading a view's code, or other async setup, until the view is first shown. Containers render it
 * through `elementFromContent`, as they do any other `content`.
 */
describe('asyncContent', () => {
    beforeAll(() => initTestAppAsync());

    const ordersPanel = hoistCmp.factory({
        model: false,
        render: ({title = 'Orders'}) => div(title)
    });

    // Publishes a context model, as AppContainer does in an app. ErrorMessage needs one to render.
    class AppModel extends HoistModel {}
    const app = hoistCmp.factory({
        model: creates(AppModel),
        render: ({children}) => children
    });

    it('does not call loadFn until it is rendered', () => {
        const loadFn = vi.fn(async () => ordersPanel as Content);

        asyncContent({loadFn});

        expect(loadFn).not.toHaveBeenCalled();
    });

    it('shows a mask, then the loaded content', async () => {
        const content = asyncContent({loadFn: async () => ordersPanel});

        const {container} = render(elementFromContent(content));

        expect(container.querySelector('.xh-async-content')).not.toBeNull();
        expect(await screen.findByText('Orders')).not.toBeNull();
        expect(container.querySelector('.xh-async-content')).toBeNull();
    });

    it('passes the props a container adds on to the loaded content', async () => {
        const content = asyncContent({loadFn: async () => ordersPanel});

        render(elementFromContent(content, {title: 'Trades'}));

        expect(await screen.findByText('Trades')).not.toBeNull();
    });

    it('renders a loaded function that returns an element', async () => {
        const content = asyncContent({loadFn: async () => () => div('Plain')});

        render(elementFromContent(content));

        expect(await screen.findByText('Plain')).not.toBeNull();
    });

    it('runs loadFn again, for a new result, each time it mounts', async () => {
        let version = 0;
        const content = asyncContent({loadFn: async () => div(`Version ${++version}`)});

        const first = render(elementFromContent(content));
        await screen.findByText('Version 1');
        first.unmount();
        render(elementFromContent(content));

        expect(await screen.findByText('Version 2')).not.toBeNull();
    });

    it('keeps its result when a host that creates it inline renders again', async () => {
        const loadFn = vi.fn(async () => ordersPanel as Content),
            host = () => elementFromContent(asyncContent({loadFn: () => loadFn()}));

        const {rerender} = render(host());
        await screen.findByText('Orders');
        rerender(host());

        expect(screen.getByText('Orders')).not.toBeNull();
        expect(loadFn).toHaveBeenCalledTimes(1);
    });

    it('loads the new content when a host swaps it under a new key', async () => {
        const order = (id: number) =>
            elementFromContent(asyncContent({loadFn: async () => div(`Order ${id}`)}), {
                key: id
            });

        const {rerender} = render(order(1));
        await screen.findByText('Order 1');
        rerender(order(2));

        expect(await screen.findByText('Order 2')).not.toBeNull();
    });

    it('runs in a popover each time it opens, and not while it is closed', async () => {
        const loadFn = vi.fn(async () => ordersPanel as Content),
            host = (isOpen: boolean) =>
                popover({isOpen, children: div('Details'), content: asyncContent({loadFn})});

        const {rerender} = render(host(false));
        expect(loadFn).not.toHaveBeenCalled();

        rerender(host(true));
        await screen.findByText('Orders');
        rerender(host(false));
        await waitFor(() => expect(screen.queryByText('Orders')).toBeNull());
        rerender(host(true));
        await screen.findByText('Orders');

        expect(loadFn).toHaveBeenCalledTimes(2);
    });

    it('does not report a failure after it unmounts', async () => {
        const handleException = vi.spyOn(XH, 'handleException');
        let fail: (e: Error) => void;
        const content = asyncContent({
            loadFn: () => new Promise<Content>((_, reject) => (fail = reject))
        });

        render(elementFromContent(content)).unmount();
        fail(new Error('Too late'));
        await Promise.resolve();

        expect(handleException).not.toHaveBeenCalled();
        handleException.mockRestore();
    });

    it('shows an error message in place of the content when loadFn fails', async () => {
        const content = asyncContent({
            loadFn: () => Promise.reject(new Error('Chunk failed to load'))
        });

        render(app(elementFromContent(content)));

        expect(await screen.findByText('Chunk failed to load')).not.toBeNull();
        expect(screen.getByText('Unable to load content')).not.toBeNull();
    });

    it('runs loadFn again on Retry after a failure', async () => {
        let fail = true;
        const loadFn = vi.fn(async () => {
                if (fail) throw new Error('Chunk failed to load');
                return ordersPanel as Content;
            }),
            content = asyncContent({loadFn});

        render(app(elementFromContent(content)));
        await screen.findByText('Chunk failed to load');
        fail = false;
        fireEvent.click(screen.getByText('Retry'));

        expect(await screen.findByText('Orders')).not.toBeNull();
        expect(loadFn).toHaveBeenCalledTimes(2);
    });

    it('shows a custom error display, whose retry runs loadFn again', async () => {
        let fail = true;
        const loadFn = vi.fn(async () => {
                if (fail) throw new Error('Chunk failed to load');
                return ordersPanel as Content;
            }),
            content = asyncContent({
                loadFn,
                errorRenderer: (e: Error, retry) =>
                    div({className: 'custom-error', onClick: retry, children: e.message})
            });

        render(elementFromContent(content));
        const errorDisplay = await screen.findByText('Chunk failed to load');
        fail = false;
        fireEvent.click(errorDisplay);

        expect(await screen.findByText('Orders')).not.toBeNull();
        expect(loadFn).toHaveBeenCalledTimes(2);
    });

    it("leaves errors from the loaded content to the host's ErrorBoundary", async () => {
        const failingPanel = hoistCmp.factory({
                model: false,
                render: () => {
                    throw new Error('Render failed');
                }
            }),
            content = asyncContent({loadFn: async () => failingPanel}),
            model = new ErrorBoundaryModel();

        render(errorBoundary({model, children: elementFromContent(content)}));

        await waitFor(() => expect(model.error).toMatchObject({message: 'Render failed'}));
    });

    it('shows a custom mask while the content loads', async () => {
        const content = asyncContent({
            loadFn: async () => ordersPanel,
            mask: mask({isDisplayed: true, message: 'Loading orders...'})
        });

        render(elementFromContent(content));

        expect(screen.getByText('Loading orders...')).not.toBeNull();
        expect(await screen.findByText('Orders')).not.toBeNull();
        expect(screen.queryByText('Loading orders...')).toBeNull();
    });

    it('shows a mask by default, and none when mask is false or null', () => {
        const hasMask = (opts?: {mask: boolean}) => {
            const content = asyncContent({
                    loadFn: () => new Promise<Content>(() => {}),
                    ...opts
                }),
                {container} = render(elementFromContent(content));
            return !!container.querySelector('.xh-mask');
        };

        expect(hasMask()).toBe(true);
        expect(hasMask({mask: true})).toBe(true);
        expect(hasMask({mask: false})).toBe(false);
        expect(hasMask({mask: null})).toBe(false);
    });

    it('loads a tab whose content is a loadFn config when the tab renders', async () => {
        const loadFn = vi.fn(async () => ordersPanel as Content),
            model = new TabContainerModel({tabs: [{id: 'orders', content: {loadFn}}]});

        expect(loadFn).not.toHaveBeenCalled();
        render(elementFromContent(model.tabs[0].content));

        expect(await screen.findByText('Orders')).not.toBeNull();
        expect(loadFn).toHaveBeenCalledTimes(1);
    });

    it('rejects, by type, a function that resolves with a whole module', () => {
        const loadFn = async () => ({ordersPanel});

        // @ts-expect-error - the function resolves with a module, not with content.
        asyncContent({loadFn});
    });
});
