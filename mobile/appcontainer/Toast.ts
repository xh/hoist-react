/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {ToastModel} from '@xh/hoist/appcontainer/ToastModel';
import {div, span} from '@xh/hoist/cmp/layout';
import {hoistCmp, uses} from '@xh/hoist/core';
import {Icon} from '@xh/hoist/icon';
import {button} from '@xh/hoist/cmp/button';
import {TEST_ID} from '@xh/hoist/utils/js';
import classNames from 'classnames';
import './Toast.scss';

/**
 * @internal
 */
export const toast = hoistCmp.factory({
    displayName: 'Toast',
    model: uses(ToastModel),

    render({model}) {
        const {icon, message, intent, actionButtonProps} = model;

        return div({
            className: classNames('xh-toast', intent ? `xh-toast--intent-${intent}` : null),
            [TEST_ID]: 'xh-toast',
            children: div({
                className: 'xh-toast__content',
                children: [
                    icon,
                    span(message),
                    actionButtonProps
                        ? button({
                              minimal: true,
                              ...actionButtonProps,
                              onClick: e => {
                                  actionButtonProps.onClick?.(e);
                                  model.dismiss();
                              }
                          })
                        : null,
                    button({
                        icon: Icon.cross(),
                        testId: 'xh-toast-dismiss-btn',
                        minimal: true,
                        onClick: () => model.dismiss()
                    })
                ]
            })
        });
    }
});
