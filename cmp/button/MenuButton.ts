/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {swallowContextMenu} from '@xh/hoist/cmp/menu/impl/Menus';
import type {PopoverPosition, PopoverProps} from '@xh/hoist/cmp/popover';
import {popover} from '@xh/hoist/cmp/popover';
import {
    hoistCmp,
    HoistModel,
    type MenuContext,
    type MenuItemLike,
    type Thunkable,
    useLocalModel,
    XH
} from '@xh/hoist/core';
import {menuImpl as desktopMenuImpl} from '@xh/hoist/dynamics/desktop';
import {menuImpl as mobileMenuImpl} from '@xh/hoist/dynamics/mobile';
import {Icon} from '@xh/hoist/icon';
import {bindable, bindableRef} from '@xh/hoist/mobx';
import {executeIfFunction, getTestId} from '@xh/hoist/utils/js';
import {isFunction} from 'lodash';
import type {ButtonProps} from './Button';
import {button} from './Button';

export interface MenuButtonProps extends ButtonProps {
    /**
     * Items to display, or a function producing them from the menu's context. As with a
     * `ContextMenuSpec`, a function is called each time the menu opens.
     */
    menuItems?: MenuItemLike[] | ((context: MenuContext) => MenuItemLike[]);

    /**
     * Contextual data passed to each item's `actionFn` and `prepareFn`, or a function producing
     * it each time the menu opens.
     */
    context?: Thunkable<MenuContext>;

    /** CSS class name for the menu element. */
    menuClassName?: string;

    /**
     * Position of the menu relative to the button. Default 'bottom-left' on desktop, 'auto' on
     * mobile.
     */
    menuPosition?: PopoverPosition;

    /** Options for the popover that holds the menu. */
    popoverProps?: Partial<PopoverProps>;
}

/**
 * Button preconfigured as the trigger for a dropdown menu. Desktop and mobile.
 *
 * It takes the same {@link MenuItemLike} entries as a desktop {@link Menu} - item configs, `'-'`
 * separators, and {@link MenuHeading} entries. It also takes Button props directly, for its own
 * display. A `testId` lands on the button, and the open menu gets `${testId}-menu`.
 *
 * To title the whole menu, start it with a {@link MenuHeading}.
 *
 * For a primary action joined to a menu of related actions, use {@link SplitButton}. For the
 * app-level menu in the header, use `AppMenuButton`. For a right-click menu on desktop, use
 * {@link useContextMenu} or {@link PanelProps.contextMenu}.
 */
export const [MenuButton, menuButton] = hoistCmp.withFactory<MenuButtonProps>({
    displayName: 'MenuButton',
    model: false,
    className: 'xh-menu-button',

    render({
        className,
        menuItems,
        context,
        menuClassName,
        menuPosition,
        popoverProps,
        icon = Icon.menu(),
        disabled,
        testId,
        ...rest
    }) {
        const impl = useLocalModel(MenuButtonLocalModel),
            isMobile = XH.isMobileApp,
            menuImpl = isMobile ? mobileMenuImpl : desktopMenuImpl;

        return popover({
            isOpen: impl.isOpen,
            onInteraction: nextOpenState => impl.setOpen(nextOpenState, menuItems, context),
            disabled,
            position: menuPosition ?? (isMobile ? 'auto' : 'bottom-left'),
            minimal: true,
            // Leave a small gap, so the menu's border does not run into the button's.
            offset: {mainAxis: 2},
            backdrop: isMobile,
            content: menuImpl({
                menuItems: isFunction(menuItems) ? impl.menuItems : menuItems,
                context: isFunction(context) ? impl.context : context,
                className: menuClassName,
                testId: getTestId(testId, 'menu'),
                onDismiss: () => impl.setOpen(false)
            }),
            ...popoverProps,
            children: button({
                className,
                icon,
                disabled,
                testId,
                onContextMenu: swallowContextMenu,
                ...rest
            })
        });
    }
});

class MenuButtonLocalModel extends HoistModel {
    override xhImpl = true;

    @bindable accessor isOpen = false;
    @bindableRef accessor menuItems: MenuItemLike[] = null;
    @bindableRef accessor context: MenuContext = null;

    setOpen(
        isOpen: boolean,
        menuItems?: MenuButtonProps['menuItems'],
        context?: MenuButtonProps['context']
    ) {
        if (isOpen) {
            this.context = executeIfFunction(context) ?? {};
            this.menuItems = isFunction(menuItems) ? menuItems(this.context) : null;
        }
        this.isOpen = isOpen;
    }
}
