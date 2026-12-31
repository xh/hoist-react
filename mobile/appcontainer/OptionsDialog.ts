/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {OptionsDialogModel} from '@xh/hoist/appcontainer/OptionsDialogModel';
import {form} from '@xh/hoist/cmp/form';
import {div, filler} from '@xh/hoist/cmp/layout';
import {hoistCmp, uses, XH} from '@xh/hoist/core';
import {Icon} from '@xh/hoist/icon';
import {button, restoreDefaultsButton} from '@xh/hoist/cmp/button';
import {formField} from '@xh/hoist/mobile/cmp/form';
import {mask} from '@xh/hoist/cmp/mask';
import './OptionsDialog.scss';
import {dialogPanel} from '@xh/hoist/mobile/cmp/panel';

/**
 * @internal
 */
export const optionsDialog = hoistCmp.factory({
    displayName: 'OptionsDialog',
    model: uses(OptionsDialogModel),

    render({model}) {
        const {hasOptions, isOpen, loadTask, formModel, reloadRequired} = model;
        if (!hasOptions || !isOpen) return null;

        return dialogPanel({
            title: `${XH.clientAppName} Options`,
            icon: Icon.options(),
            className: 'xh-options-dialog',
            testId: 'xh-options-dialog',
            isOpen: true,
            onClose: () => model.hide(),
            children: [
                mask({bind: loadTask, spinner: true}),
                form(
                    div({
                        className: 'xh-options-dialog__form',
                        children: [
                            ...model.options.map(option => {
                                return formField({field: option.name, ...option.formField});
                            }),
                            restoreDefaultsButton({
                                intent: 'danger',
                                minimal: false,
                                className: 'xh-options-dialog__restore-defaults-btn',
                                testId: 'xh-options-restore-defaults-btn'
                            })
                        ]
                    })
                )
            ],
            bbar: [
                filler(),
                button({
                    text: 'Cancel',
                    minimal: true,
                    testId: 'xh-options-cancel-btn',
                    onClick: () => model.hide()
                }),
                button({
                    text: 'Apply',
                    icon: reloadRequired ? Icon.refresh() : Icon.check(),
                    intent: 'primary',
                    outlined: true,
                    disabled: !formModel.isDirty,
                    testId: 'xh-options-save-btn',
                    onClick: () => model.saveAsync()
                })
            ]
        });
    }
});
