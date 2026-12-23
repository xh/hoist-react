/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {frame} from '@xh/hoist/cmp/layout';
import {spinner} from '@xh/hoist/cmp/spinner';
import type {Content} from '@xh/hoist/core';
import {hoistCmp, HoistModel, useLocalModel} from '@xh/hoist/core';
import {observableRef, runInAction} from '@xh/hoist/mobx';
import {throwIf} from '@xh/hoist/utils/js';
import {elementFromContent} from '@xh/hoist/utils/react';
import {isEmpty} from 'lodash';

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
 * The loader runs on first render and a spinner shows until it resolves. Once loaded, the content
 * renders at once on every later mount. If the loader rejects, the error is thrown during render,
 * where the `ErrorBoundary` of the hosting container catches it. Clearing that error mounts the
 * content afresh, which runs the loader again.
 *
 * The value returned is an element factory that passes its props on to the loaded content. It is
 * typed as `Content` because that is its intended use. To call it directly in a render function,
 * cast it to `ElementFactory`.
 *
 * Code imported statically elsewhere in the app stays in the initial bundle, so the module passed
 * to `import()` must not also be imported at the top of another eagerly loaded file.
 *
 * @param loader - function returning a Promise of a module, typically a dynamic `import()`.
 * @param exportName - name of the module's export to render.
 */
export function lazyContent<M extends object>(
    loader: () => Promise<M>,
    exportName: ContentExport<M>
): Content;
/**
 * @param loader - function returning a Promise of the content to render.
 */
export function lazyContent(loader: () => Promise<Content>): Content;
export function lazyContent(loader: () => Promise<any>, exportName?: string): Content {
    const source = new LazySource(
        exportName ? () => loader().then(module => module[exportName]) : loader,
        exportName
    );

    return hoistCmp.factory({
        displayName: 'LazyContent',
        model: false,
        render(props) {
            const impl = useLocalModel(() => new LazyContentLocalModel(source)),
                {content, error} = impl;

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
/** Names of the exports of module `M` that can be rendered as `Content`. */
type ContentExport<M> = {[K in keyof M]: M[K] extends Content ? K : never}[keyof M] & string;

/** The content of one `lazyContent()` call, shared by every component that renders it. */
class LazySource {
    content: Content = null;
    private pending: Promise<Content> = null;

    constructor(
        private loader: () => Promise<Content>,
        private exportName: string
    ) {}

    /** Load the content, joining a load already in flight. A failed load can be tried again. */
    loadAsync(): Promise<Content> {
        this.pending ??= this.loader()
            .then(content => {
                throwIf(
                    content == null,
                    this.exportName
                        ? `lazyContent() | The loaded module has no export '${this.exportName}'.`
                        : 'lazyContent() | The loader resolved with no content.'
                );
                return (this.content = content);
            })
            .finally(() => (this.pending = null));
        return this.pending;
    }
}

/** State of one mounted component - its error is local, so a fresh mount tries the load again. */
class LazyContentLocalModel extends HoistModel {
    override xhImpl = true;

    @observableRef accessor content: Content = null;
    @observableRef accessor error: unknown = null;

    constructor(private source: LazySource) {
        super();
        this.content = source.content;
    }

    override onLinked() {
        if (!this.content) this.loadContentAsync();
    }

    private async loadContentAsync() {
        try {
            const content = await this.source.loadAsync();
            runInAction(() => (this.content = content));
        } catch (e) {
            runInAction(() => (this.error = e));
        }
    }
}

function loadingFallback() {
    return frame({
        className: 'xh-lazy-content',
        alignItems: 'center',
        justifyContent: 'center',
        children: spinner()
    });
}
