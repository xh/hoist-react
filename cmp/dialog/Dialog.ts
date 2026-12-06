/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {dialogLayer} from '@xh/hoist/cmp/dialog/impl/DialogLayer';
import type {HoistProps, LayoutProps, StyleProps, TestSupportProps} from '@xh/hoist/core';
import {hoistCmp} from '@xh/hoist/core';
import type {ReactElement, ReactNode, SyntheticEvent} from 'react';
import './Dialog.scss';

/**
 * Props for a Dialog. Layout props such as `width` and `height` size the dialog element.
 */
export interface DialogProps extends HoistProps, LayoutProps, StyleProps, TestSupportProps {
    /** True to show the layer. */
    isOpen?: boolean;

    /** Called when the user asks to close the layer - by Escape, the close button or a click outside. */
    onClose?: (e?: SyntheticEvent | Event) => void;

    /** Title shown in a header bar. With no title, there is no header. */
    title?: ReactNode;

    /** Icon shown before the title. */
    icon?: ReactElement;

    /** False to omit the close button from the header. Defaults to true when `onClose` is set. */
    isCloseButtonShown?: boolean;

    /** False to stay open on a click outside. Default true. */
    canOutsideClickClose?: boolean;

    /** False to stay open when Escape is pressed. Default true. */
    canEscapeKeyClose?: boolean;

    /** False to leave focus where it is on open. Default true. */
    autoFocus?: boolean;

    /** False to let keyboard focus leave the open layer. Default true. */
    enforceFocus?: boolean;

    /** False to leave focus in the layer's place when it closes. Default true. */
    shouldReturnFocusOnClose?: boolean;

    /**
     * False to create the layer's portal when first rendered, rather than first opened, and keep
     * it while closed - so popups opened within its content always stack above it.
     */
    lazy?: boolean;

    /** Element to render the layer in. Default `document.body`. */
    portalContainer?: HTMLElement;
}

/**
 * A modal dialog for desktop and mobile, shown over the app with a backdrop. While open it holds
 * keyboard focus, closes on Escape or a click outside it, and stops the page behind it from
 * scrolling.
 *
 * A dialog is 500px wide by default. Set `width` and the other layout props to size it. It is at
 * most the window height less its margins.
 *
 * A common pattern is to render a single `panel` as its content, with buttons in the panel's
 * `bbar`. The panel then shrinks to fit the dialog. Set `scrollable` on the panel when its content
 * can be tall.
 *
 * For alerts and confirmations, use `XH.message()` and `XH.confirm()` instead.
 */
export const [Dialog, dialog] = hoistCmp.withFactory<DialogProps>({
    displayName: 'Dialog',
    model: false,
    observer: false,

    render(props) {
        return dialogLayer({...props, block: 'xh-dialog'});
    }
});
