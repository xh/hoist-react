/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {popoverImpl} from '@xh/hoist/cmp/popover/impl/PopoverImpl';
import {parseMenuItems} from '@xh/hoist/desktop/cmp/menu/impl/MenuItems';
import {isEmpty} from 'lodash';
import type {ReactElement} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {ContextMenu, type ContextMenuProps} from './ContextMenu';

/** Position on the page to open a context menu at, in client pixels. */
export interface ContextMenuOffset {
    left: number;
    top: number;
}

let root: Root = null,
    menuKey = 0;

/**
 * Show a context menu at the given point - by default the top-left of the page. Replaces any
 * context menu already showing. It closes on a click or right-click outside it, on Escape, or when
 * an item is chosen. A {@link contextMenu} with no visible item opens nothing.
 *
 * Use it to open a menu from code, such as on a click in a grid cell. To add a right-click menu to
 * a component, use {@link useContextMenu} or {@link PanelProps.contextMenu}.
 *
 * @param menu - the menu to show, typically a {@link contextMenu} element.
 * @param offset - the point to open the menu at, such as an event's `clientX` and `clientY`.
 */
export function showContextMenu(menu: ReactElement, offset?: ContextMenuOffset) {
    if (isEmptyContextMenu(menu)) return;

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

// ContextMenu renders null with no visible item, but the popover and its backdrop would still open.
function isEmptyContextMenu(menu: ReactElement): boolean {
    if (menu?.type !== ContextMenu) return false;
    const {menuItems, context} = menu.props as ContextMenuProps;
    return isEmpty(parseMenuItems(menuItems, {context}));
}
