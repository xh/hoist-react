/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {dialogLayer} from '@xh/hoist/cmp/dialog/impl/DialogLayer';
import {hoistCmp} from '@xh/hoist/core';
import type {DialogProps} from '../Dialog';

/** Renders a desktop dialog through the shared modal layer. */
export const dialogImpl = hoistCmp.factory<DialogProps>({
    displayName: 'DialogImpl',
    model: false,
    observer: false,

    render(props) {
        return dialogLayer({...props, block: 'xh-dialog'});
    }
});
