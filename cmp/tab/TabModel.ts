/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {
    RefreshMode,
    RenderMode,
    Content,
    RefreshContextModel,
    Thunkable
} from '@xh/hoist/core';
import type {AsyncContentProps} from '@xh/hoist/cmp/asynccontent';
import {asyncContent} from '@xh/hoist/cmp/asynccontent';
import {XH, HoistModel, managed, ManagedRefreshContextModel} from '@xh/hoist/core';
import {action, computed, observable, bindable, bindableRef} from '@xh/hoist/mobx';
import {throwIf} from '@xh/hoist/utils/js';
import {isArray, isUndefined, startCase} from 'lodash';
import type {TabContainerConfig} from '@xh/hoist/cmp/tab';
import {TabContainerModel, tabContainer} from '@xh/hoist/cmp/tab';
import type {ReactElement, ReactNode} from 'react';

/**
 * Configuration for a {@link TabModel} - a single tab within a {@link TabContainerModel}.
 * Passed as entries in the `tabs` array of a {@link TabContainerConfig}.
 *
 * @see TabModel
 * @see TabContainerConfig
 */
export interface TabConfig {
    /** Unique ID, used by container for locating tabs and generating routes. */
    id: string;

    /** Display title for the Tab in the container's TabSwitcher. */
    title?: ReactNode;

    /** Display icon for the Tab in the container's TabSwitcher. */
    icon?: ReactElement;

    /** Tooltip for the Tab in the container's TabSwitcher. */
    tooltip?: ReactNode;

    /** True to disable this tab in the TabSwitcher and block routing. */
    disabled?: boolean;

    /**
     * True to hide this Tab in the TabSwitcher, but still be able to activate the tab manually
     * or via routing.
     */
    excludeFromSwitcher?: boolean;

    /**
     * Display an affordance to allow the user to remove this tab from its container. The desktop
     * TabSwitcher also removes such a tab on a middle-click. See
     * {@link TabContainerConfig.beforeRemoveTabFn} to confirm a removal.
     */
    showRemoveAction?: boolean;

    /**
     * Optional group key. Vertical (left/right) desktop TabSwitchers render a display-only header
     * above each contiguous run of tabs sharing a group - declare grouped tabs adjacent to one
     * another. Titles and icons for headers can be provided via {@link TabSwitcherConfig.groups}.
     * Ignored by horizontal switchers, the dynamic switcher, and mobile.
     */
    group?: string;

    /**
     * Item to be rendered by this tab, or specification for a child tab container for this tab.
     * Pass {@link AsyncContentProps}, such as `{loadFn}`, to load its code or run setup when the tab
     * mounts.
     */
    content?: Content | TabConfig[] | TabContainerConfig | AsyncContentProps;

    /**
     * Strategy for rendering this tab. If null, will default to its container's mode. See enum
     * for description of supported modes.
     */
    renderMode?: RenderMode;

    /**
     * Strategy for refreshing this tab. If null, will default to its container's mode. See enum
     * for description of supported modes.
     */
    refreshMode?: RefreshMode;

    /** True to skip this tab.  */
    omit?: Thunkable<boolean>;

    /** @internal */
    xhImpl?: boolean;

    /** See {@link HoistBase.xhName}. */
    xhName?: string;
}

/**
 * Model for a Tab within a TabContainer. Specifies the actual content (child component) to be
 * rendered within a tab and manages that content's active and refresh state.
 *
 * This model is not typically created directly within applications. Instead, specify a
 * configuration for it via the `TabContainerModel.tabs` constructor config.
 */
export class TabModel extends HoistModel {
    id: string;
    @bindableRef accessor title: ReactNode;
    @bindableRef accessor icon: ReactElement;
    @bindableRef accessor tooltip: ReactNode;
    @observable accessor disabled: boolean;
    @bindable accessor excludeFromSwitcher: boolean;
    @bindable accessor showRemoveAction: boolean;
    group: string;
    content: Content;

    containerModel: TabContainerModel;
    @managed refreshContextModel: RefreshContextModel;

    /** Child TabContainerModel. For nested TabContainers only. */
    @managed childContainerModel: TabContainerModel;

    private _renderMode: RenderMode;
    private _refreshMode: RefreshMode;

    get isTabModel() {
        return true;
    }

    constructor(
        {
            id,
            title = startCase(id),
            icon = null,
            tooltip = null,
            disabled = false,
            excludeFromSwitcher = false,
            showRemoveAction = false,
            group = null,
            content,
            refreshMode,
            renderMode,
            xhName = null,
            xhImpl = false
        }: TabConfig,
        containerModel: TabContainerModel
    ) {
        super();
        this.xhImpl = xhImpl;

        throwIf(
            showRemoveAction && XH.isMobileApp,
            'Removable Tabs not supported in Mobile toolkit.'
        );

        this.id = id.toString();
        this.xhName = xhName ?? containerModel.childXhName(this.id);
        this.title = title;
        this.icon = icon;
        this.tooltip = tooltip;
        this.disabled = !!disabled;
        this.excludeFromSwitcher = excludeFromSwitcher;
        this.showRemoveAction = showRemoveAction;
        this.group = group;
        this.containerModel = containerModel;
        this._renderMode = renderMode;
        this._refreshMode = refreshMode;
        this.refreshContextModel = new ManagedRefreshContextModel(this);
        this.refreshContextModel.xhImpl = true;
        this.content = this.parseContent(content);
    }

    activate() {
        this.containerModel.setActiveTabId(this.id);
    }

    get renderMode(): RenderMode {
        return this._renderMode ?? this.containerModel.renderMode;
    }

    get refreshMode(): RefreshMode {
        return this._refreshMode ?? this.containerModel.refreshMode;
    }

    @computed
    get isActive(): boolean {
        return this.containerModel.activeTabId === this.id;
    }

    @action
    setDisabled(disabled: boolean) {
        if (disabled && this.isActive) {
            const {containerModel} = this,
                tab = containerModel.tabs.find(tab => tab.id !== this.id && !tab.disabled);

            throwIf(!tab, 'Cannot disable last enabled tab.');
            containerModel.setActiveTabId(tab.id);
        }

        this.disabled = disabled;
    }

    //------------------
    // Implementation
    //------------------
    private parseContent(content: TabConfig['content']): Content {
        if (!content) return null;
        if ('loadFn' in content) return asyncContent(content);

        // Recognize if content is a child container spec.
        let childConfig: TabContainerConfig;
        if (isArray(content)) {
            childConfig = {tabs: content};
        } else if ('tabs' in content) {
            childConfig = content;
        } else {
            // ...otherwise just pass through
            return content;
        }

        // It's a child container, create model and return
        throwIf(XH.isMobileApp, 'Child Tabs not supported for Mobile TabContainer');
        const {id} = this,
            parent = this.containerModel;

        childConfig = {
            renderMode: parent.renderMode,
            refreshMode: parent.refreshMode,
            emptyText: parent.emptyText,
            track: parent.track,
            ...childConfig
        };

        // Trampoline nested routing OR persistence (TCM supports one or the other)
        if (parent.route && !childConfig.route) {
            childConfig.route = `${parent.route}.${id}`;
        } else if (parent.persistWith && isUndefined(childConfig.persistWith)) {
            childConfig.persistWith = {
                ...parent.persistWith,
                path: `${parent.persistWith.path}.${id}`
            };
        }

        this.childContainerModel = new TabContainerModel(childConfig, parent.depth + 1);
        return tabContainer({model: this.childContainerModel});
    }
}
