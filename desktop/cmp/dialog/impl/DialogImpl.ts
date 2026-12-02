/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {useFloating, useFloatingNodeId, useFloatingParentNodeId} from '@floating-ui/react';
import {hoistCmp} from '@xh/hoist/core';
import {button} from '@xh/hoist/cmp/button';
import {componentSizeProvider} from '@xh/hoist/core/impl/ComponentSizeContext';
import {div, h2} from '@xh/hoist/cmp/layout';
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
import type {DialogProps} from '../Dialog';
import {useBodyScrollLock} from './BodyScrollLock';

/** Joins dialogs to Floating UI's tree, so popovers opened within one count as inside it. */
export const dialogImpl = hoistCmp.factory<DialogProps>({
    displayName: 'DialogImpl',
    model: false,
    observer: false,

    render(props) {
        const parentId = useFloatingParentNodeId(),
            impl = dialogInner(props);
        return parentId == null ? floatingTree(impl) : impl;
    }
});

const dialogInner = hoistCmp.factory<DialogProps>({
    displayName: 'DialogInner',
    model: false,
    observer: false,

    render(props) {
        const {
            autoFocus = true,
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
            if (!isOpen) return;
            const {activeElement} = document;
            returnFocusRef.current =
                activeElement === document.body ? null : (activeElement as HTMLElement);
        }, [isOpen]);

        // The dialog is the innermost layer receiving the key, as any popover within it stops Escape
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
                className: 'xh-dialog__header',
                children: [
                    icon ?? null,
                    h2({id: titleId, className: 'xh-dialog__title', children: title}),
                    button({
                        omit: !isCloseButtonShown,
                        className: 'xh-dialog__close-button',
                        icon: Icon.close(),
                        'aria-label': 'Close',
                        onClick: e => onClose?.(e)
                    })
                ]
            });

            const dialogEl = div({
                ref: refs.setFloating,
                role: 'dialog',
                'aria-modal': enforceFocus,
                'aria-labelledby': title != null ? titleId : undefined,
                className: classNames('xh-dialog', className),
                style,
                tabIndex: -1,
                [TEST_ID]: testId,
                // Buttons and inputs in a dialog, its header included, keep their own size, not
                // that of a toolbar the dialog is declared in.
                children: componentSizeProvider({value: null, children: [header, children]})
            });

            content = div({
                className: 'xh-dialog__overlay',
                onKeyDown,
                children: [
                    div({
                        className: 'xh-dialog__backdrop',
                        onMouseDown: onBackdropMouseDown
                    }),
                    div({
                        className: 'xh-dialog__container',
                        children: floatingFocusManager({
                            context,
                            modal: enforceFocus,
                            initialFocus: autoFocus ? refs.floating : -1,
                            returnFocus: shouldReturnFocusOnClose ? returnFocusRef : false,
                            closeOnFocusOut: false,
                            children: dialogEl
                        })
                    })
                ]
            });
        }

        return floatingNode({
            id: nodeId,
            // A lazy dialog creates its portal when first opened. Otherwise it keeps an empty one.
            children: floatingPortal({
                omit: !isOpen && lazy,
                root: portalContainer,
                children: content
            })
        });
    }
});
