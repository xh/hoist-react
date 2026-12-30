/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {errorMessage} from '@xh/hoist/cmp/error';
import {frame} from '@xh/hoist/cmp/layout';
import {mask as maskCmp} from '@xh/hoist/cmp/mask';
import type {Content, HoistProps} from '@xh/hoist/core';
import {hoistCmp, HoistModel, useLocalModel, XH} from '@xh/hoist/core';
import {bindableRef, observableRef, runInAction} from '@xh/hoist/mobx';
import {throwIf} from '@xh/hoist/utils/js';
import {elementFromContent} from '@xh/hoist/utils/react';
import {isEmpty} from 'lodash';
import type {ReactElement, ReactNode} from 'react';

export interface AsyncContentProps extends HoistProps {
    /** Async function that does any setup needed, then resolves with the content. */
    contentFn: () => Promise<Content>;

    /**
     * Mask to show while the content loads. Defaults to true, which shows a standard Hoist mask
     * with a spinner. Set to null/false for no mask, or pass a fully customized mask element. Set
     * `isDisplayed: true` on a custom `mask()`, or it will not show.
     */
    mask?: ReactElement | boolean;

    /**
     * Custom display for a failed load, in place of the default error message. Call `retry` to run
     * `contentFn` again. Use it where the default message does not fit, such as a small cell.
     */
    errorRenderer?: (error: unknown, retry: () => void) => ReactNode;
}

/**
 * Content created by an async function, which runs each time the component mounts.
 *
 * Use it for the `content` of a tab, dash view, dock view, navigator page or popover that must do
 * async work before it can render. A mask shows until the function resolves. The result lasts until
 * the component unmounts, and a render of the host does not run the function again.
 *
 * A common use is code splitting, as with `React.lazy`. The function calls a dynamic `import()`,
 * which the build splits into its own chunk, along with any library that only that chunk imports:
 *
 * ```ts
 * {
 *     id: 'charts',
 *     content: asyncContent({
 *         contentFn: () => import('./charts/ChartsTab').then(it => it.chartsTab)
 *     })
 * }
 * ```
 *
 * It can also load a few read-only details, with no need for a model:
 *
 * ```ts
 * popover({
 *     children: button({text: 'Details'}),
 *     content: asyncContent({
 *         contentFn: async () => {
 *             const order = await XH.fetchJson({url: `orders/${id}`});
 *             return orderDetails({order});
 *         }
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
 * asyncContent({
 *     contentFn: async () => {
 *         if (!XH.tradeService) await XH.installServicesAsync(TradeService, {span: null});
 *         return tradesTab;
 *     }
 * })
 * ```
 *
 * The function may resolve with anything `Content` allows: an element factory, a HoistComponent, a
 * ReactElement, or a function returning a ReactElement. If it rejects, an error message with a Retry
 * button shows in place of the content, or set `errorRenderer` to show your own. Errors thrown by the loaded content go to the hosting
 * container's `ErrorBoundary`, as for any other content.
 *
 * Props other than `contentFn` and `mask`, including any a host adds, pass on to the loaded content.
 * A later `contentFn` is ignored while the component stays mounted, so a host that swaps one async
 * content for another in the same place must give each its own `key`.
 *
 * Code imported statically elsewhere in the app stays in the initial bundle, so the module passed
 * to `import()` must not also be imported at the top of another eagerly loaded file.
 */
export const [AsyncContent, asyncContent] = hoistCmp.withFactory<AsyncContentProps>({
    displayName: 'AsyncContent',
    model: false,
    render({contentFn, mask = true, errorRenderer, ...contentProps}) {
        const model = useLocalModel(AsyncContentLocalModel),
            {content, error} = model;

        if (error) {
            const retry = () => model.retryAsync();
            if (errorRenderer) return errorRenderer(error, retry);
            return errorMessage({
                error,
                title: 'Unable to load content',
                actionFn: retry,
                detailsFn: () => XH.exceptionHandler.showExceptionDetails(error)
            });
        }

        if (content) {
            return elementFromContent(content, isEmpty(contentProps) ? null : contentProps);
        }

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

//------------------
// Implementation
//------------------
class AsyncContentLocalModel extends HoistModel {
    @observableRef accessor content: Content = null;
    @bindableRef accessor error: unknown = null;

    override afterLinked() {
        this.loadContentAsync();
    }

    async retryAsync() {
        this.error = null;
        await this.loadContentAsync();
    }

    private async loadContentAsync() {
        try {
            const content = await this.componentProps.contentFn();
            throwIf(content == null, 'asyncContent() | contentFn resolved with no content.');
            runInAction(() => (this.content = content));
        } catch (e) {
            if (this.isDestroyed) return;
            XH.handleException(e, {showAlert: false});
            this.error = e;
        }
    }
}
