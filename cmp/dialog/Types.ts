/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {HoistProps, StyleProps, TestSupportProps} from '@xh/hoist/core';
import type {ReactElement, ReactNode, SyntheticEvent} from 'react';

/**
 * Props shared by Hoist's modal layers - the desktop `Dialog` and the `Drawer`. Each shows over the
 * app with a backdrop, holds keyboard focus while open, and closes on Escape or a click outside.
 *
 * This package holds only these shared types. Import `dialog` from `@xh/hoist/desktop/cmp/dialog`
 * or `@xh/hoist/mobile/cmp/dialog`, and `drawer` from `@xh/hoist/cmp/drawer`.
 */
export interface BaseDialogProps extends HoistProps, StyleProps, TestSupportProps {
    /** True to show the layer. */
    isOpen?: boolean;

    /** Called when the user asks to close the layer - by Escape, the close button or a click outside. */
    onClose?: (e?: SyntheticEvent | Event) => void;

    /** Title shown in a header bar. With no title, there is no header. */
    title?: ReactNode;

    /** Icon shown before the title. */
    icon?: ReactElement;

    /** False to omit the close button from the header. Default true. */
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
