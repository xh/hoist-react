/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {popoverImpl} from '@xh/hoist/cmp/popover/impl/PopoverImpl';
import type {ReactElement} from 'react';
import {createRoot, type Root} from 'react-dom/client';

/** Position on the page to open a context menu at, in client pixels. */
export interface ContextMenuOffset {
    left: number;
    top: number;
}

let root: Root = null,
    menuKey = 0;

/**
 * Show a context menu at a point on the page, from an event handler. Replaces any context menu
 * already showing. The menu closes on a click or right-click outside it, on Escape, or when an
 * item is chosen.
 *
 * For a right-click menu on a component, prefer {@link useContextMenu} or
 * {@link PanelProps.contextMenu}, which call this. Call it directly where they do not fit, such as
 * to open a menu from a button click, or from a handler that must decide whether to take the event.
 *
 * @param menu - the menu to show, typically a {@link ContextMenu} built with `contextMenu()`.
 * @param offset - where to open the menu, typically the `clientX` and `clientY` of the event that
 *      asked for it. Defaults to the top-left of the page.
 */
export function showContextMenu(menu: ReactElement, offset?: ContextMenuOffset) {
    if (!root) {
        const container = document.createElement('div');
        container.className = 'xh-context-menu-root';
        document.body.appendChild(container);
        root = createRoot(container);
    }

    const close = () => root.render(null);

    root.render(
        popoverImpl({
            // A new key for each menu, so it opens with fresh state.
            key: ++menuKey,
            isOpen: true,
            onInteraction: open => !open && close(),
            anchorPoint: {left: offset?.left ?? 0, top: offset?.top ?? 0},
            position: 'right-top',
            minimal: true,
            hasBackdrop: true,
            backdropProps: {
                className: 'xh-context-menu__backdrop',
                // A right-click outside the menu closes it, without the browser's own menu.
                onContextMenu: e => {
                    e.preventDefault();
                    close();
                }
            },
            popoverClassName: 'xh-context-menu',
            content: menu
        })
    );
}
