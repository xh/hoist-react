/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {dialog} from '@xh/hoist/cmp/dialog';
import {hoistCmp} from '@xh/hoist/core';
import '@xh/hoist/mobile/register';
import './DialogPanel.scss';
import type {PanelProps} from './Panel';
import {panel} from './Panel';

export interface DialogPanelProps extends PanelProps {
    /** Is the dialog panel shown.  */
    isOpen?: boolean;

    /**
     * Called when the user presses the browser's Back button or makes its swipe gesture. Without it,
     * Back does nothing while the dialog panel is open. Close buttons are up to the app, typically
     * in the `bbar`.
     */
    onClose?: () => void;
}

/**
 * Wraps a Panel in a fullscreen floating Dialog.
 *
 * These views do not participate in navigation or routing, and are used for showing fullscreen
 * views outside of the Navigator / TabContainer context.
 */
export const [DialogPanel, dialogPanel] = hoistCmp.withFactory<DialogPanelProps>({
    displayName: 'DialogPanel',
    className: 'xh-dialog-panel',
    memo: false,
    model: false,
    observer: false,

    render({className, isOpen, onClose, children, ...rest}) {
        return dialog({
            isOpen,
            onClose,
            className,
            canOutsideClickClose: false,
            canEscapeKeyClose: false,
            isCloseButtonShown: false,
            children: panel({children, ...rest})
        });
    }
});
