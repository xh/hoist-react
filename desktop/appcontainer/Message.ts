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
import {formField} from '@xh/hoist/desktop/cmp/form';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import {toolbar} from '@xh/hoist/desktop/cmp/toolbar';
import {dialog} from '@xh/hoist/cmp/dialog';
import {consumeEvent, withDefault} from '@xh/hoist/utils/js';
import classNames from 'classnames';
import './Message.scss';

/**
 * A preconfigured dialog component used to render modal messages.
 * @see XHClass.message()
 * @internal
 */
export const message = hoistCmp.factory({
    model: uses(MessageModel),
    className: 'xh-message',

    render({model, className, ...props}) {
        if (!model.isOpen) return null;

        return dialog({
            isOpen: true,
            isCloseButtonShown: false,
            title: model.title,
            icon: model.icon,
            className: classNames(className, model.className),
            testId: 'xh-message',
            onClose: () => model.doEscape(),
            ...props,
            children: panel({
                scrollable: true,
                // Extra space above and below a short message. The sides stay aligned with the title.
                contentBoxProps: {padding: 'var(--xh-spacing-double) var(--xh-spacing)'},
                children: [
                    div({
                        omit: !model.message,
                        className: 'xh-message-content',
                        children: model.message
                    }),
                    inputsCmp()
                ],
                bbar: bbar()
            })
        });
    }
});

const inputsCmp = hoistCmp.factory<MessageModel>(({model}) => {
    const {formModel, input, extraConfirmLabel} = model;
    if (!formModel) return null;

    const onKeyDown = (evt: KeyboardEvent) => {
        if (evt.key !== 'Enter') return;
        // Closing returns focus to the button that opened this message, which Enter would click.
        consumeEvent(evt);
        model.doConfirmAsync();
    };

    const children = [];
    if (formModel.getField('value')) {
        children.push(
            formField({
                field: 'value',
                label: null,
                testId: 'xh-message-value',
                children: withDefault(
                    input.item,
                    textInput({
                        autoFocus: true,
                        selectOnFocus: true,
                        onKeyDown
                    })
                )
            })
        );
    }
    if (formModel.getField('extraConfirm')) {
        children.push(
            formField({
                label: extraConfirmLabel,
                field: 'extraConfirm',
                testId: 'xh-message-extra-confirm',
                children: textInput({
                    autoFocus: true,
                    selectOnFocus: true,
                    onKeyDown
                })
            })
        );
    }
    if (formModel.getField('suppress')) {
        children.push(
            formField({
                field: 'suppress',
                label: null,
                testId: 'xh-message-suppress',
                children: checkbox({label: model.suppressLabel})
            })
        );
    }
    return form({
        model: formModel,
        fieldDefaults: {commitOnChange: true, minimal: true},
        children
    });
});

const bbar = hoistCmp.factory<MessageModel>(({model}) => {
    const {confirmProps, cancelProps, cancelAlign, formModel} = model,
        ret = [];

    if (cancelProps) {
        ret.push(button({testId: 'xh-message-cancel-btn', ...cancelProps}));
    }

    if (cancelAlign === 'left') {
        ret.push(filler());
    } else {
        ret.unshift(filler());
    }

    if (confirmProps) {
        // Merge in formModel.isValid here in render stage to get reactivity.
        ret.push(
            formModel
                ? button({
                      testId: 'xh-message-confirm-btn',
                      ...confirmProps,
                      disabled: !formModel.isValid
                  })
                : button({testId: 'xh-message-confirm-btn', ...confirmProps})
        );
    }

    return toolbar(ret);
});
