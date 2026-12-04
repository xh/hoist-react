/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {BaseDialogProps} from '@xh/hoist/cmp/dialog/Types';
import {dialogLayer} from '@xh/hoist/cmp/dialog/impl/DialogLayer';
import type {Side} from '@xh/hoist/core';
import {hoistCmp, XH} from '@xh/hoist/core';
import {reaction} from '@xh/hoist/mobx';
import {useEffect} from 'react';
import './Drawer.scss';

export interface DrawerProps extends BaseDialogProps {
    /** Edge of the window the drawer docks to. Default 'left'. */
    side?: Side;

    /**
     * Width for a left or right drawer, height for a top or bottom one - in pixels or as a CSS
     * length. Default 'min(320px, 85%)'.
     */
    size?: number | string;
}

/**
 * A modal panel docked to an edge of the window, such as a menu blade on the left or a form panel
 * on the right. It shows over the app with a backdrop, holds keyboard focus while open, and asks to
 * close on Escape, a click outside it, or a change of route.
 *
 * Works on desktop and mobile. Pass a `panel` or other content as its children - it fills the
 * drawer below the optional title bar.
 */
export const [Drawer, drawer] = hoistCmp.withFactory<DrawerProps>({
    displayName: 'Drawer',
    model: false,
    observer: false,

    render({side = 'left', size = 'min(320px, 85%)', style, ...rest}) {
        const {isOpen, onClose} = rest;

        // Close on a route change, such as from the browser's back button, so the app does not
        // navigate underneath an open drawer.
        useEffect(() => {
            if (!isOpen) return;
            return reaction(
                () => XH.routerState,
                () => onClose?.()
            );
        }, [isOpen, onClose]);

        const sizeStyle = side === 'left' || side === 'right' ? {width: size} : {height: size};

        return dialogLayer({
            ...rest,
            block: 'xh-drawer',
            overlayClassName: `xh-drawer--${side}`,
            style: {...sizeStyle, ...style}
        });
    }
});
