/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {checkbox, textInput} from '@xh/hoist/cmp/input';
import {MessageModel} from '@xh/hoist/appcontainer/MessageModel';
import {form} from '@xh/hoist/cmp/form';
import {div, filler} from '@xh/hoist/cmp/layout';
import {hoistCmp, uses} from '@xh/hoist/core';
import {button} from '@xh/hoist/cmp/button';
import {dialog} from '@xh/hoist/cmp/dialog';
import {formField} from '@xh/hoist/mobile/cmp/form';
import {panel} from '@xh/hoist/mobile/cmp/panel';
import {withDefault} from '@xh/hoist/utils/js';
import './Message.scss';

/**
 * Renders a modal dialog.
 * @internal
 */
export const message = hoistCmp.factory({
    displayName: 'Message',
    model: uses(MessageModel),

    render({model}) {
        const isOpen = model?.isOpen,
            {icon, title, message, formModel, confirmProps, cancelProps, cancelAlign} = model,
            buttons = [];

        if (!isOpen) return null;

        if (cancelProps) {
            buttons.push(button({testId: 'xh-message-cancel-btn', minimal: true, ...cancelProps}));
        }

        if (cancelProps || confirmProps) {
            if (cancelAlign === 'left') {
                buttons.push(filler());
            } else {
                buttons.unshift(filler());
            }
        }

        if (confirmProps) {
            // Merge in formModel.isValid here in render stage to get reactivity.
            buttons.push(
                formModel
                    ? button({
                          testId: 'xh-message-confirm-btn',
                          ...confirmProps,
                          disabled: !formModel.isValid
                      })
                    : button({testId: 'xh-message-confirm-btn', ...confirmProps})
            );
        }

        return dialog({
            isOpen,
            icon,
            title,
            className: 'xh-message',
            testId: 'xh-message',
            isCloseButtonShown: false,
            onClose: model.dismissable ? () => model.doEscape() : null,
            children: panel({
                scrollable: true,
                // Extra space above and below a short message. The sides stay aligned with the title.
                contentBoxProps: {padding: 'var(--xh-spacing-double) var(--xh-spacing)'},
                children: [
                    div({omit: !message, className: 'xh-message-content', children: message}),
                    inputCmp()
                ],
                bbar: buttons.length ? buttons : null
            })
        });
    }
});

const inputCmp = hoistCmp.factory<MessageModel>(({model}) => {
    const {formModel, input, extraConfirmLabel} = model;
    if (!formModel) return null;

    const children = [];
    if (formModel.getField('value')) {
        children.push(
            formField({
                field: 'value',
                testId: 'xh-message-value',
                children: withDefault(input.item, textInput())
            })
        );
    }
    if (formModel.getField('extraConfirm')) {
        children.push(
            formField({
                label: extraConfirmLabel,
                field: 'extraConfirm',
                testId: 'xh-message-extra-confirm',
                children: textInput()
            })
        );
    }
    if (formModel.getField('suppress')) {
        children.push(
            formField({
                label: model.suppressLabel,
                field: 'suppress',
                testId: 'xh-message-suppress',
                children: checkbox()
            })
        );
    }
    return form({
        fieldDefaults: {commitOnChange: true, minimal: true, label: null},
        children
    });
});
