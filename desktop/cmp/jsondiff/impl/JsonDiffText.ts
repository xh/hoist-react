/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {LanguageSupport} from '@codemirror/language';
import {languages} from '@codemirror/language-data';
import {MergeView, unifiedMergeView} from '@codemirror/merge';
import type {Extension} from '@codemirror/state';
import {EditorState} from '@codemirror/state';
import {EditorView, lineNumbers} from '@codemirror/view';
import {githubDark, githubLight} from '@uiw/codemirror-theme-github';
import {compact} from 'lodash';

import type {JsonDiffModel} from '@xh/hoist/cmp/jsondiff';
import {formatCanonicalJson} from '@xh/hoist/cmp/jsondiff';
import {div, hbox, vframe} from '@xh/hoist/cmp/layout';
import {text} from '@xh/hoist/cmp/text';
import {hoistCmp, HoistModel, useLocalModel, XH} from '@xh/hoist/core';

/**
 * Text mode of a `JsonDiff` - the sources side by side as formatted JSON.
 *
 * Two sources render in a CodeMirror merge view, which aligns their changed lines. With more, the
 * first source renders as plain text, and each other source in its own editor with its changes
 * from the first shown inline.
 *
 * @internal
 */
export const jsonDiffText = hoistCmp.factory<JsonDiffModel>({
    displayName: 'JsonDiffText',

    render({model}) {
        const impl = useLocalModel(() => new JsonDiffTextModel(model)),
            {sources} = model;
        return vframe({
            className: 'xh-json-diff__text',
            children: [
                hbox({
                    className: 'xh-json-diff__text-header',
                    children: sources.map((it, idx) =>
                        div({
                            key: idx,
                            className: 'xh-json-diff__text-label',
                            children: [
                                it.label,
                                // Past two sources, each one shows its changes from the first.
                                text({
                                    omit: idx === 0 || sources.length <= 2,
                                    type: 'caption',
                                    children: `changes from ${sources[0].label}`
                                })
                            ]
                        })
                    )
                }),
                div({className: 'xh-json-diff__text-body', ref: impl.createEditors})
            ]
        });
    }
});

class JsonDiffTextModel extends HoistModel {
    override xhImpl = true;

    private readonly parent: JsonDiffModel;
    private container: HTMLElement = null;
    private jsonLanguage: LanguageSupport = null;
    private views: Array<MergeView | EditorView> = [];

    /** Formatted text of each source, with keys sorted so only real differences show. */
    get texts(): string[] {
        return this.parent.sources.map(it => formatCanonicalJson(it.value));
    }

    constructor(parent: JsonDiffModel) {
        super();
        this.parent = parent;
        this.addReaction({
            track: () => [this.texts, parent.changesOnly, XH.darkTheme],
            run: () => this.renderEditors(),
            equals: 'structural'
        });
    }

    /** Ref callback for the container of the editors. Must be a stable instance. */
    createEditors = (container: HTMLElement) => {
        this.container = container;
        this.renderEditors();
    };

    override destroy() {
        this.destroyEditors();
        super.destroy();
    }

    //------------------------
    // Implementation
    //------------------------
    private renderEditors() {
        this.destroyEditors();

        const {container, texts} = this;
        if (!container) return;

        this.views =
            texts.length === 2 ? [this.createMergeView(texts)] : this.createInlineViews(texts);

        // Syntax highlighting arrives with the lazy-loaded language - render again once it has.
        if (!this.jsonLanguage) this.loadJsonLanguageAsync();
    }

    /** Two sources, side by side with their changed lines aligned. */
    private createMergeView([a, b]: string[]): MergeView {
        return new MergeView({
            a: {doc: a, extensions: this.createExtensions()},
            b: {doc: b, extensions: this.createExtensions()},
            parent: this.container,
            gutter: true,
            collapseUnchanged: this.collapseUnchanged
        });
    }

    /** The base source as plain text, then each other source with its changes shown inline. */
    private createInlineViews([base, ...others]: string[]): EditorView[] {
        const createView = (doc: string, extensions: Extension[] = []) =>
            new EditorView({
                doc,
                extensions: [...this.createExtensions(), ...extensions],
                parent: this.container
            });

        if (base == null) return [];
        return [
            createView(base),
            ...others.map(doc =>
                createView(doc, [
                    unifiedMergeView({
                        original: base,
                        mergeControls: false,
                        collapseUnchanged: this.collapseUnchanged
                    })
                ])
            )
        ];
    }

    private get collapseUnchanged(): {margin: number; minSize: number} {
        return this.parent.changesOnly ? {margin: 2, minSize: 4} : null;
    }

    private createExtensions(): Extension[] {
        return compact([
            XH.darkTheme ? githubDark : githubLight,
            EditorView.editable.of(false),
            EditorState.readOnly.of(true),
            lineNumbers(),
            this.jsonLanguage
        ]);
    }

    private destroyEditors() {
        this.views.forEach(it => it.destroy());
        this.views = [];
    }

    private async loadJsonLanguageAsync() {
        try {
            this.jsonLanguage = await languages.find(it => it.name === 'JSON').load();
            if (!this.isDestroyed) this.renderEditors();
        } catch (e) {
            this.logError('Failed to load the CodeMirror JSON language', e);
        }
    }
}
