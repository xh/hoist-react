/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {textArea} from '@xh/hoist/cmp/input';
import {ExceptionDialogModel} from '@xh/hoist/appcontainer/ExceptionDialogModel';
import {filler, pre, table, tbody, td, th, tr} from '@xh/hoist/cmp/layout';
import {hoistCmp, uses, XH} from '@xh/hoist/core';
import {required} from '@xh/hoist/data';
import {Icon} from '@xh/hoist/icon';
import {button} from '@xh/hoist/cmp/button';
import {dialog, dialogBody} from '@xh/hoist/cmp/dialog';
import {toolbar} from '@xh/hoist/mobile/cmp/toolbar';
import {dismissButton} from './ExceptionDialog';

/**
 * Sub-dialog for displaying exception details.  Includes affordances for submitting an
 * error report to the server.
 * @internal
 */
export const exceptionDialogDetails = hoistCmp.factory({
    model: uses(ExceptionDialogModel),

    render({model}) {
        const {detailsIsOpen, exception, options} = model,
            {requireReload} = options,
            row = (label, data) =>
                tr(th({children: `${label}:`, style: {textAlign: 'left'}}), td(data));

        if (!detailsIsOpen || !exception) return null;

        const errorStr = XH.exceptionHandler.stringifyErrorSafely(exception);
        const header = table(
            tbody(
                row('Name', exception.name),
                row('Message', exception.msg || exception.message || 'N/A'),
                row('App Version', XH.appVersion),
                exception.traceId ? row('Trace ID', exception.traceId) : null
            )
        );

        return dialog({
            title: 'Error Details',
            className: 'xh-exception-dialog-details',
            icon: Icon.search(),
            isOpen: true,
            isCloseButtonShown: !requireReload,
            onClose: !requireReload ? () => model.close() : null,
            children: [
                dialogBody(header, pre(errorStr)),
                toolbar(
                    button({
                        icon: Icon.envelope(),
                        text: 'Send Message',
                        testId: 'xh-exception-details-send-btn',
                        onClick: () => {
                            XH.prompt<string>({
                                title: 'Send Message',
                                message: null,
                                input: {
                                    item: textArea({
                                        placeholder: 'Add message here...',
                                        commitOnChange: true
                                    }),
                                    rules: [required]
                                },
                                confirmProps: {icon: Icon.envelope(), text: 'Send'}
                            }).then(userMessage => {
                                if (userMessage) {
                                    model.userMessage = userMessage;
                                    model.sendReportAsync();
                                }
                            });
                        }
                    }),
                    filler(),
                    dismissButton()
                )
            ]
        });
    }
});
