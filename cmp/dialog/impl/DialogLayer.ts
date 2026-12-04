/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {useFloating, useFloatingNodeId, useFloatingParentNodeId} from '@floating-ui/react';
import {button} from '@xh/hoist/cmp/button';
import {div, h2} from '@xh/hoist/cmp/layout';
import {hoistCmp} from '@xh/hoist/core';
import {layoutProvider} from '@xh/hoist/core/impl/LayoutContext';
import {Icon} from '@xh/hoist/icon';
import {
    floatingFocusManager,
    floatingNode,
    floatingPortal,
    floatingTree
} from '@xh/hoist/kit/floating-ui';
import {TEST_ID} from '@xh/hoist/utils/js';
import {usePortalContainer} from '@xh/hoist/utils/react';
import classNames from 'classnames';
import type {KeyboardEvent, MouseEvent} from 'react';
import {useId, useInsertionEffect, useRef} from 'react';
import type {BaseDialogProps} from '../Types';
import {useBodyScrollLock} from './BodyScrollLock';

export interface DialogLayerProps extends BaseDialogProps {
    /** BEM block for all markup, e.g. `xh-dialog` or `xh-drawer`. */
    block: string;

    /** Extra classes for the `{block}__overlay` root, such as a modifier. */
    overlayClassName?: string;
}

/**
 * Where a layer closing in the current commit returns focus. A layer that opens in the same commit
 * finds the element that had focus already removed - e.g. a drawer's menu item that closed the
 * drawer and opened a dialog - and returns focus here instead when it closes.
 */
let closingReturnTarget: HTMLElement = null;

function setClosingReturnTarget(el: HTMLElement) {
    closingReturnTarget = el;
    queueMicrotask(() => (closingReturnTarget = null));
}

/**
 * The modal layer that the desktop Dialog and the Drawer render through. Joins Floating UI's tree,
 * so popovers opened within the layer count as inside it.
 * @internal
 */
export const dialogLayer = hoistCmp.factory<DialogLayerProps>({
    displayName: 'DialogLayer',
    model: false,
    observer: false,

    render(props) {
        const parentId = useFloatingParentNodeId(),
            impl = dialogLayerInner(props);
        return parentId == null ? floatingTree(impl) : impl;
    }
});

const dialogLayerInner = hoistCmp.factory<DialogLayerProps>({
    displayName: 'DialogLayerInner',
    model: false,
    observer: false,

    render(props) {
        const {
            autoFocus = true,
            block,
            canEscapeKeyClose = true,
            canOutsideClickClose = true,
            children,
            className,
            enforceFocus = true,
            icon,
            isCloseButtonShown = true,
            isOpen = false,
            lazy = true,
            onClose,
            overlayClassName,
            shouldReturnFocusOnClose = true,
            style,
            testId,
            title
        } = props;

        const contextContainer = usePortalContainer(),
            // Floating UI renders nothing for a null root - pass undefined for `document.body`.
            portalContainer = props.portalContainer ?? contextContainer ?? undefined,
            titleId = useId(),
            nodeId = useFloatingNodeId(),
            {context, refs} = useFloating({
                nodeId,
                open: isOpen,
                onOpenChange: o => !o && onClose?.()
            });

        useBodyScrollLock(isOpen);

        // Floating UI records the focused element in a layout effect, after a child with `autoFocus`
        // has taken focus. Record it here instead, before any layout work, to return focus to it.
        const returnFocusRef = useRef<HTMLElement>(null);
        useInsertionEffect(() => {
            if (isOpen) {
                const {activeElement} = document;
                returnFocusRef.current =
                    activeElement === document.body
                        ? closingReturnTarget
                        : (activeElement as HTMLElement);
            } else if (returnFocusRef.current && shouldReturnFocusOnClose) {
                setClosingReturnTarget(returnFocusRef.current);
            }
        }, [isOpen]);

        // The layer is the innermost one receiving the key, as any popover within it stops Escape
        // from propagating once it has closed itself.
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && canEscapeKeyClose) {
                e.stopPropagation();
                e.preventDefault();
                onClose?.(e);
            }
        };

        const onBackdropMouseDown = (e: MouseEvent) => {
            if (canOutsideClickClose) onClose?.(e);
        };

        let content = null;
        if (isOpen) {
            const header = div({
                omit: title == null,
                className: `${block}__header`,
                children: [
                    icon ?? null,
                    h2({id: titleId, className: `${block}__title`, children: title}),
                    button({
                        omit: !isCloseButtonShown,
                        className: `${block}__close-button`,
                        icon: Icon.close(),
                        'aria-label': 'Close',
                        onClick: e => onClose?.(e)
                    })
                ]
            });

            const layerEl = div({
                ref: refs.setFloating,
                role: 'dialog',
                'aria-modal': enforceFocus,
                'aria-labelledby': title != null ? titleId : undefined,
                className: classNames(block, className),
                style,
                tabIndex: -1,
                [TEST_ID]: testId,
                // A layer is not part of the toolbar or other container it is declared in, so its
                // content, header included, starts with no layout.
                children: layoutProvider({reset: true, children: [header, children]})
            });

            content = div({
                className: classNames(`${block}__overlay`, overlayClassName),
                onKeyDown,
                children: [
                    div({
                        className: `${block}__backdrop`,
                        onMouseDown: onBackdropMouseDown
                    }),
                    div({
                        className: `${block}__container`,
                        children: floatingFocusManager({
                            context,
                            modal: enforceFocus,
                            initialFocus: autoFocus ? refs.floating : -1,
                            returnFocus: shouldReturnFocusOnClose ? returnFocusRef : false,
                            closeOnFocusOut: false,
                            children: layerEl
                        })
                    })
                ]
            });
        }

        return floatingNode({
            id: nodeId,
            // A lazy layer creates its portal when first opened. Otherwise it keeps an empty one.
            children: floatingPortal({
                omit: !isOpen && lazy,
                root: portalContainer,
                children: content
            })
        });
    }
});
