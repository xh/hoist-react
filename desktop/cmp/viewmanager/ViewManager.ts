/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

import {box, fragment, hbox} from '@xh/hoist/cmp/layout';
import {spinner} from '@xh/hoist/cmp/spinner';
import type {PopoverPosition} from '@xh/hoist/cmp/popover';
import {popover} from '@xh/hoist/cmp/popover';
import type {HoistProps, MenuItemLike, TestSupportProps} from '@xh/hoist/core';
import {hoistCmp, useLocalModel, uses} from '@xh/hoist/core';
import {splitGroupPath, ViewManagerModel} from '@xh/hoist/cmp/viewmanager';
import type {ButtonProps} from '@xh/hoist/cmp/button';
import {button} from '@xh/hoist/cmp/button';
import {Icon} from '@xh/hoist/icon';
import {getTestId, pluralize} from '@xh/hoist/utils/js';
import {useOnVisibleChange} from '@xh/hoist/utils/react';
import classNames from 'classnames';
import {startCase} from 'lodash';
import type {ReactElement, ReactNode} from 'react';
import {viewMenu} from './ViewMenu';
import {ViewManagerLocalModel} from './ViewManagerLocalModel';
import {groupPathBreadcrumb} from './dialog/GroupPathBreadcrumb';
import {manageDialog} from './dialog/ManageDialog';
import {saveAsDialog} from './dialog/SaveAsDialog';

import './ViewManager.scss';

export interface ViewManagerProps extends HoistProps<ViewManagerModel>, TestSupportProps {
    menuButtonProps?: Partial<ButtonProps>;
    saveButtonProps?: Partial<ButtonProps>;
    revertButtonProps?: Partial<ButtonProps>;

    /**
     * Button icon when on the default (in-code state) view. Defaults to `ViewManager.defaults`,
     * else `Icon.bookmark`.
     */
    defaultViewIcon?: ReactElement;
    /**
     * Button icon when the selected view is owned by the current user. Defaults to
     * `ViewManager.defaults`, else `Icon.bookmark`.
     */
    ownedViewIcon?: ReactElement;
    /**
     * Button icon when the selected view is shared by another user. Defaults to
     * `ViewManager.defaults`, else `Icon.users`.
     */
    sharedViewIcon?: ReactElement;
    /**
     * Button icon when the selected view is globally shared. Defaults to `ViewManager.defaults`,
     * else `Icon.globe`.
     */
    globalViewIcon?: ReactElement;
    /**
     * Text for the menu button - see {@link ViewManagerButtonTextMode}. Defaults to
     * `ViewManager.defaults`, which is 'name'.
     */
    buttonTextMode?: ViewManagerButtonTextMode;

    /** Defaults to `ViewManager.defaults`, which is 'whenDirty'. */
    showSaveButton?: ViewManagerStateButtonMode;
    /** Defaults to `ViewManager.defaults`, which is 'never'. */
    showRevertButton?: ViewManagerStateButtonMode;
    /**
     * Side relative to the menu on which save/revert buttons should render. Defaults to
     * `ViewManager.defaults`, which is 'right'.
     */
    buttonSide?: 'left' | 'right';
    /**
     * Position of the menu relative to the menu button. Defaults to `ViewManager.defaults`, which
     * is 'bottom'.
     */
    menuPosition?: PopoverPosition;
    /**
     * Array of extra menu items. Can contain:
     *  + `MenuItems` or configs to create them.
     *  + `MenuDividers` or the special string token '-'.
     *  + React Elements or strings, which will be interpreted as the `text` property for a MenuItem.
     */
    extraMenuItems?: MenuItemLike[];
}

export interface ViewManagerDefaults {
    buttonSide?: 'left' | 'right';
    buttonTextMode?: ViewManagerButtonTextMode;
    defaultViewIcon?: ReactElement;
    globalViewIcon?: ReactElement;
    menuPosition?: PopoverPosition;
    ownedViewIcon?: ReactElement;
    sharedViewIcon?: ReactElement;
    showRevertButton?: ViewManagerStateButtonMode;
    showSaveButton?: ViewManagerStateButtonMode;
}

/**
 * Visibility options for save/revert buttons inlined next to the ViewManager menu:
 *      'never' to always hide - user must save/revert via menu.
 *      'whenDirty' (default) to show only when view state is dirty and the button is enabled.
 *      'always' to always show, including when view not dirty and the button is disabled.
 *          Useful to avoid jumpiness in toolbar layouts.
 */
export type ViewManagerStateButtonMode = 'whenDirty' | 'always' | 'never';

/**
 * Text for the ViewManager menu button:
 *  + 'name' - the selected view's name.
 *  + 'fullPath' - the selected view's full path, e.g. `My Views › Reports › Monthly`.
 *  + 'type' - the pluralized view type, e.g. `Views`.
 *  + null - no text, for an icon-only button.
 *
 * With 'type' or null, the button does not show the selected view, so it always shows
 * `defaultViewIcon`.
 */
export type ViewManagerButtonTextMode = 'name' | 'fullPath' | 'type' | null;

/**
 * Desktop ViewManager component - a button-based menu for saving and swapping between named
 * bundles of persisted component state (e.g. grid views, dashboards, and similar).
 *
 * See {@link ViewManagerModel} for additional details and configuration options.
 */
export const [ViewManager, viewManager] = hoistCmp.withFactory<
    ViewManagerProps,
    ViewManagerDefaults
>({
    displayName: 'ViewManager',
    className: 'xh-view-manager',
    model: uses(ViewManagerModel),
    // Icons are null here and resolved on render, to honor any `Icon.register()` replacements.
    defaults: {
        buttonSide: 'right',
        buttonTextMode: 'name',
        defaultViewIcon: null,
        globalViewIcon: null,
        menuPosition: 'bottom',
        ownedViewIcon: null,
        sharedViewIcon: null,
        showRevertButton: 'never',
        showSaveButton: 'whenDirty'
    },

    render({
        model,
        className,
        testId,
        menuButtonProps,
        saveButtonProps,
        revertButtonProps,
        defaultViewIcon = ViewManager.defaults.defaultViewIcon ?? Icon.bookmark(),
        ownedViewIcon = ViewManager.defaults.ownedViewIcon ?? Icon.bookmark(),
        sharedViewIcon = ViewManager.defaults.sharedViewIcon ?? Icon.users(),
        globalViewIcon = ViewManager.defaults.globalViewIcon ?? Icon.globe(),
        buttonTextMode = ViewManager.defaults.buttonTextMode,
        showSaveButton = ViewManager.defaults.showSaveButton,
        showRevertButton = ViewManager.defaults.showRevertButton,
        buttonSide = ViewManager.defaults.buttonSide,
        menuPosition = ViewManager.defaults.menuPosition,
        extraMenuItems = []
    }: ViewManagerProps) {
        const {loadObserver} = model,
            locModel = useLocalModel(() => new ViewManagerLocalModel(model)),
            save = saveButton({
                model: locModel,
                mode: showSaveButton,
                testId: getTestId(testId, 'save-btn'),
                ...saveButtonProps
            }),
            revert = revertButton({
                model: locModel,
                mode: showRevertButton,
                testId: getTestId(testId, 'revert-btn'),
                ...revertButtonProps
            }),
            menu = popover({
                disabled: !locModel.isVisible, // Prevent orphaned popover menu
                children: viewMenuButton({
                    model: locModel,
                    textMode: buttonTextMode,
                    icon: buttonIcon({
                        model: locModel,
                        textMode: buttonTextMode,
                        defaultViewIcon,
                        ownedViewIcon,
                        sharedViewIcon,
                        globalViewIcon
                    }),
                    testId: getTestId(testId, 'menu-btn'),
                    ...menuButtonProps
                }),
                content: loadObserver.isPending
                    ? box({
                          children: spinner({compact: true}),
                          alignItems: 'center',
                          justifyContent: 'center',
                          height: 30,
                          width: 30
                      })
                    : viewMenu({
                          model: locModel,
                          extraMenuItems,
                          testId: getTestId(testId, 'menu')
                      }),
                onOpening: () => model.refreshAsync(),
                position: menuPosition,
                popoverClassName: 'xh-view-manager__popover'
            });
        return fragment(
            hbox({
                className,
                testId,
                children: buttonSide == 'left' ? [revert, save, menu] : [menu, save, revert],
                ref: useOnVisibleChange(isVisible => (locModel.isVisible = isVisible))
            }),
            manageDialog({
                model: locModel.manageDialogModel,
                defaultViewIcon,
                testId: getTestId(testId, 'manage-dialog')
            }),
            saveAsDialog({
                model: locModel.saveAsDialogModel,
                testId: getTestId(testId, 'save-as-dialog')
            })
        );
    }
});

const viewMenuButton = hoistCmp.factory<ViewManagerLocalModel>({
    // Merge className - the popover clones this target with a className of its own.
    render({model, icon, textMode, className, ...rest}) {
        const {isLoading} = model.parent;
        return button({
            className: classNames('xh-view-manager__menu-button', className),
            text: getButtonText(model.parent, textMode),
            icon: !isLoading
                ? icon
                : box({
                      children: spinner({compact: true}),
                      width: 16.25
                  }),
            rightIcon: Icon.chevronDown(),
            outlined: true,
            ...rest
        });
    }
});

const buttonIcon = hoistCmp.factory<ViewManagerLocalModel>({
    render({model, textMode, ownedViewIcon, sharedViewIcon, globalViewIcon, defaultViewIcon}) {
        const {view} = model.parent;
        if (textMode === 'type' || textMode === null) return defaultViewIcon;
        if (view.isOwned) return ownedViewIcon;
        if (view.isShared) return sharedViewIcon;
        if (view.isGlobal) return globalViewIcon;
        return defaultViewIcon;
    }
});

const saveButton = hoistCmp.factory<ViewManagerLocalModel>({
    render({model, mode, ...rest}) {
        if (hideStateButton(model, mode)) return null;
        const {parent} = model,
            {typeDisplayName, isLoading, isValueDirty} = parent;
        return button({
            className: 'xh-view-manager__save-button',
            icon: Icon.save(),
            tooltip: `Save changes to this ${typeDisplayName}`,
            intent: 'primary',
            disabled: !isValueDirty || isLoading,
            onClick: () => model.saveAsync(),
            ...rest
        });
    }
});

const revertButton = hoistCmp.factory<ViewManagerLocalModel>({
    render({model, mode, ...rest}) {
        if (hideStateButton(model, mode)) return null;
        const {typeDisplayName, isLoading, isValueDirty} = model.parent;
        return button({
            className: 'xh-view-manager__revert-button',
            icon: Icon.reset(),
            tooltip: `Revert changes to this ${typeDisplayName}`,
            intent: 'danger',
            disabled: !isValueDirty || isLoading,
            onClick: () => model.revertAsync(),
            ...rest
        });
    }
});

function getButtonText(model: ViewManagerModel, mode: ViewManagerButtonTextMode): ReactNode {
    const {view, defaultDisplayName, typeDisplayName} = model;
    switch (mode) {
        case null:
            return null;
        case 'type':
            return pluralize(startCase(typeDisplayName));
    }
    if (view.isDefault) return `${startCase(defaultDisplayName)} ${startCase(typeDisplayName)}`;
    if (mode === 'fullPath') {
        return groupPathBreadcrumb({
            path: [getPathRoot(model), ...splitGroupPath(view.group), view.name],
            inheritColor: true,
            // Never collapse - showing every group is the point of this mode.
            maxChars: Infinity
        });
    }
    return view.name;
}

/** Leading segment of a view's full path - the menu section or shared-view owner it sits under. */
function getPathRoot(model: ViewManagerModel): string {
    const {view, typeDisplayName, globalDisplayName} = model,
        pluralName = pluralize(startCase(typeDisplayName));
    if (view.isOwned) return `My ${pluralName}`;
    if (view.isGlobal) return `${startCase(globalDisplayName)} ${pluralName}`;
    return view.info.owner;
}

function hideStateButton(model: ViewManagerLocalModel, mode: ViewManagerStateButtonMode): boolean {
    const {parent} = model;
    return (
        mode === 'never' ||
        (mode === 'whenDirty' && !parent.isValueDirty) ||
        parent.isViewAutoSavable
    );
}
