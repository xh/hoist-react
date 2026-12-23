/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {errorBoundary, ErrorBoundaryModel} from '@xh/hoist/cmp/error';
import {frame} from '@xh/hoist/cmp/layout';
import {mask} from '@xh/hoist/cmp/mask';
import type {Content, HoistProps} from '@xh/hoist/core';
import {hoistCmp, useLocalModel} from '@xh/hoist/core';
import {observableRef, runInAction} from '@xh/hoist/mobx';
import {sharePendingPromise, throwIf} from '@xh/hoist/utils/js';
import {elementFromContent} from '@xh/hoist/utils/react';
import {isEmpty} from 'lodash';
import {useEffect} from 'react';

/**
 * Wrap content so that its code loads only when it is first rendered.
 *
 * Use it for the `content` of a tab, dash view, dock view or navigator page whose code should
 * stay out of the app's initial bundle. The loader calls a dynamic `import()`, which the build
 * splits into its own chunk, along with any library that only that chunk imports. Pass the name
 * of the export to render:
 *
 * ```ts
 * {id: 'charts', content: lazyContent(() => import('./charts/ChartsTab'), 'chartsTab')}
 * ```
 *
 * The export may be anything `Content` allows: an element factory, a HoistComponent, a
 * ReactElement, or a function returning a ReactElement. To pick the content another way, leave
 * out the name and have the loader resolve with the content itself:
 *
 * ```ts
 * lazyContent(() => import('./charts/ChartsTab').then(m => (wide ? m.wideTab : m.chartsTab)))
 * ```
 *
 * The loader runs on first mount and a mask shows until it resolves. Once loaded, the content
 * renders at once on every later mount. If the loader rejects, an error message with a Retry button
 * shows in place of the content. Errors thrown by the loaded content go to the hosting container's
 * `ErrorBoundary`, as for any other content.
 *
 * The value returned is an element factory that passes its props on to the loaded content. It is
 * typed as `Content` because that is its intended use. To call it directly in a render function,
 * cast it to `ElementFactory`.
 *
 * Code imported statically elsewhere in the app stays in the initial bundle, so the module passed
 * to `import()` must not also be imported at the top of another eagerly loaded file.
 *
 * @param loader - function returning a Promise of a module, typically a dynamic `import()`, or of
 *      the content itself.
 * @param exportName - name of the module's export to render. Omit if the loader resolves with the
 *      content itself.
 */
export function lazyContent<M>(loader: () => Promise<M>, exportName?: keyof M & string): Content {
    const contentLoader = new ContentLoader(loader, exportName);

    return hoistCmp.factory({
        displayName: 'LazyContent',
        model: false,
        render(props) {
            const {content} = contentLoader;
            return content
                ? elementFromContent(content, isEmpty(props) ? null : props)
                : loadingDisplay({contentLoader});
        }
    });
}

//------------------
// Implementation
//------------------
/** The content of one `lazyContent()` call, shared by every component that renders it. */
class ContentLoader {
    @observableRef accessor content: Content = null;

    constructor(
        private loadFn: () => Promise<any>,
        private exportName: string
    ) {}

    /** Load the content, joining a load already in flight. A failed load can be tried again. */
    @sharePendingPromise
    async loadAsync(): Promise<void> {
        const {exportName} = this,
            ret = await this.loadFn(),
            content = exportName ? ret[exportName] : ret;
        throwIf(
            content == null,
            exportName
                ? `lazyContent() | The loaded module has no export '${exportName}'.`
                : 'lazyContent() | The loader resolved with no content.'
        );
        runInAction(() => (this.content = content));
    }
}

// Masks while the content loads. A failed load shows an error whose Retry loads again.
const loadingDisplay = hoistCmp.factory<HoistProps & {contentLoader: ContentLoader}>({
    displayName: 'LazyContentLoadingDisplay',
    model: false,
    render({contentLoader}) {
        const errorBoundaryModel = useLocalModel(ErrorBoundaryModel),
            {error} = errorBoundaryModel;

        // Load on mount, and again when Retry clears the error.
        useEffect(() => {
            if (!error && !contentLoader.content) {
                contentLoader.loadAsync().catch(e => errorBoundaryModel.handleError(e));
            }
        }, [error, contentLoader, errorBoundaryModel]);

        return errorBoundary({
            model: errorBoundaryModel,
            children: frame({
                className: 'xh-lazy-content',
                position: 'relative',
                children: mask({isDisplayed: true, spinner: true})
            })
        });
    }
});
