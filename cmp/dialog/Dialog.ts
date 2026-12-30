/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {button} from '@xh/hoist/cmp/button';
import {dialogLayer} from '@xh/hoist/cmp/dialog/impl/DialogLayer';
import {div, fragment} from '@xh/hoist/cmp/layout';
import type {
    HoistModel,
    HoistProps,
    LayoutProps,
    StyleProps,
    TestSupportProps
} from '@xh/hoist/core';
import {hoistCmp, uses} from '@xh/hoist/core';
import {Icon} from '@xh/hoist/icon';
import classNames from 'classnames';
import {omit} from 'lodash';
import type {ReactElement, ReactNode, SyntheticEvent} from 'react';
import type {DialogResizeHandle} from './DialogModel';
import {DialogModel} from './DialogModel';
import './Dialog.scss';

/** Props for a Dialog, with its optional {@link DialogModel}. */
export interface DialogProps extends BaseDialogProps<DialogModel> {}

/**
 * Props shared by a Dialog and a Drawer. Layout props such as `width` and `height` size the layer
 * element.
 */
export interface BaseDialogProps<M extends HoistModel = HoistModel>
    extends HoistProps<M>, LayoutProps, StyleProps, TestSupportProps {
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
 * Pass a {@link DialogModel}, or its config as `modelConfig`, to let the user resize, move or
 * maximize the dialog, and to persist those choices.
 *
 * For alerts and confirmations, use `XH.message()` and `XH.confirm()` instead.
 */
export const [Dialog, dialog] = hoistCmp.withFactory<DialogProps>({
    displayName: 'Dialog',
    model: uses(DialogModel, {
        fromContext: false,
        publishMode: 'limited',
        createDefault: () => new DialogModel({xhImpl: true})
    }),

    render({model, className, children, ...props}) {
        const {resizable, draggable, maximizable, maximized, width, height, left, top} = model;
        if (!resizable && !draggable && !maximizable) {
            return dialogLayer({...props, className, children, block: 'xh-dialog'});
        }

        // Maximized drops the size and position set by props, by `style` and by the user. A dialog that
        // moves or resizes keeps no margin, and uses its own to place itself.
        const dropKeys = maximized ? SIZE_KEYS : draggable || resizable ? MARGIN_KEYS : [],
            layout = {...omit(props, dropKeys), style: omit(props.style, dropKeys)};
        if (!maximized) {
            Object.assign(
                layout,
                {width: width ?? props.width, height: height ?? props.height},
                // Auto margins on the far sides turn off centering, so the position is from the
                // window's left and top.
                left != null ? {left, marginLeft: 0, marginRight: 'auto'} : null,
                top != null ? {top, marginTop: 0, marginBottom: 'auto'} : null
            );
        }

        return dialogLayer({
            ...layout,
            block: 'xh-dialog',
            className: classNames(className, {
                'xh-dialog--draggable': draggable && !maximized,
                'xh-dialog--maximized': maximized
            }),
            layerRef: model.ref,
            // Shows the title bar, even with no title, for a dialog moved or maximized from it.
            headerProps:
                draggable || maximizable
                    ? {
                          onPointerDown: model.onHeaderPointerDown,
                          onPointerMove: model.onPointerMove,
                          onPointerUp: model.onPointerUp,
                          onLostPointerCapture: model.onPointerUp,
                          onDoubleClick: model.onHeaderDoubleClick
                      }
                    : null,
            headerItems: button({
                omit: !maximizable,
                className: 'xh-dialog__maximize-button',
                icon: maximized ? Icon.windowRestore() : Icon.windowMaximize(),
                minimal: true,
                'aria-label': maximized ? 'Restore' : 'Maximize',
                onClick: () => model.toggleMaximized()
            }),
            children: [
                children,
                // One child, even when omitted, so that maximizing does not remount the content.
                fragment({
                    omit: !resizable || maximized,
                    children: HANDLES.map(h => resizeHandle({key: h, handle: h}))
                })
            ]
        });
    }
});

//------------------------
// Implementation
//------------------------
const HANDLES: DialogResizeHandle[] = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'];

const MARGIN_KEYS = ['margin', 'marginTop', 'marginRight', 'marginBottom', 'marginLeft'];

/** Layout props that size or place a dialog, so do not apply while it is maximized. */
const SIZE_KEYS = [
    ...MARGIN_KEYS,
    'width',
    'minWidth',
    'maxWidth',
    'height',
    'minHeight',
    'maxHeight',
    'position',
    'top',
    'left'
];

interface ResizeHandleProps extends HoistProps<DialogModel> {
    handle: DialogResizeHandle;
}

const resizeHandle = hoistCmp.factory<ResizeHandleProps>({
    displayName: 'DialogResizeHandle',
    model: uses(DialogModel),
    observer: false,

    render({model, handle}) {
        return div({
            className: `xh-dialog__resize-handle xh-dialog__resize-handle--${handle}`,
            onPointerDown: e => model.onHandlePointerDown(e, handle),
            onDoubleClick: model.onHandleDoubleClick,
            onPointerMove: model.onPointerMove,
            onPointerUp: model.onPointerUp,
            onLostPointerCapture: model.onPointerUp
        });
    }
});
