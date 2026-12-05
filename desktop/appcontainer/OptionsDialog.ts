/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {OptionsDialogModel} from '@xh/hoist/appcontainer/OptionsDialogModel';
import {form} from '@xh/hoist/cmp/form';
import {filler} from '@xh/hoist/cmp/layout';
import {hoistCmp, uses, XH} from '@xh/hoist/core';
import {button, restoreDefaultsButton} from '@xh/hoist/cmp/button';
import {formField} from '@xh/hoist/desktop/cmp/form';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import {Icon} from '@xh/hoist/icon';
import {dialog, dialogBody} from '@xh/hoist/desktop/cmp/dialog';
import './OptionsDialog.scss';

/**
 * Dialog to provide a built-in editor for app-wide user preferences, as specified by
 * the `HoistAppModel.getAppOptions()` template method.
 *
 * @internal
 */
export const optionsDialog = hoistCmp.factory({
    displayName: 'OptionsDialog',
    model: uses(OptionsDialogModel),
    className: 'xh-options-dialog',

    render({model, className}) {
        if (!model.hasOptions || !model.isOpen) return null;

        const {reloadRequired, formModel, loadTask} = model;

        return dialog({
            title: `${XH.clientAppName} Options`,
            icon: Icon.options(),
            className,
            isOpen: true,
            onClose: () => model.hide(),
            canOutsideClickClose: false,
            children: [
                panel({
                    mask: loadTask,
                    children: dialogBody(
                        form({
                            model: formModel,
                            fieldDefaults: {minimal: true, labelSide: 'left'},
                            children: model.options.map(option => {
                                return formField({field: option.name, ...option.formField});
                            })
                        })
                    ),
                    bbar: [
                        restoreDefaultsButton({testId: 'xh-options-restore-defaults-btn'}),
                        filler(),
                        button({
                            text: 'Cancel',
                            testId: 'xh-options-cancel-btn',
                            onClick: () => model.hide()
                        }),
                        button({
                            disabled: !formModel.isDirty,
                            text: reloadRequired ? 'Save & Reload' : 'Save',
                            icon: reloadRequired ? Icon.refresh() : Icon.check(),
                            intent: 'success',
                            outlined: true,
                            testId: 'xh-options-save-btn',
                            onClick: () => model.saveAsync()
                        })
                    ]
                })
            ]
        });
    }
});
