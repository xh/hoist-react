/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {div} from '@xh/hoist/cmp/layout';
import {hoistCmp} from '@xh/hoist/core';

/**
 * Padded content area of a dialog, below its header. A tall dialog scrolls its body and keeps its
 * title and buttons on screen. Put buttons in the `bbar` of a panel inside the dialog, or in a
 * toolbar as the dialog's last child.
 */
export const [DialogBody, dialogBody] = hoistCmp.withFactory({
    displayName: 'DialogBody',
    className: 'xh-dialog__body',
    observer: false,
    model: false,
    memo: false,

    render(props) {
        return div(props);
    }
});
