/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {BaseDialogProps} from '@xh/hoist/cmp/dialog';
import {dialogLayer} from '@xh/hoist/cmp/dialog/impl/DialogLayer';
import type {Side} from '@xh/hoist/core';
import {hoistCmp, XH} from '@xh/hoist/core';
import {reaction} from '@xh/hoist/mobx';
import classNames from 'classnames';
import {useEffect} from 'react';
import './Drawer.scss';

export interface DrawerProps extends BaseDialogProps {
    /** Edge of the window the drawer docks to. Default 'left'. */
    side?: Side;

    /**
     * Width for a left or right drawer, height for a top or bottom one - in pixels or as a CSS
     * length. Default 'min(320px, 85%)'. A `width` or `height` layout prop wins over it.
     */
    size?: number | string;

    /**
     * True to slide the drawer in from its side and fade in the backdrop, and reverse both on close.
     * Has no effect when the user prefers reduced motion. Default false.
     */
    animate?: boolean;

    /**
     * True to render within the parent element and cover only that element, as an inline mask
     * does, instead of the window. Place the drawer as a child of the panel or box it should cover.
     * An inline drawer is not modal: the rest of the app stays usable, and clicks there do not
     * close it. Default false.
     */
    inline?: boolean;
}

/**
 * A modal container docked to an edge of the window, such as a menu blade on the left or a form on
 * the right. It shows over the app with a backdrop, holds keyboard focus while open, and asks to
 * close on Escape, a click outside it, or a change of route.
 *
 * Set `inline` to cover only its parent element, such as a panel, instead of the window.
 *
 * Works on desktop and mobile. The drawer lays out its children in a column, below the optional
 * title bar. A common pattern is to render a single `panel` as its content, with buttons in the
 * panel's `bbar`. The panel then fills the space below the title bar.
 */
export const [Drawer, drawer] = hoistCmp.withFactory<DrawerProps>({
    displayName: 'Drawer',
    model: false,
    observer: false,

    render({animate, side, size, style, ...rest}) {
        const {isOpen, onClose} = rest;
        side ??= 'left';
        size ??= 'min(320px, 85%)';

        // Close on a route change, such as from the browser's back button, so the app does not
        // navigate underneath an open drawer.
        useEffect(() => {
            if (!isOpen) return;
            return reaction(
                () => XH.routerState,
                () => onClose?.()
            );
        }, [isOpen, onClose]);

        const animating = !!animate && !prefersReducedMotion(),
            sizeStyle = side === 'left' || side === 'right' ? {width: size} : {height: size};

        return dialogLayer({
            ...rest,
            block: 'xh-drawer',
            overlayClassName: classNames(`xh-drawer--${side}`, {
                'xh-drawer--animate': animating,
                'xh-drawer--inline': rest.inline
            }),
            style: {...sizeStyle, ...style},
            transitionDuration: animating ? TRANSITION_MS : 0
        });
    }
});

/** Length of the slide, matching the transition in Drawer.scss. */
const TRANSITION_MS = 200;

function prefersReducedMotion(): boolean {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
}
