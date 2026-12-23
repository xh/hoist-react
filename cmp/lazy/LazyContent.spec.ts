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
import {hoistCmp} from '@xh/hoist/core';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {elementFromContent} from '@xh/hoist/utils/react';
import {act, render, screen, waitFor} from '@testing-library/react';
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

    it('does not call the loader until it is rendered', () => {
        const loader = vi.fn(async () => ordersPanel as Content);

        lazyContent(loader);

        expect(loader).not.toHaveBeenCalled();
    });

    it('shows a spinner, then the loaded content', async () => {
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

    it('lets an ErrorBoundary catch a loader that fails', async () => {
        const content = lazyContent(() => Promise.reject(new Error('Chunk failed to load'))),
            model = new ErrorBoundaryModel();

        render(errorBoundary({model, children: elementFromContent(content)}));

        await waitFor(() => expect(model.error).toMatchObject({message: 'Chunk failed to load'}));
    });

    it('runs the loader again when mounted afresh after a failure', async () => {
        let fail = true;
        const loader = vi.fn(async () => {
                if (fail) throw new Error('Chunk failed to load');
                return ordersPanel as Content;
            }),
            content = lazyContent(loader),
            model = new ErrorBoundaryModel();

        render(errorBoundary({model, children: elementFromContent(content)}));
        await waitFor(() => expect(model.error).not.toBeNull());
        fail = false;
        act(() => model.clear());

        expect(await screen.findByText('Orders')).not.toBeNull();
        expect(loader).toHaveBeenCalledTimes(2);
    });

    it('renders the named export of a loaded module', async () => {
        const content = lazyContent(async () => ({ordersPanel, other: 42}), 'ordersPanel');

        render(elementFromContent(content));

        expect(await screen.findByText('Orders')).not.toBeNull();
    });

    it('fails when the loaded module has no export of that name', async () => {
        // @ts-expect-error - the name is type-checked against the module's exports.
        const content = lazyContent(async () => ({ordersPanel}), 'tradesPanel'),
            model = new ErrorBoundaryModel();

        render(errorBoundary({model, children: elementFromContent(content)}));

        await waitFor(() =>
            expect(model.error).toMatchObject({
                message: "lazyContent() | The loaded module has no export 'tradesPanel'."
            })
        );
    });
});
