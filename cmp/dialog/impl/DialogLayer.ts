/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {
    useFloating,
    useFloatingNodeId,
    useFloatingParentNodeId,
    useTransitionStatus
} from '@floating-ui/react';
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
import {getLayoutStyle, usePortalContainer} from '@xh/hoist/utils/react';
import classNames from 'classnames';
import type {CSSProperties, KeyboardEvent, MouseEvent} from 'react';
import {useEffect, useId, useInsertionEffect, useLayoutEffect, useRef} from 'react';
import type {DialogProps} from '../Dialog';
import {useBodyScrollLock} from './BodyScrollLock';
import {useKeyboardViewport} from './KeyboardViewport';

export interface DialogLayerProps extends DialogProps {
    /** BEM block for all markup, e.g. `xh-dialog` or `xh-drawer`. */
    block: string;

    /**
     * True to render within the parent element instead of in a portal, covering only that element.
     * An inline layer is not modal: the rest of the app stays usable, focus is not trapped and the
     * page can scroll. `enforceFocus`, `lazy` and `portalContainer` do not apply. Default false.
     */
    inline?: boolean;

    /** Extra classes for the `{block}__overlay` root, such as a modifier. */
    overlayClassName?: string;

    /**
     * Milliseconds to keep the layer mounted after it closes, for a CSS transition keyed to the
     * `data-status` attribute on its overlay. Default 0.
     */
    transitionDuration?: number;
}

/**
 * A layer closing in the current commit, and where it returns focus. A layer that opens in the same
 * commit - e.g. a dialog opened by a drawer's menu item that also closed the drawer - finds focus
 * on an element that is gone or going. It returns focus to the closing layer's target instead.
 */
let closing: {layerEl: HTMLElement; returnTarget: HTMLElement} = null;

function setClosing(layerEl: HTMLElement, returnTarget: HTMLElement) {
    closing = {layerEl, returnTarget};
    queueMicrotask(() => (closing = null));
}

/**
 * Where an opening layer returns focus, given the element focused as it opened. Called again once
 * the commit's DOM changes are done, as a layer earlier in the tree opens before a later one has
 * marked itself as closing.
 */
function resolveReturnTarget(focused: HTMLElement): HTMLElement {
    if (focused === document.body) focused = null;
    if (closing && (!focused || !focused.isConnected || closing.layerEl?.contains(focused))) {
        return closing.returnTarget;
    }
    return focused;
}

/**
 * The layer that the Dialog and the Drawer render through, modal unless `inline`. Joins Floating
 * UI's tree, so popovers opened within the layer count as inside it.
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
            icon,
            inline = false,
            isCloseButtonShown = props.onClose != null,
            isOpen = false,
            lazy = true,
            onClose,
            overlayClassName,
            shouldReturnFocusOnClose = true,
            testId,
            title,
            transitionDuration = 0
        } = props;

        const contextContainer = usePortalContainer(),
            // Floating UI renders nothing for a null root - pass undefined for `document.body`.
            portalContainer = props.portalContainer ?? contextContainer ?? undefined,
            modal = !inline && (props.enforceFocus ?? true),
            titleId = useId(),
            nodeId = useFloatingNodeId(),
            {context, refs} = useFloating({
                nodeId,
                open: isOpen,
                onOpenChange: o => !o && onClose?.()
            }),
            transition = useTransitionStatus(context, {duration: transitionDuration}),
            // Without a transition, mount and unmount with `isOpen`, in the same commit.
            isMounted = transitionDuration ? transition.isMounted : isOpen;

        useBodyScrollLock(isOpen && !inline);

        const keyboardViewport = useKeyboardViewport(isOpen && !inline),
            isKeyboardOpen = keyboardViewport != null;

        // The layer shrinks to fit above the keyboard, which can scroll the focused input out of view.
        useEffect(() => {
            const {activeElement} = document;
            if (isKeyboardOpen && refs.floating.current?.contains(activeElement)) {
                activeElement.scrollIntoView({block: 'nearest'});
            }
        }, [isKeyboardOpen, refs.floating]);

        // Floating UI records the focused element in a layout effect, after a child with `autoFocus`
        // has taken focus. Record it here instead, before any layout work, to return focus to it.
        const returnFocusRef = useRef<HTMLElement>(null);
        useInsertionEffect(() => {
            if (isOpen) {
                returnFocusRef.current = resolveReturnTarget(document.activeElement as HTMLElement);
            } else if (returnFocusRef.current && shouldReturnFocusOnClose) {
                setClosing(refs.floating.current, returnFocusRef.current);
            }
        }, [isOpen]);
        useLayoutEffect(() => {
            if (isOpen) returnFocusRef.current = resolveReturnTarget(returnFocusRef.current);
        }, [isOpen]);

        // The layer is the innermost one receiving the key, as any popover within it stops Escape
        // from propagating once it has closed itself.
        // A closing layer stays mounted for its transition, but no longer takes input.
        const onKeyDown = (e: KeyboardEvent) => {
            if (isOpen && e.key === 'Escape' && canEscapeKeyClose) {
                e.stopPropagation();
                e.preventDefault();
                onClose?.(e);
            }
        };

        const onBackdropMouseDown = (e: MouseEvent) => {
            if (isOpen && canOutsideClickClose) onClose?.(e);
        };

        let content = null;
        if (isMounted) {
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
                        minimal: true,
                        'aria-label': 'Close',
                        onClick: e => onClose?.(e)
                    })
                ]
            });

            const layerEl = div({
                ref: refs.setFloating,
                role: 'dialog',
                'aria-modal': modal,
                'aria-labelledby': title != null ? titleId : undefined,
                className: classNames(block, className),
                style: getLayoutStyle(props),
                tabIndex: -1,
                [TEST_ID]: testId,
                // A layer is not part of the toolbar or other container it is declared in, so its
                // content, header included, starts with no layout.
                children: layoutProvider({reset: true, children: [header, children]})
            });

            content = div({
                className: classNames(`${block}__overlay`, overlayClassName, {
                    [`${block}__overlay--keyboard-open`]: isKeyboardOpen
                }),
                style: isKeyboardOpen
                    ? ({
                          '--xh-dialog-viewport-top': `${keyboardViewport.top}px`,
                          '--xh-dialog-viewport-height': `${keyboardViewport.height}px`
                      } as CSSProperties)
                    : undefined,
                'data-status': transitionDuration ? transition.status : undefined,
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
                            // Disabled once closing, so focus returns as the close starts.
                            disabled: !isOpen,
                            modal,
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
            children: inline
                ? content
                : floatingPortal({
                      omit: !isMounted && lazy,
                      root: portalContainer,
                      children: content
                  })
        });
    }
});
