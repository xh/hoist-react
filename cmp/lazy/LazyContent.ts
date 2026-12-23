/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {frame} from '@xh/hoist/cmp/layout';
import {spinner} from '@xh/hoist/cmp/spinner';
import type {Content, ElementFactory} from '@xh/hoist/core';
import {hoistCmp} from '@xh/hoist/core';
import {throwIf} from '@xh/hoist/utils/js';
import {elementFromContent} from '@xh/hoist/utils/react';
import {isEmpty} from 'lodash';
import {useEffect, useState} from 'react';

/**
 * Wrap content so that its code loads only when it is first rendered.
 *
 * Use it for the `content` of a tab, dash view, dock view or navigator page whose code should
 * stay out of the app's initial bundle. The loader calls a dynamic `import()`, which the build
 * splits into its own chunk, along with any library that only that chunk imports:
 *
 * ```ts
 * {id: 'charts', content: lazyContent(() => import('./charts/ChartsTab').then(m => m.chartsTab))}
 * ```
 *
 * The loader runs on first render and a spinner shows until it resolves. Once loaded, the content
 * renders at once on every later mount. If the loader rejects, the error is thrown during render,
 * where the `ErrorBoundary` of the hosting container catches it. Clearing that error mounts the
 * content afresh, which runs the loader again.
 *
 * Code imported statically elsewhere in the app stays in the initial bundle, so the module passed
 * to `import()` must not also be imported at the top of another eagerly loaded file.
 *
 * @param loader - function returning a Promise of the content to render: an element factory,
 *      a HoistComponent, a ReactElement, or a function returning a ReactElement.
 * @returns an element factory that passes its props on to the loaded content.
 */
export function lazyContent(loader: () => Promise<Content>): ElementFactory {
    let content: Content = null,
        pending: Promise<void> = null;

    const loadAsync = () => {
        pending ??= loader()
            .then(ret => {
                throwIf(ret == null, 'lazyContent() | The loader resolved with no content.');
                content = ret;
            })
            .finally(() => (pending = null));
        return pending;
    };

    return hoistCmp.factory({
        displayName: 'LazyContent',
        model: false,
        observer: false,
        render(props) {
            const [error, setError] = useState<unknown>(null),
                [, setLoaded] = useState(false);

            useEffect(() => {
                if (content) return;
                let isMounted = true;
                loadAsync().then(
                    () => isMounted && setLoaded(true),
                    e => isMounted && setError(e)
                );
                return () => {
                    isMounted = false;
                };
            }, []);

            if (error) throw error;
            return content
                ? elementFromContent(content, isEmpty(props) ? null : props)
                : loadingFallback();
        }
    });
}

//------------------
// Implementation
//------------------
function loadingFallback() {
    return frame({
        className: 'xh-lazy-content',
        alignItems: 'center',
        justifyContent: 'center',
        children: spinner()
    });
}
