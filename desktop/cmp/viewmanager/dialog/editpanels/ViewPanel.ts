/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

import {textArea, textInput} from '@xh/hoist/cmp/input';
import {form} from '@xh/hoist/cmp/form';
import {div, filler, span, vframe, vspacer} from '@xh/hoist/cmp/layout';
import {hoistCmp, uses, XH} from '@xh/hoist/core';
import {formField} from '@xh/hoist/desktop/cmp/form';
import {select} from '@xh/hoist/desktop/cmp/input';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import {ViewPanelModel} from '@xh/hoist/desktop/cmp/viewmanager/dialog/editpanels/ViewPanelModel';
import {
    getVisibilityInfo,
    getVisibilityOptions
} from '@xh/hoist/desktop/cmp/viewmanager/dialog/Utils';
import {fmtDateTime} from '@xh/hoist/format';
import {formButtons} from './FormButtons';
import {groupField} from './GroupField';

/**
 * Form to edit or view details on a single saved view within the ViewManager manage dialog.
 */
export const viewPanel = hoistCmp.factory({
    model: uses(ViewPanelModel),
    render({model}) {
        const {view, parent, formModel} = model,
            {viewManagerModel} = parent;

        if (!view) return null;

        const {lastUpdated, lastUpdatedBy, isEditable} = view,
            visibility = formModel.values.visibility,
            visOptions = getVisibilityOptions(viewManagerModel),
            visInfo = getVisibilityInfo(viewManagerModel, visibility);

        return panel({
            children: form({
                fieldDefaults: {
                    commitOnChange: true,
                    minimal: true
                },
                children: vframe({
                    className: 'xh-view-manager__manage-dialog__form',
                    children: [
                        formField({
                            field: 'name',
                            children: textInput({enableClear: true})
                        }),
                        formField({
                            field: 'owner',
                            omit: isEditable
                        }),
                        groupField({model: model.groupFieldModel}),
                        formField({
                            field: 'description',
                            children: textArea({
                                selectOnFocus: true,
                                height: 70
                            }),
                            readonlyRenderer: v =>
                                v ||
                                span({children: 'None provided', className: 'xh-text-color-muted'})
                        }),
                        formField({
                            field: 'visibility',
                            omit: !isEditable || visOptions.length === 1,
                            children: select({options: visOptions, enableFilter: false}),
                            info: visInfo
                        }),
                        vspacer(),
                        formButtons({model}),
                        filler(),
                        div({
                            className: 'xh-view-manager__manage-dialog__metadata',
                            children: `Last Updated: ${fmtDateTime(lastUpdated)} by ${lastUpdatedBy === XH.getUsername() ? 'you' : lastUpdatedBy}`
                        })
                    ]
                })
            })
        });
    }
});
