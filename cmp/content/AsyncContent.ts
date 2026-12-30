/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {errorMessage, ErrorBoundaryModel} from '@xh/hoist/cmp/error';
import {frame} from '@xh/hoist/cmp/layout';
import {mask as maskCmp} from '@xh/hoist/cmp/mask';
import type {Content, HoistProps} from '@xh/hoist/core';
import {hoistCmp, useLocalModel, XH} from '@xh/hoist/core';
import {observableRef, runInAction} from '@xh/hoist/mobx';
import {sharePendingPromise, throwIf} from '@xh/hoist/utils/js';
import {elementFromContent} from '@xh/hoist/utils/react';
import {isEmpty, isFunction} from 'lodash';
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
 * Create content from an async function, which runs when the content is first rendered.
 *
 * Use it for the `content` of a tab, dash view, dock view or navigator page that must load code or
 * complete other one-time setup before it can render. The most common use is code splitting, as
 * with `React.lazy`. The function calls a dynamic `import()`, which the build splits into its own
 * chunk, along with any library that only that chunk imports:
 *
 * ```ts
 * {
 *     id: 'charts',
 *     content: asyncContent(() => import('./charts/ChartsTab').then(it => it.chartsTab))
 * }
 * ```
 *
 * The function may resolve with anything `Content` allows: an element factory, a HoistComponent, a
 * ReactElement, or a function returning a ReactElement.
 *
 * It can also do other setup first. This example installs a service that only this tab uses:
 *
 * ```ts
 * asyncContent(async () => {
 *     if (!XH.tradeService) await XH.installServicesAsync(TradeService, {span: null});
 *     return tradesTab;
 * })
 * ```
 *
 * The function runs on first mount and a mask shows until it resolves. Once loaded, the content
 * renders at once on every later mount. If it rejects, an error message with a Retry button
 * shows in place of the content. Retry runs the whole function again, so setup code must be safe to
 * repeat. Errors thrown by the loaded content go to the hosting container's `ErrorBoundary`, as for
 * any other content.
 *
 * Do not load data in the function. Its result is kept and never refreshed. Load data in the
 * `doLoadAsync()` method of a model instead.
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
            : spec,
        contentLoader = new ContentLoader(contentFn);

    return hoistCmp.factory({
        displayName: 'AsyncContent',
        model: false,
        render(props) {
            const {content} = contentLoader;
            return content
                ? elementFromContent(content, isEmpty(props) ? null : props)
                : loadingDisplay({contentLoader, mask});
        }
    });
}

//------------------
// Implementation
//------------------
class ContentLoader {
    @observableRef accessor content: Content = null;

    constructor(private contentFn: () => Promise<Content>) {}

    @sharePendingPromise
    async loadAsync(): Promise<void> {
        const content = await this.contentFn();
        throwIf(content == null, 'asyncContent() | contentFn resolved with no content.');
        runInAction(() => (this.content = content));
    }
}

interface LoadingDisplayProps extends HoistProps {
    contentLoader: ContentLoader;
    mask: ReactElement | boolean;
}

// Masks while the content loads. A failed load shows an error whose Retry loads again.
const loadingDisplay = hoistCmp.factory<LoadingDisplayProps>({
    displayName: 'AsyncContentLoadingDisplay',
    model: false,
    render({contentLoader, mask}) {
        const errorModel = useLocalModel(ErrorBoundaryModel),
            {error} = errorModel;

        // Load on mount, and again when Retry clears the error.
        useEffect(() => {
            if (!error && !contentLoader.content) {
                contentLoader.loadAsync().catch(e => errorModel.handleError(e));
            }
        }, [error, contentLoader, errorModel]);

        if (error) {
            return errorMessage({
                error,
                title: 'Unable to load content',
                actionFn: () => errorModel.clear(),
                detailsFn: () => XH.exceptionHandler.showExceptionDetails(error)
            });
        }

        return frame({
            className: 'xh-async-content',
            position: 'relative',
            children: mask === true ? maskCmp({isDisplayed: true, spinner: true}) : mask
        });
    }
});
