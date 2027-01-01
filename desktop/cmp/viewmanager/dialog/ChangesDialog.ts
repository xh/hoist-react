/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {button} from '@xh/hoist/cmp/button';
import {dialog} from '@xh/hoist/cmp/dialog';
import {filler} from '@xh/hoist/cmp/layout';
import {hoistCmp, uses} from '@xh/hoist/core';
import {jsonDiff} from '@xh/hoist/desktop/cmp/jsondiff';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import {Icon} from '@xh/hoist/icon';
import {getTestId} from '@xh/hoist/utils/js';
import {ChangesDialogModel} from './ChangesDialogModel';

/**
 * Default dialog used by ViewManager to show the unsaved changes to the current view.
 */
export const changesDialog = hoistCmp.factory<ChangesDialogModel>({
    displayName: 'ChangesDialog',
    className: 'xh-view-manager__changes-dialog',
    model: uses(ChangesDialogModel),

    render({model, className, testId}) {
        if (!model.isOpen) return null;

        const {parent, jsonDiffModel, dialogModel} = model;
        return dialog({
            model: dialogModel,
            title: `Unsaved changes to ${parent.view.typedName}`,
            icon: Icon.diff(),
            className,
            isOpen: true,
            width: 900,
            height: 600,
            minWidth: 500,
            minHeight: 300,
            onClose: () => model.close(),
            children: panel({
                testId,
                children: jsonDiff({model: jsonDiffModel}),
                bbar: [
                    filler(),
                    button({
                        text: 'Close',
                        testId: getTestId(testId, 'close-btn'),
                        onClick: () => model.close()
                    })
                ]
            })
        });
    }
});
