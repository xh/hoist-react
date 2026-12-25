/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {errorBoundary, ErrorBoundaryModel} from '@xh/hoist/cmp/error';
import {div} from '@xh/hoist/cmp/layout';
import {lazyContent} from '@xh/hoist/cmp/lazy';
import type {Content} from '@xh/hoist/core';
import {creates, hoistCmp, HoistModel} from '@xh/hoist/core';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {elementFromContent} from '@xh/hoist/utils/react';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {beforeAll, describe, expect, it, vi} from 'vitest';

/**
 * lazyContent defers loading a view's code until the view is first shown. Containers render it
 * through `elementFromContent`, as they do any other `content`.
 */
describe('lazyContent', () => {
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

    it('does not call the loader until it is rendered', () => {
        const loader = vi.fn(async () => ordersPanel as Content);

        lazyContent(loader);

        expect(loader).not.toHaveBeenCalled();
    });

    it('shows a mask, then the loaded content', async () => {
        const content = lazyContent(async () => ordersPanel);

        const {container} = render(elementFromContent(content));

        expect(container.querySelector('.xh-lazy-content')).not.toBeNull();
        expect(await screen.findByText('Orders')).not.toBeNull();
        expect(container.querySelector('.xh-lazy-content')).toBeNull();
    });

    it('passes the props a container adds on to the loaded content', async () => {
        const content = lazyContent(async () => ordersPanel);

        render(elementFromContent(content, {title: 'Trades'}));

        expect(await screen.findByText('Trades')).not.toBeNull();
    });

    it('renders a loaded function that returns an element', async () => {
        const content = lazyContent(async () => () => div('Plain'));

        render(elementFromContent(content));

        expect(await screen.findByText('Plain')).not.toBeNull();
    });

    it('calls the loader once, however many times it is rendered', async () => {
        const loader = vi.fn(async () => ordersPanel as Content),
            content = lazyContent(loader);

        const first = render(elementFromContent(content));
        await screen.findByText('Orders');
        first.unmount();
        render(elementFromContent(content));
        await screen.findByText('Orders');

        expect(loader).toHaveBeenCalledTimes(1);
    });

    it('shares one load among views mounted while it is in flight', async () => {
        const loader = vi.fn(async () => ordersPanel as Content),
            content = lazyContent(loader);

        render(div(elementFromContent(content), elementFromContent(content)));

        expect(await screen.findAllByText('Orders')).toHaveLength(2);
        expect(loader).toHaveBeenCalledTimes(1);
    });

    it('shows an error message in place of the content when the loader fails', async () => {
        const content = lazyContent(() => Promise.reject(new Error('Chunk failed to load')));

        render(app(elementFromContent(content)));

        expect(await screen.findByText('Chunk failed to load')).not.toBeNull();
    });

    it('runs the loader again on Retry after a failure', async () => {
        let fail = true;
        const loader = vi.fn(async () => {
                if (fail) throw new Error('Chunk failed to load');
                return ordersPanel as Content;
            }),
            content = lazyContent(loader);

        render(app(elementFromContent(content)));
        await screen.findByText('Chunk failed to load');
        fail = false;
        fireEvent.click(screen.getByText('Retry'));

        expect(await screen.findByText('Orders')).not.toBeNull();
        expect(loader).toHaveBeenCalledTimes(2);
    });

    it("leaves errors from the loaded content to the host's ErrorBoundary", async () => {
        const failingPanel = hoistCmp.factory({
                model: false,
                render: () => {
                    throw new Error('Render failed');
                }
            }),
            content = lazyContent(async () => failingPanel),
            model = new ErrorBoundaryModel();

        render(errorBoundary({model, children: elementFromContent(content)}));

        await waitFor(() => expect(model.error).toMatchObject({message: 'Render failed'}));
    });

    it('renders the named export of a loaded module', async () => {
        const content = lazyContent(async () => ({ordersPanel, other: 42}), 'ordersPanel');

        render(elementFromContent(content));

        expect(await screen.findByText('Orders')).not.toBeNull();
    });

    it('fails when the loaded module has no export of that name', async () => {
        // @ts-expect-error - the name is type-checked against the module's exports.
        const content = lazyContent(async () => ({ordersPanel}), 'tradesPanel');

        render(app(elementFromContent(content)));

        expect(
            await screen.findByText(
                "lazyContent() | The loaded module has no export 'tradesPanel'."
            )
        ).not.toBeNull();
    });
});
