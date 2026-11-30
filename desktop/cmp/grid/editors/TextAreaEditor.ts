/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {TextAreaProps} from '@xh/hoist/cmp/input';
import {textArea} from '@xh/hoist/cmp/input';
import {hoistCmp} from '@xh/hoist/core';
import '@xh/hoist/desktop/register';
import type {EditorProps} from './EditorProps';
import './Editors.scss';
import {useInlineEditorModel} from './impl/InlineEditorModel';

export type TextAreaEditorProps = EditorProps<TextAreaProps>;

/** Multi-line text input inline cell editor for long-form string values in a Grid. */
export const [TextAreaEditor, textAreaEditor] = hoistCmp.withFactory<TextAreaEditorProps>({
    displayName: 'TextAreaEditor',
    className: 'xh-textarea-editor',
    memo: false,
    observer: false,
    render(props, ref) {
        // The root follows the textarea's height, so a user can resize the textarea. A set height
        // is the editor's starting height, which a resize can grow past. See Editors.scss.
        const {height, ...inputProps} = props.inputProps ?? {};
        props = {...props, inputProps: {minHeight: height, ...inputProps, height: null}};
        return useInlineEditorModel(textArea, props, ref);
    }
});
