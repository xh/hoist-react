/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {asyncContent} from '@xh/hoist/cmp/content';
import {errorBoundary, ErrorBoundaryModel} from '@xh/hoist/cmp/error';
import {div} from '@xh/hoist/cmp/layout';
import {mask} from '@xh/hoist/cmp/mask';
import type {Content} from '@xh/hoist/core';
import {creates, hoistCmp, HoistModel} from '@xh/hoist/core';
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

    it('does not call contentFn until it is rendered', () => {
        const contentFn = vi.fn(async () => ordersPanel as Content);

        asyncContent(contentFn);

        expect(contentFn).not.toHaveBeenCalled();
    });

    it('shows a mask, then the loaded content', async () => {
        const content = asyncContent(async () => ordersPanel);

        const {container} = render(elementFromContent(content));

        expect(container.querySelector('.xh-async-content')).not.toBeNull();
        expect(await screen.findByText('Orders')).not.toBeNull();
        expect(container.querySelector('.xh-async-content')).toBeNull();
    });

    it('passes the props a container adds on to the loaded content', async () => {
        const content = asyncContent(async () => ordersPanel);

        render(elementFromContent(content, {title: 'Trades'}));

        expect(await screen.findByText('Trades')).not.toBeNull();
    });

    it('renders a loaded function that returns an element', async () => {
        const content = asyncContent(async () => () => div('Plain'));

        render(elementFromContent(content));

        expect(await screen.findByText('Plain')).not.toBeNull();
    });

    it('calls contentFn once, however many times it is rendered', async () => {
        const contentFn = vi.fn(async () => ordersPanel as Content),
            content = asyncContent(contentFn);

        const first = render(elementFromContent(content));
        await screen.findByText('Orders');
        first.unmount();
        render(elementFromContent(content));
        await screen.findByText('Orders');

        expect(contentFn).toHaveBeenCalledTimes(1);
    });

    it('shares one load among views mounted while it is in flight', async () => {
        const contentFn = vi.fn(async () => ordersPanel as Content),
            content = asyncContent(contentFn);

        render(div(elementFromContent(content), elementFromContent(content)));

        expect(await screen.findAllByText('Orders')).toHaveLength(2);
        expect(contentFn).toHaveBeenCalledTimes(1);
    });

    it('shows an error message in place of the content when contentFn fails', async () => {
        const content = asyncContent(() => Promise.reject(new Error('Chunk failed to load')));

        render(app(elementFromContent(content)));

        expect(await screen.findByText('Chunk failed to load')).not.toBeNull();
        expect(screen.getByText('Unable to load content')).not.toBeNull();
    });

    it('runs contentFn again on Retry after a failure', async () => {
        let fail = true;
        const contentFn = vi.fn(async () => {
                if (fail) throw new Error('Chunk failed to load');
                return ordersPanel as Content;
            }),
            content = asyncContent(contentFn);

        render(app(elementFromContent(content)));
        await screen.findByText('Chunk failed to load');
        fail = false;
        fireEvent.click(screen.getByText('Retry'));

        expect(await screen.findByText('Orders')).not.toBeNull();
        expect(contentFn).toHaveBeenCalledTimes(2);
    });

    it("leaves errors from the loaded content to the host's ErrorBoundary", async () => {
        const failingPanel = hoistCmp.factory({
                model: false,
                render: () => {
                    throw new Error('Render failed');
                }
            }),
            content = asyncContent(async () => failingPanel),
            model = new ErrorBoundaryModel();

        render(errorBoundary({model, children: elementFromContent(content)}));

        await waitFor(() => expect(model.error).toMatchObject({message: 'Render failed'}));
    });

    it('shows a custom mask while the content loads', async () => {
        const content = asyncContent({
            contentFn: async () => ordersPanel,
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
                    contentFn: () => new Promise<Content>(() => {}),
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

    it('rejects, by type, a function that resolves with a whole module', () => {
        const contentFn = async () => ({ordersPanel});

        // @ts-expect-error - the function resolves with a module, not with content.
        asyncContent(contentFn);
        // @ts-expect-error - as above, in a config.
        asyncContent({contentFn, mask: false});
    });
});
