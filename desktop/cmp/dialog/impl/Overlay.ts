/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {div} from '@xh/hoist/cmp/layout';
import {hoistCmp} from '@xh/hoist/core';
import {floatingPortal} from '@xh/hoist/kit/floating-ui';
import {usePortalContainer} from '@xh/hoist/utils/react';
import classNames from 'classnames';
import type {KeyboardEvent, MouseEvent, ReactElement, ReactNode} from 'react';
import {Children, cloneElement, isValidElement, useEffect, useRef} from 'react';
import '@xh/hoist/desktop/register';
import {useBodyScrollLock} from './BodyScrollLock';
import './Overlay.scss';

export interface OverlayProps {
    isOpen?: boolean;
    className?: string;
    /** The single element to show over the backdrop. */
    children?: ReactNode;
    /** False to omit the backdrop. Default true. */
    hasBackdrop?: boolean;
    /** True to focus the content when it opens. Default false. */
    autoFocus?: boolean;
    /** True to close via `onClose` when Escape is pressed. Default false. */
    canEscapeKeyClose?: boolean;
    onClose?: () => void;
    /** Called on a click anywhere in the overlay, including its backdrop. */
    onClick?: (e: MouseEvent) => void;
    /** False to render inline, filling the nearest positioned ancestor. Default true. */
    usePortal?: boolean;
}

/**
 * A layer over the page, or over its container when `usePortal` is false, with an optional
 * backdrop. Hoist's masks and empty-dashboard prompts show in it.
 * @internal
 */
export const overlay = hoistCmp.factory<OverlayProps>({
    displayName: 'Overlay',
    model: false,
    observer: false,

    render({
        autoFocus = false,
        canEscapeKeyClose = false,
        children,
        className,
        hasBackdrop = true,
        isOpen = false,
        onClick,
        onClose,
        usePortal = true
    }) {
        const contextContainer = usePortalContainer(),
            contentRef = useRef<HTMLElement>(null);

        useBodyScrollLock(isOpen && usePortal && hasBackdrop);

        useEffect(() => {
            if (isOpen && autoFocus) contentRef.current?.focus();
        }, [isOpen, autoFocus]);

        if (!isOpen) return null;

        const child = Children.toArray(children)[0],
            content = isValidElement(child)
                ? cloneElement(child as ReactElement<any>, {
                      ref: contentRef,
                      tabIndex: autoFocus ? 0 : undefined,
                      className: classNames(
                          (child as ReactElement<any>).props.className,
                          'xh-overlay__content'
                      )
                  })
                : child;

        const layer = div({
            className: classNames('xh-overlay', className, {
                'xh-overlay--inline': !usePortal
            }),
            'aria-live': 'polite',
            onClick,
            onKeyDown: (e: KeyboardEvent) => {
                if (e.key === 'Escape' && canEscapeKeyClose) {
                    e.stopPropagation();
                    onClose?.();
                }
            },
            children: [div({className: 'xh-overlay__backdrop', omit: !hasBackdrop}), content]
        });

        return usePortal
            ? floatingPortal({root: contextContainer ?? undefined, children: layer})
            : layer;
    }
});

/** Class for an overlay that scrolls its content. */
export const OVERLAY_SCROLL_CONTAINER = 'xh-overlay--scroll-container';
