/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {textarea} from '@xh/hoist/cmp/layout';
import type {HoistProps, LayoutProps, StyleProps} from '@xh/hoist/core';
import {hoistCmp} from '@xh/hoist/core';
import {TEST_ID, withDefault} from '@xh/hoist/utils/js';
import {getLayoutProps, useComposedRefs} from '@xh/hoist/utils/react';
import {isUndefined, omitBy} from 'lodash';
import type {Ref} from 'react';
import {HoistInputModel, useHoistInputModel} from './HoistInputModel';
import type {HoistInputProps, PasswordManagerSupportProps} from './HoistInputProps';
import {getPasswordManagerAttrs} from './HoistInputProps';
import './TextArea.scss';

export interface TextAreaProps
    extends HoistProps, HoistInputProps, PasswordManagerSupportProps, LayoutProps, StyleProps {
    value?: string;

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
 * Fills the width of its parent by default, or takes `--xh-input-row-width` in a toolbar or panel
 * header. Its height defaults to 100px.
 */
export const [TextArea, textArea] = hoistCmp.withFactory<TextAreaProps>({
    displayName: 'TextArea',
    className: 'xh-text-area',
    render(props, ref) {
        return useHoistInputModel(cmp, props, ref, TextAreaInputModel);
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

// Note: we don't use the `ref` here, but the presence of a second argument is required.
const cmp = hoistCmp.factory<TextAreaInputModel>(({model, className, ...props}, ref) => {
    const {height, ...layoutProps} = getLayoutProps(props);

    return textarea({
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
        className,
        // The default width comes from CSS.
        style: {
            ...props.style,
            ...omitBy(layoutProps, isUndefined),
            height: withDefault(height, 100)
        },
        onBlur: model.onBlur,
        onChange: model.onChange,
        onFocus: model.onFocus,
        onKeyDown: model.onKeyDown
    });
});
