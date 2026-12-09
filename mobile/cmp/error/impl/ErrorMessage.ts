/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {hoistCmp} from '@xh/hoist/core';
import {div, p, vbox} from '@xh/hoist/cmp/layout';
import type {ErrorMessageProps} from '@xh/hoist/cmp/error';
import type {ButtonProps} from '@xh/hoist/cmp/button';
import {button} from '@xh/hoist/cmp/button';
import {Icon} from '@xh/hoist/icon';
import {isString} from 'lodash';
import {isValidElement} from 'react';
import '@xh/hoist/mobile/register';

/**
 * Mobile implementation of ErrorMessage.
 * @internal
 */
export const errorMessageImpl = hoistCmp.factory<
    Omit<ErrorMessageProps, 'error' | 'actionFn' | 'detailsFn'>
>({
    model: false,
    render({message, title, actionButtonProps, detailsButtonProps}) {
        // Stack action buttons vertically and full-width - idiomatic for mobile.
        const buttons = [];
        if (detailsButtonProps) buttons.push(detailsButton(detailsButtonProps as ButtonProps));
        if (actionButtonProps) buttons.push(actionButton(actionButtonProps as ButtonProps));
        const buttonBar = buttons.length ? vbox({gap: true, children: buttons}) : null;

        return div({
            className: 'xh-error-message__inner',
            children: [titleCmp({title}), messageCmp({message}), buttonBar]
        });
    }
});

const titleCmp = hoistCmp.factory(({title}) => {
    if (isValidElement(title)) return title;
    if (isString(title)) return div({className: 'xh-error-message__title', children: title});
    return null;
});

const messageCmp = hoistCmp.factory(({message}) => {
    if (isValidElement(message)) return message;
    if (isString(message)) return p(message);
    return null;
});

const actionButton = hoistCmp.factory<ButtonProps>({
    model: false,
    render: props =>
        button({
            text: 'Retry',
            icon: Icon.refresh(),
            ...props
        })
});

const detailsButton = hoistCmp.factory<ButtonProps>({
    model: false,
    render: props =>
        button({
            text: 'Show Details',
            icon: Icon.detail(),
            ...props
        })
});
