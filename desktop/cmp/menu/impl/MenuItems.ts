/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {
    type ElementSpec,
    isMenuHeading,
    isMenuItem,
    type MenuContext,
    type MenuItemLike
} from '@xh/hoist/core';
import {wait} from '@xh/hoist/promise';
import {filterConsecutiveMenuSeparators} from '@xh/hoist/utils/impl';
import {TEST_ID} from '@xh/hoist/utils/js';
import {
    filterMenuHeadings,
    isVisibleMenuEntry,
    resolveMenuHeading
} from '@xh/hoist/cmp/menu/impl/Menus';
import {clone, isEmpty} from 'lodash';
import type {ReactNode} from 'react';
import {menuDivider, menuItem, type MenuItemElementProps} from './MenuImpl';

export interface ParseMenuItemsOptions {
    /** Contextual data passed to each item's `prepareFn` and `actionFn`. */
    context?: MenuContext;

    /** Props for the popover that hosts a submenu, merged over the Hoist defaults. */
    submenuPopoverProps?: MenuItemElementProps['popoverProps'];
}

/**
 * Parse MenuItem configs into menu item elements.
 *
 * The {@link Menu} and {@link ContextMenu} components share this function. Note that Hoist does
 * not apply it to every menu-like component. See https://github.com/xh/hoist-react/issues/2400 for
 * the remaining standardization work.
 *
 * @internal
 */
export function parseMenuItems(
    items: MenuItemLike[],
    opts: ParseMenuItemsOptions = {}
): ReactNode[] {
    const {context, submenuPopoverProps} = opts;
    // Close once the pointer leaves the submenu's path. Its safe polygon covers a diagonal move.
    const popoverProps = {
        hoverCloseDelay: 0,
        openOnTargetFocus: false,
        ...submenuPopoverProps
    };

    items = items.map(item => {
        if (isMenuHeading(item)) return resolveMenuHeading(item, context);
        if (!isMenuItem(item)) return item;

        item = clone(item);
        item.items = clone(item.items);
        item.prepareFn?.(item, context);
        return item;
    });

    return items
        .filter(isVisibleMenuEntry)
        .filter(filterMenuHeadings(isMenuHeading))
        .filter(filterConsecutiveMenuSeparators())
        .map(item => {
            // Process dividers and headings
            if (item === '-') return menuDivider();
            if (isMenuHeading(item)) {
                return menuDivider({title: item.heading, className: item.className});
            }
            if (!isMenuItem(item)) return item;

            const {actionFn} = item;

            // Create menuItem from config
            const cfg: ElementSpec<MenuItemElementProps> = {
                text: item.text,
                icon: item.icon,
                intent: item.intent,
                className: item.className,
                onClick: actionFn ? e => wait().then(() => actionFn(e, context)) : null, // do async to allow menu to close
                onMouseEnter: item.onMouseEnter,
                onMouseLeave: item.onMouseLeave,
                href: item.href,
                target: item.target,
                disabled: item.disabled,
                active: item.active,
                rightElement: item.rightElement,
                shouldDismissPopover: !item.keepMenuOpen,
                [TEST_ID]: item.testId
            };

            // Recursively parse any submenus
            if (!isEmpty(item.items)) {
                cfg.children = parseMenuItems(item.items, opts);
                cfg.popoverProps = popoverProps;
            }

            return menuItem(cfg);
        });
}
