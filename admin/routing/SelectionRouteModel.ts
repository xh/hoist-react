/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {GridModel} from '@xh/hoist/cmp/grid';
import {HoistModel, XH} from '@xh/hoist/core';
import type {StoreRecord} from '@xh/hoist/data';

export interface SelectionRouteConfig {
    gridModel: GridModel;

    /** Full name of the tab's route, which must declare `param` as a query param. */
    route: string;

    /**
     * Route param that holds the key of the selected record. Use a key that stays the same across
     * reloads, and across environments if possible.
     */
    param: string;

    /** Name that describes a record in this grid, for use in messages. */
    unit: string;

    /**
     * Returns the value that identifies a record in the route, or null for a record that has no
     * link. Defaults to the value of the field named by `param`.
     */
    getKey?: (record: StoreRecord) => string;

    /**
     * True to clear the grid's filter if it hides the record in the route. Set for a grid that
     * persists its filter, as the filter could otherwise block a link. Defaults to false, which
     * shows a message instead.
     */
    clearFilter?: boolean;
}

/**
 * Syncs the selected record of an Admin Console grid with a query param on the route of its tab, so
 * that admins can link directly to a record.
 *
 * @internal
 */
export class SelectionRouteModel extends HoistModel {
    override xhImpl = true;

    declare config: SelectionRouteConfig;

    private readonly gridModel: GridModel;
    private readonly route: string;
    private readonly param: string;
    private readonly unit: string;
    private readonly getKey: (record: StoreRecord) => string;
    private readonly clearFilter: boolean;

    constructor({
        gridModel,
        route,
        param,
        unit,
        getKey = it => it.data[param],
        clearFilter = false
    }: SelectionRouteConfig) {
        super();
        this.gridModel = gridModel;
        this.route = route;
        this.param = param;
        this.unit = unit;
        this.getKey = getKey;
        this.clearFilter = clearFilter;

        this.addReaction(
            {
                track: () => [XH.routerState, this.hasRecords],
                run: () => this.syncSelectionToRoute()
            },
            {
                track: () => this.selectedKey,
                run: () => this.syncRouteToSelection()
            }
        );
    }

    //------------------
    // Implementation
    //------------------
    private get hasRecords(): boolean {
        return !this.gridModel.store.allEmpty;
    }

    private get isRouteActive(): boolean {
        return XH.router.isActive(this.route);
    }

    private get routeKey(): string {
        return XH.routerState.params[this.param] ?? null;
    }

    /** Key of the selected record, or null if none or several are selected. */
    private get selectedKey(): string {
        const {selectedRecord} = this.gridModel;
        return selectedRecord ? this.getKey(selectedRecord) : null;
    }

    private syncSelectionToRoute() {
        if (!this.isRouteActive || !this.hasRecords) return;

        const {gridModel, routeKey, unit} = this,
            {store} = gridModel;

        // Leave the selection alone if the route has no key, as when several records are selected.
        if (!routeKey || routeKey === this.selectedKey) return;

        const record = store.allRecords.find(it => this.getKey(it) === routeKey);

        // Clear on the store, as GridFilterModel clears on a later tick. A grid that preselects its
        // first row after a load would do so before then.
        if (record && this.clearFilter && store.recordIsFiltered(record)) store.clearFilter();

        if (!record || store.recordIsFiltered(record)) {
            const reason = record ? 'is hidden by the current filter' : 'not found';
            XH.warningToast(`${unit} "${routeKey}" ${reason}.`);
            this.syncRouteToSelection();
            return;
        }

        gridModel.selectAsync(record);
    }

    private syncRouteToSelection() {
        if (!this.isRouteActive) return;

        const {selectedKey} = this;
        if (selectedKey === this.routeKey) return;
        XH.navigate(this.route, selectedKey ? {[this.param]: selectedKey} : {}, {replace: true});
    }
}
