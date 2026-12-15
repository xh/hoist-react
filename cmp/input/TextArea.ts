/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {div, textarea} from '@xh/hoist/cmp/layout';
import type {ComponentSize, HoistProps, LayoutProps, StyleProps} from '@xh/hoist/core';
import {hoistCmp} from '@xh/hoist/core';
import {TEST_ID, withDefault} from '@xh/hoist/utils/js';
import {getLayoutStyle, useComposedRefs} from '@xh/hoist/utils/react';
import type {Ref} from 'react';
import {HoistInputModel, useHoistInputModel} from './HoistInputModel';
import type {HoistInputProps, PasswordManagerSupportProps} from './HoistInputProps';
import {getPasswordManagerAttrs} from './HoistInputProps';
import {useInputSize} from './impl/InputSize';
import './TextArea.scss';

export interface TextAreaProps
    extends HoistProps, HoistInputProps, PasswordManagerSupportProps, LayoutProps, StyleProps {
    value?: string;

    /**
     * Size of the input. Defaults to the size of a compact toolbar or panel header that holds it,
     * else `standard`. Desktop only: mobile inputs have one size.
     */
    size?: ComponentSize;

    /** True to focus the control on render. */
    autoFocus?: boolean;

    /** True to commit on every change/keystroke, default false. */
    commitOnChange?: boolean;

    /** Ref handler that receives HTML <input> element backing this component. */
    inputRef?: Ref<HTMLInputElement>;

    /** Callback for normalized keydown event. */
    onKeyDown?: (e: KeyboardEvent) => void;

    /** True to select contents when control receives focus. */
    selectOnFocus?: boolean;

    /** True to allow browser spell check, default false. */
    spellCheck?: boolean;

    /** Text to display when control is empty. */
    placeholder?: string;
}

/**
 * A multi-line text input. Enter commits the value, without blocking the new line it types.
 *
 * Fills a parent that stacks it, such as a FormField, and takes its natural width in a row, such as
 * a toolbar. Its height defaults to 100px.
 */
export const [TextArea, textArea] = hoistCmp.withFactory<TextAreaProps>({
    displayName: 'TextArea',
    className: 'xh-text-area',
    render(props, ref) {
        return useHoistInputModel(cmp, props, ref, TextAreaInputModel, useInputSize(props.size));
    }
});
(TextArea as any).hasLayoutSupport = true;

//-----------------------
// Implementation
//-----------------------
class TextAreaInputModel extends HoistInputModel {
    override xhImpl = true;

    override get commitOnChange() {
        return withDefault(this.componentProps.commitOnChange, false);
    }

    onChange = ev => {
        this.noteValueChange(ev.target.value);
    };

    onKeyDown = ev => {
        if (ev.key === 'Enter' && !ev.shiftKey) this.doCommit();
        this.componentProps.onKeyDown?.(ev);
    };

    override onFocus = ev => {
        if (this.componentProps.selectOnFocus) {
            ev.target.select();
        }
        this.noteFocused();
    };
}

const cmp = hoistCmp.factory<TextAreaInputModel>(({model, className, ...props}, ref) =>
    // The root takes the layout props and `style`, as other inputs do. The textarea draws the box
    // and fills the root. The default width comes from CSS, and the default height gives way to
    // `style`.
    div({
        className,
        style: {height: 100, ...getLayoutStyle(props)},
        ref,
        children: textarea({
            value: model.renderValue || '',

            autoFocus: props.autoFocus,
            disabled: props.disabled,
            ref: useComposedRefs(model.inputRef as Ref<HTMLTextAreaElement>, props.inputRef),
            placeholder: props.placeholder,
            spellCheck: withDefault(props.spellCheck, false),
            tabIndex: props.tabIndex,
            [TEST_ID]: props.testId,
            ...getPasswordManagerAttrs(props.enablePasswordManagers),
            ...props.domAttrs,
            id: props.id,
            className: 'xh-text-area__input',
            onBlur: model.onBlur,
            onChange: model.onChange,
            onFocus: model.onFocus,
            onKeyDown: model.onKeyDown
        })
    })
);
