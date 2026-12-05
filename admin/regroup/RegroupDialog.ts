/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {filler} from '@xh/hoist/cmp/layout';
import {hoistCmp, uses} from '@xh/hoist/core';
import {button} from '@xh/hoist/cmp/button';
import {select} from '@xh/hoist/cmp/input';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import {toolbar} from '@xh/hoist/desktop/cmp/toolbar';
import {Icon} from '@xh/hoist/icon';
import {dialog} from '@xh/hoist/cmp/dialog';

import {RegroupDialogModel} from './RegroupDialogModel';

export const regroupDialog = hoistCmp.factory({
    model: uses(RegroupDialogModel),

    render({model}) {
        const {isOpen} = model;
        if (!isOpen) return null;

        return dialog({
            title: 'Change Group',
            icon: Icon.folder(),
            style: {width: 300},
            isOpen: true,
            isCloseButtonShown: false,
            children: panel({
                contentBoxProps: {padding: true},
                children: select({
                    bind: 'groupName',
                    enableCreate: true,
                    options: model.options,
                    width: '100%'
                }),
                bbar: bbar()
            })
        });
    }
});

const bbar = hoistCmp.factory<RegroupDialogModel>(({model}) => {
    return toolbar(
        filler(),
        button({
            text: 'Cancel',
            onClick: () => model.close()
        }),
        button({
            text: 'Save Changes',
            icon: Icon.check(),
            intent: 'success',
            outlined: true,
            disabled: model.groupName == null,
            onClick: () => model.saveAsync()
        })
    );
});
