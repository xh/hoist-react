/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {errorMessage, ErrorBoundaryModel} from '@xh/hoist/cmp/error';
import {frame} from '@xh/hoist/cmp/layout';
import {mask as maskCmp} from '@xh/hoist/cmp/mask';
import type {Content, HoistProps, PlainObject} from '@xh/hoist/core';
import {hoistCmp, useLocalModel, XH} from '@xh/hoist/core';
import {observableRef, runInAction} from '@xh/hoist/mobx';
import {throwIf} from '@xh/hoist/utils/js';
import {elementFromContent} from '@xh/hoist/utils/react';
import {isEmpty, isFunction, omit} from 'lodash';
import type {ReactElement} from 'react';
import {useEffect} from 'react';

/** Config for {@link asyncContent}. */
export interface AsyncContentConfig {
    /** Async function that does any setup needed, then resolves with the content. */
    contentFn: () => Promise<Content>;

    /**
     * Mask to show while the content loads. Defaults to true, which shows a standard Hoist mask
     * with a spinner. Set to null/false for no mask, or pass a fully customized mask element. Set
     * `isDisplayed: true` on a custom `mask()`, or it will not show.
     */
    mask?: ReactElement | boolean;
}

/**
 * Create content from an async function, which runs each time the content mounts.
 *
 * Use it for the `content` of a tab, dash view, dock view, navigator page or popover that must do
 * async work before it can render. A mask shows until the function resolves. The result lasts until
 * the content unmounts, and a render of the host does not run the function again.
 *
 * A common use is code splitting, as with `React.lazy`. The function calls a dynamic `import()`,
 * which the build splits into its own chunk, along with any library that only that chunk imports:
 *
 * ```ts
 * {
 *     id: 'charts',
 *     content: asyncContent(() => import('./charts/ChartsTab').then(it => it.chartsTab))
 * }
 * ```
 *
 * It can also load a few read-only details, with no need for a model:
 *
 * ```ts
 * popover({
 *     children: button({text: 'Details'}),
 *     content: asyncContent(async () => {
 *         const order = await XH.fetchJson({url: `orders/${id}`});
 *         return orderDetails({order});
 *     })
 * })
 * ```
 *
 * Load data in a model instead if it must refresh, or change while the content is on screen.
 *
 * The function can also do one-time setup first. Check for setup that is already done, because the
 * function runs again on a later mount, or on Retry:
 *
 * ```ts
 * asyncContent(async () => {
 *     if (!XH.tradeService) await XH.installServicesAsync(TradeService, {span: null});
 *     return tradesTab;
 * })
 * ```
 *
 * The function may resolve with anything `Content` allows: an element factory, a HoistComponent, a
 * ReactElement, or a function returning a ReactElement. If it rejects, an error message with a Retry
 * button shows in place of the content. Errors thrown by the loaded content go to the hosting
 * container's `ErrorBoundary`, as for any other content.
 *
 * You can call this inline in a render function. As with any React component, a host that swaps one
 * async content for another in the same place must give each its own `key` to load the new one. Pass
 * it as a prop: `elementFromContent(content, {key: id})`.
 *
 * The value returned is an element factory that passes its props on to the loaded content. It is
 * typed as `Content` because that is its intended use. To call it directly in a render function,
 * cast it to `ElementFactory`.
 *
 * Code imported statically elsewhere in the app stays in the initial bundle, so the module passed
 * to `import()` must not also be imported at the top of another eagerly loaded file.
 *
 * @param spec - async function that resolves with the content, or a config to also set the `mask`.
 */
export function asyncContent(spec: (() => Promise<Content>) | AsyncContentConfig): Content {
    const {contentFn, mask = true}: AsyncContentConfig = isFunction(spec)
        ? {contentFn: spec}
        : spec;

    // One component type for all async content, so that a call made inline in a render function
    // updates the mounted instance, and does not replace it and load again.
    const ret = (props?: PlainObject) =>
        asyncContentCmp({key: props?.key, contentFn, mask, contentProps: omit(props, 'key')});
    ret.isElementFactory = true;
    return ret as Content;
}

//------------------
// Implementation
//------------------
interface AsyncContentProps extends HoistProps, AsyncContentConfig {
    contentProps: PlainObject;
}

const asyncContentCmp = hoistCmp.factory<AsyncContentProps>({
    displayName: 'AsyncContent',
    model: false,
    render({contentFn, mask, contentProps}) {
        const model = useLocalModel(AsyncContentLocalModel),
            {content, error} = model;

        // Load on mount, and again when Retry clears the error.
        useEffect(() => {
            if (!error) model.loadContentAsync(contentFn);
        }, [error]); // eslint-disable-line react-hooks/exhaustive-deps

        if (error) {
            return errorMessage({
                error,
                title: 'Unable to load content',
                actionFn: () => model.clear(),
                detailsFn: () => XH.exceptionHandler.showExceptionDetails(error)
            });
        }

        if (content)
            return elementFromContent(content, isEmpty(contentProps) ? null : contentProps);

        return frame({
            className: 'xh-async-content',
            position: 'relative',
            // Room for the mask in a host that takes its size from its content, such as a popover.
            minWidth: 100,
            minHeight: 60,
            children: mask === true ? maskCmp({isDisplayed: true, spinner: true}) : mask
        });
    }
});

class AsyncContentLocalModel extends ErrorBoundaryModel {
    @observableRef accessor content: Content = null;

    async loadContentAsync(contentFn: () => Promise<Content>) {
        try {
            const content = await contentFn();
            throwIf(content == null, 'asyncContent() | contentFn resolved with no content.');
            runInAction(() => (this.content = content));
        } catch (e) {
            // Ignore the failure of a load that the user has already closed.
            if (!this.isDestroyed) this.handleError(e);
        }
    }
}
