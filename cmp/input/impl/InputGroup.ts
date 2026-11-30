/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {div, input, span} from '@xh/hoist/cmp/layout';
import {hoistCmp} from '@xh/hoist/core';
import {useComposedRefs} from '@xh/hoist/utils/react';
import classNames from 'classnames';
import type {
    CSSProperties,
    InputHTMLAttributes,
    MouseEvent,
    ReactElement,
    ReactNode,
    Ref
} from 'react';
import {useRef} from 'react';
import './InputGroup.scss';

export interface InputGroupProps extends InputHTMLAttributes<HTMLInputElement> {
    /**
     * Content in place of the native `<input>`, such as a read-only display. Give it the class
     * `xh-input-group__input` to lay it out as the input, and to show the focus ring on its focus.
     */
    children?: ReactNode;

    /** Ref to the native `<input>`. */
    inputRef?: Ref<HTMLInputElement>;

    /** Element inside the box, at its left - takes precedence over `leftIcon`. */
    leftElement?: ReactNode;

    /** Icon inside the box, at its left. */
    leftIcon?: ReactElement;

    /** Element inside the box, at its right - e.g. a clear button. */
    rightElement?: ReactNode;

    /** True for rounded ends. */
    round?: boolean;

    /** Class name for the box. */
    groupClassName?: string;

    /** Styles for the box, such as its layout. */
    groupStyle?: CSSProperties;

    /** Styles for the native `<input>`. */
    style?: CSSProperties;
}

const INTERACTIVE = 'button, a, input, select, textarea, [role=button], [tabindex]';

/**
 * The input box: a native text input, or custom content, with optional elements at either end.
 * The box, the elements and the input sit side by side in normal flow, so the text never runs
 * under an element.
 * @internal
 */
export const inputGroup = hoistCmp.factory<InputGroupProps>({
    displayName: 'InputGroup',
    model: false,
    observer: false,

    render(props) {
        const {
                children,
                disabled,
                groupClassName,
                groupStyle,
                inputRef,
                leftElement,
                leftIcon,
                readOnly,
                rightElement,
                round,
                ...inputProps
            } = props,
            ownRef = useRef<HTMLInputElement>(null),
            ref = useComposedRefs(ownRef, inputRef),
            left = leftElement ?? leftIcon;

        // A primary press on the box outside the input focuses the input, as a press on the input
        // would. Presses on interactive content at either edge keep their own behavior, as do
        // presses that bubble up from a portal, such as an edge element's popover.
        const onMouseDown = (e: MouseEvent<HTMLElement>) => {
            const inputEl = ownRef.current,
                target = e.target as HTMLElement;
            if (!inputEl || disabled || e.button !== 0 || target === inputEl) return;
            const interactive = target.closest(INTERACTIVE);
            if (!e.currentTarget.contains(target) || e.currentTarget.contains(interactive)) return;
            e.preventDefault();
            inputEl.focus();
        };

        return div({
            className: classNames('xh-input-group', groupClassName, {
                'xh-input-group--disabled': disabled,
                'xh-input-group--read-only': readOnly,
                'xh-input-group--round': round
            }),
            style: groupStyle,
            onMouseDown,
            children: [
                span({
                    omit: left == null,
                    className: 'xh-input-group__left-element',
                    children: left
                }),
                children ??
                    input({
                        type: 'text',
                        ...inputProps,
                        disabled,
                        readOnly,
                        'aria-disabled': disabled,
                        className: 'xh-input-group__input',
                        ref
                    }),
                span({
                    omit: rightElement == null,
                    className: 'xh-input-group__right-element',
                    children: rightElement
                })
            ]
        });
    }
});
