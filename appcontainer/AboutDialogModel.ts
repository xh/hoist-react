/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {span} from '@xh/hoist/cmp/layout';
import {propertyTable} from '@xh/hoist/cmp/propertytable';
import type {AboutDialogItem} from '@xh/hoist/core';
import {HoistModel, XH} from '@xh/hoist/core';
import {action, observable} from '@xh/hoist/mobx';
import {isOmitted} from '@xh/hoist/utils/impl';
import {copyToClipboard, warnIf} from '@xh/hoist/utils/js';
import {isNull, isNumber, isString} from 'lodash';
import type {ReactNode} from 'react';
import {Icon} from '../icon';

/**
 * @internal
 */
export class AboutDialogModel extends HoistModel {
    override xhImpl = true;
    override xhName = 'aboutDialogModel';

    @observable accessor isOpen: boolean = false;

    init() {
        this.addReaction({
            track: () => XH.routerState,
            run: () => this.hide()
        });

        const legacyConf = XH.getConf('xhAboutMenuConfigs', null);
        warnIf(
            !isNull(legacyConf),
            'Config xhAboutMenuConfigs is no longer supported. To customize your `AboutDialog`, see HoistAppModel.getAboutDialogItems()'
        );
    }

    @action
    show() {
        XH.track({category: 'Navigation', message: 'Opened About Dialog'});
        this.isOpen = true;
    }

    @action
    hide() {
        this.isOpen = false;
    }

    getTable() {
        return propertyTable({
            className: 'xh-about-dialog__table',
            columns: 1,
            labelAlign: 'right',
            dividers: true,
            entries: this.getItems().map(({label, value}) => ({
                label,
                value: this.copyableValue(value)
            }))
        });
    }

    getItems(): AboutDialogItem[] {
        return XH.appModel.getAboutDialogItems().filter(it => !isOmitted(it));
    }

    //------------------
    // Implementation
    //------------------
    /** Wrap a plain text value so a click copies it. Other content renders as given. */
    private copyableValue(value: ReactNode): ReactNode {
        if (!isString(value) && !isNumber(value)) return value;

        const text = value.toString();
        return span({
            className: 'xh-about-dialog__copyable',
            children: text,
            onClick: () => {
                copyToClipboard(text);
                XH.toast({icon: Icon.clipboard(), message: `Copied ${text} to clipboard`});
            }
        });
    }
}
