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
import {isEmpty, isString} from 'lodash';
import type {ReactElement} from 'react';
import {useEffect} from 'react';

export interface AsyncContentOptions {
    /**
     * Mask to show while the content loads. Defaults to true, which shows a standard Hoist mask
     * with a spinner. Set to null/false for no mask, or pass a fully customized mask element. Set
     * `isDisplayed: true` on a custom `mask()`, or it will not show.
     */
    mask?: ReactElement | boolean;
}

/** Options for a loader that resolves with an object holding the content, such as a module. */
export interface KeyedAsyncContentOptions<T> extends AsyncContentOptions {
    /** Key of the content within the loader's result, such as the name of a module's export. */
    contentKey: keyof T & string;
}

/**
 * Create content from an async function, which runs when the content is first rendered.
 *
 * Use it for the `content` of a tab, dash view, dock view or navigator page that must load code or
 * complete other one-time setup before it can render. The most common use is code splitting, as
 * with `React.lazy`. The loader calls a dynamic `import()`, which the build splits into its own
 * chunk, along with any library that only that chunk imports. Pass the name of the export to
 * render as the content key:
 *
 * ```ts
 * {id: 'charts', content: asyncContent(() => import('./charts/ChartsTab'), 'chartsTab')}
 * ```
 *
 * The export may be anything `Content` allows: an element factory, a HoistComponent, a
 * ReactElement, or a function returning a ReactElement.
 *
 * To do other setup, or to pick the content another way, leave out the key and have the loader
 * resolve with the content itself. This example installs a service that only this tab uses:
 *
 * ```ts
 * asyncContent(async () => {
 *     if (!XH.tradeService) await XH.installServicesAsync(TradeService, {span: null});
 *     return tradesTab;
 * })
 * ```
 *
 * The loader runs on first mount and a mask shows until it resolves. Once loaded, the content
 * renders at once on every later mount. If the loader rejects, an error message with a Retry button
 * shows in place of the content. Retry runs the whole loader again, so setup code must be safe to
 * repeat. Errors thrown by the loaded content go to the hosting container's `ErrorBoundary`, as for
 * any other content.
 *
 * Do not load data in the loader. Its result is kept and never refreshed. Load data in the
 * `doLoadAsync()` method of a model instead.
 *
 * The value returned is an element factory that passes its props on to the loaded content. It is
 * typed as `Content` because that is its intended use. To call it directly in a render function,
 * cast it to `ElementFactory`.
 *
 * Code imported statically elsewhere in the app stays in the initial bundle, so the module passed
 * to `import()` must not also be imported at the top of another eagerly loaded file.
 *
 * @param loader - function returning a Promise of the content, or of an object that holds it,
 *      typically a module from a dynamic `import()`.
 * @param opts - options, or the content key alone as a string. A key is required if the loader
 *      resolves with an object that holds the content.
 */
export function asyncContent(loader: () => Promise<Content>, opts?: AsyncContentOptions): Content;
export function asyncContent<T>(
    loader: () => Promise<T>,
    opts: (keyof T & string) | KeyedAsyncContentOptions<T>
): Content;
export function asyncContent(
    loader: () => Promise<any>,
    opts?: string | Partial<KeyedAsyncContentOptions<any>>
): Content {
    const {contentKey, mask = true} = isString(opts)
            ? {contentKey: opts, mask: true}
            : (opts ?? {}),
        contentLoader = new ContentLoader(loader, contentKey);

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

    constructor(
        private loadFn: () => Promise<any>,
        private contentKey: string
    ) {}

    @sharePendingPromise
    async loadAsync(): Promise<void> {
        const {contentKey} = this,
            ret = await this.loadFn(),
            content = contentKey ? ret[contentKey] : ret;
        throwIf(
            content == null,
            contentKey
                ? `asyncContent() | The loader's result has no content at key '${contentKey}'.`
                : 'asyncContent() | The loader resolved with no content.'
        );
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
