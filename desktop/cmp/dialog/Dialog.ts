/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {BaseDialogProps} from '@xh/hoist/cmp/dialog/Types';
import {hoistCmp} from '@xh/hoist/core';
import '@xh/hoist/desktop/register';
import {dialogImpl} from './impl/DialogImpl';
import './Dialog.scss';

/** Props for the desktop Dialog. See `BaseDialogProps` for the members it shares with Drawer. */
export interface DialogProps extends BaseDialogProps {}

/**
 * A modal dialog, shown over the app with a backdrop. While open it holds keyboard focus, closes
 * on Escape or a click outside it, and stops the page behind it from scrolling.
 *
 * For alerts and confirmations, use `XH.message()` and `XH.confirm()` instead.
 */
export const [Dialog, dialog] = hoistCmp.withFactory<DialogProps>({
    displayName: 'Dialog',
    model: false,

    render(props) {
        return dialogImpl(props);
    }
});
