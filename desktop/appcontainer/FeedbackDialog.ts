/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {textArea} from '@xh/hoist/cmp/input';
import {FeedbackDialogModel} from '@xh/hoist/appcontainer/FeedbackDialogModel';
import {filler} from '@xh/hoist/cmp/layout';
import {hoistCmp, uses, XH} from '@xh/hoist/core';
import {button} from '@xh/hoist/cmp/button';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import {dialog} from '@xh/hoist/cmp/dialog';

/**
 * A simple dialog component to collect user feedback from directly within the application.
 * @internal
 */
export const feedbackDialog = hoistCmp.factory({
    displayName: 'FeedbackDialog',
    model: uses(FeedbackDialogModel),

    render({model}) {
        if (!model.isOpen) return null;

        return dialog({
            title: `${XH.clientAppName} Feedback`,
            style: {width: 450},
            isOpen: true,
            onClose: () => model.hide(),
            canOutsideClickClose: false,
            children: panel({
                children: textArea({
                    placeholder: 'Please enter your comments...',
                    autoFocus: true,
                    height: 250,
                    commitOnChange: true,
                    bind: 'message',
                    testId: 'xh-feedback-message'
                }),
                bbar: [
                    filler(),
                    button({
                        text: 'Cancel',
                        testId: 'xh-feedback-cancel-btn',
                        onClick: () => model.hide()
                    }),
                    button({
                        text: 'Send Feedback',
                        intent: 'success',
                        outlined: true,
                        disabled: !model.message,
                        testId: 'xh-feedback-send-btn',
                        onClick: () => model.submitAsync()
                    })
                ]
            })
        });
    }
});
