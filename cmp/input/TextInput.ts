/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {button} from '@xh/hoist/cmp/button';
import {div} from '@xh/hoist/cmp/layout';
import type {HoistProps, LayoutProps, StyleProps} from '@xh/hoist/core';
import {hoistCmp, XH} from '@xh/hoist/core';
import {Icon} from '@xh/hoist/icon';
import {getTestId, TEST_ID, withDefault} from '@xh/hoist/utils/js';
import {getLayoutProps, useComposedRefs} from '@xh/hoist/utils/react';
import type {Property} from 'csstype';
import {isEmpty, isUndefined, omitBy} from 'lodash';
import type {FocusEvent, KeyboardEventHandler, ReactElement, ReactNode, Ref} from 'react';
import {HoistInputModel, useHoistInputModel} from './HoistInputModel';
import type {HoistInputProps, PasswordManagerSupportProps} from './HoistInputProps';
import {getPasswordManagerAttrs} from './HoistInputProps';
import {inputGroup} from './impl/InputGroup';

export interface TextInputProps
    extends HoistProps, HoistInputProps, PasswordManagerSupportProps, LayoutProps, StyleProps {
    value?: string;

    /**
     *  HTML `autocapitalize` attribute to set on underlying <input> element.
     *
     *  Hoist does not specify a default value, deferring to the browser, but pass 'none' to disable
     *  for inputs where auto-capitalization is not desired or does not generally make sense.
     */
    autoCapitalize?: string;

    /**
     *  HTML `autocomplete` attribute to set on underlying <input> element.
     *
     *  Defaults to 'off' for fields of type text and 'new-password' for fields of type 'password'
     *  to defeat browser auto-completion, which is typically not desired in Hoist applications.
     *  Set to 'on' or a more specific autocomplete token to enable.
     *
     * @see https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#autofilling-form-controls%3A-the-autocomplete-attribute
     * @see https://developer.mozilla.org/en-US/docs/Web/Security/Securing_your_site/Turning_off_form_autocompletion
     */
    autoComplete?: string;

    /** True to focus the control on render. */
    autoFocus?: boolean;

    /** True to commit on every change/keystroke, default false. */
    commitOnChange?: boolean;

    /** True to show a "clear" button as the right element. default false */
    enableClear?: boolean;

    /** Ref handler that receives HTML <input> element backing this component. */
    inputRef?: Ref<HTMLInputElement>;

    /**
     * Element to display inline on the left side of the input, such as wider content than an
     * icon. Takes precedence over `leftIcon`.
     */
    leftElement?: ReactNode;

    /** Icon to display inline on the left side of the input. */
    leftIcon?: ReactElement;

    /** Callback for normalized keydown event. */
    onKeyDown?: (e: KeyboardEvent) => void;

    /** Text to display when control is empty. */
    placeholder?: string;

    /** Element to display inline on the right side of the input. */
    rightElement?: ReactNode;

    /** True to display with rounded caps. */
    round?: boolean;

    /** True to select contents when control receives focus. */
    selectOnFocus?: boolean;

    /** Alignment of entry text within control, default 'left'. */
    textAlign?: Property.TextAlign;

    /** True to allow browser spell check, default false. */
    spellCheck?: boolean;

    /**
     * True to trim leading/trailing whitespace from this input's value as committed to any bound
     * model and reported to `onChange` / `onCommit`. Default true, except for `password` type
     * inputs, where such whitespace can be intentional. A value that trims away to nothing commits
     * null, as per an input the user cleared.
     */
    trimWhitespace?: boolean;

    /** Underlying HTML <input> element type. */
    type?: 'text' | 'password' | 'search';
}

/**
 * A single-line text input with additional support for embedded icons/elements.
 *
 * Fills the width of its parent by default in mobile apps, and takes a 200px width on desktop.
 */
export const [TextInput, textInput] = hoistCmp.withFactory<TextInputProps>({
    displayName: 'TextInput',
    className: 'xh-text-input',
    render(props, ref) {
        return useHoistInputModel(cmp, props, ref, TextInputModel);
    }
});
(TextInput as any).hasLayoutSupport = true;

//-----------------------
// Implementation
//-----------------------
export class TextInputModel extends HoistInputModel {
    override xhImpl = true;

    override get commitOnChange() {
        return withDefault(this.componentProps.commitOnChange, false);
    }

    override get trimWhitespace() {
        const {trimWhitespace, type} = this.componentProps;
        // Passwords can legitimately carry leading/trailing whitespace - never trim by default.
        return withDefault(trimWhitespace, type !== 'password');
    }

    override toExternal(internal: string): string {
        // Normalize a value that trims away to nothing to null, as per an input the user cleared.
        return super.toExternal(internal) || null;
    }

    onChange = ev => {
        let {value} = ev.target;
        if (value === '') value = null;
        this.noteValueChange(value);
    };

    onKeyDown: KeyboardEventHandler = ev => {
        if (ev.key === 'Enter') this.doCommit();
        this.componentProps.onKeyDown?.(ev);
    };

    override onFocus = (ev: FocusEvent) => {
        const target = ev.target as HTMLElement;
        if (this.componentProps.selectOnFocus && target.nodeName === 'INPUT') {
            (target as HTMLInputElement).select();
        }
        this.noteFocused();
    };
}

const cmp = hoistCmp.factory<TextInputProps & {model: TextInputModel}>(
    ({model, className, ...props}, ref) => {
        const {width, flex, ...layoutProps} = getLayoutProps(props);

        const isClearable = !isEmpty(model.internalValue);

        return div({
            children: inputGroup({
                value: model.renderValue || '',

                autoCapitalize: props.autoCapitalize,
                autoComplete: withDefault(
                    props.autoComplete,
                    props.type === 'password' ? 'new-password' : 'off'
                ),
                autoFocus: props.autoFocus,
                disabled: props.disabled,
                inputRef: useComposedRefs(model.inputRef as Ref<HTMLInputElement>, props.inputRef),
                leftElement: props.leftElement as ReactElement,
                leftIcon: props.leftIcon,
                placeholder: props.placeholder,
                rightElement:
                    (props.rightElement as ReactElement) ||
                    (props.enableClear && !props.disabled && isClearable ? clearButton() : null),
                round: withDefault(props.round, false),
                spellCheck: withDefault(props.spellCheck, false),
                tabIndex: props.tabIndex,
                type: props.type,

                id: props.id,
                groupStyle: layoutProps,
                style: {textAlign: withDefault(props.textAlign, 'left')},
                [TEST_ID]: props.testId,
                ...getPasswordManagerAttrs(props.enablePasswordManagers),
                ...props.domAttrs,
                onChange: model.onChange,
                onKeyDown: model.onKeyDown
            }),

            className,
            // The root takes `style`, as other Hoist components do. An explicit `width` or `flex`
            // prop wins over it, and the default width applies when neither sets one.
            style: {
                width: XH.isMobileApp ? null : 200,
                ...props.style,
                ...omitBy({width, flex}, isUndefined)
            },

            onBlur: model.onBlur,
            onFocus: model.onFocus,
            ref
        });
    }
);

const clearButton = hoistCmp.factory<TextInputModel>(({model}) =>
    button({
        icon: Icon.cross(),
        tabIndex: -1,
        minimal: true,
        testId: getTestId(model.componentProps, 'clear-btn'),
        onClick: () => {
            model.noteValueChange(null);
            model.doCommit();
            model.focus();
        }
    })
);
