/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {AppModel} from '@xh/hoist/admin/AppModel';
import {ClusterObjectsModel} from '@xh/hoist/admin/tabs/cluster/objects/ClusterObjectsModel';
import {MetricsModel} from '@xh/hoist/admin/tabs/cluster/metrics/MetricsModel';
import {ConfigPanelModel} from '@xh/hoist/admin/tabs/general/config/ConfigPanelModel';
import {JsonBlobModel} from '@xh/hoist/admin/tabs/userData/jsonblob/JsonBlobModel';
import {RoleModel} from '@xh/hoist/admin/tabs/userData/roles/RoleModel';
import {GridModel} from '@xh/hoist/cmp/grid';
import {type HoistModel, type HoistRoute, XH} from '@xh/hoist/core';
import {hoistCore, initTestAppAsync, TestAppModel} from '@xh/hoist/test-support';
import {beforeAll, beforeEach, describe, expect, it, onTestFinished, vi} from 'vitest';
import {SelectionRouteModel} from './SelectionRouteModel';

/**
 * SelectionRouteModel keeps the selected record in an Admin Console grid in sync with the URL, so
 * that admins can share a link to a record. These tests check that:
 *  - a link selects the right record, or tells the user why it cannot
 *  - selecting a single record puts it in the URL
 *  - selecting several records does not lose the selection, which bulk actions need
 */
describe('SelectionRouteModel', () => {
    beforeAll(() => initTestAppAsync({modelClass: AdminRoutesAppModel}));

    beforeEach(() => {
        XH.navigate(ROUTE, {});
    });

    describe('route to selection', () => {
        it('selects another record when the route changes', () => {
            XH.navigate(ROUTE, {name: 'beta'});
            const gridModel = createLoaded();

            XH.navigate(ROUTE, {name: 'alpha'});

            expect(selectedNames(gridModel)).toEqual(['alpha']);
        });

        it.each([
            ['missing', 'not found'],
            ['beta', 'is hidden by the current filter']
        ])('warns and clears the route when the record %s %s', (name, reason) => {
            const toast = spyOnToast(),
                gridModel = createLoaded();
            gridModel.store.setFilter({field: 'name', op: '=', value: 'alpha'});

            XH.navigate(ROUTE, {name});

            expect(toast).toHaveBeenCalledWith(`Config "${name}" ${reason}.`);
            expect(XH.routerState.params).toEqual({});
        });

        it('does not warn when a failed refresh clears the grid', () => {
            const toast = spyOnToast();
            XH.navigate(ROUTE, {name: 'alpha'});
            const gridModel = createLoaded();

            gridModel.clear();

            expect(toast).not.toHaveBeenCalled();
        });
    });

    describe('selection to route', () => {
        it('puts the key of a single selected record in the route', () => {
            const gridModel = createLoaded();

            gridModel.selModel.select('beta');

            expect(XH.routerState.params).toEqual({name: 'beta'});
        });

        it('clears the route and keeps the selection when several records are selected', () => {
            const gridModel = createLoaded();
            gridModel.selModel.select('alpha');

            gridModel.selModel.select(['alpha', 'beta']);

            expect(XH.routerState.params).toEqual({});
            expect(selectedNames(gridModel)).toEqual(['alpha', 'beta']);
        });

        it('does not change the route while another tab is active', () => {
            const gridModel = createLoaded();
            XH.navigate('default.general.about');

            gridModel.selModel.select('beta');

            expect(XH.routerState.name).toBe('default.general.about');
        });
    });

    // Each tab's config must agree with the routes in the Admin Console's AppModel. A path leaves out
    // any param that its route does not declare.
    describe('Admin Console tabs', () => {
        beforeEach(() => {
            hoistCore.route('GET', 'rest/configAdmin', () => ({
                data: [
                    {id: 1, name: 'confA'},
                    {id: 2, name: 'confB'}
                ]
            }));
            hoistCore.route('GET', 'rest/configAdmin/lookupData', () => ({}));
            hoistCore.route('GET', 'rest/jsonBlobAdmin', () => ({
                data: [
                    {id: 1, token: 'aaaa1111', name: 'Same Name'},
                    {id: 2, token: 'bbbb2222', name: 'Same Name'}
                ]
            }));
            hoistCore.route('GET', 'rest/jsonBlobAdmin/lookupData', () => ({}));
            hoistCore.route('GET', 'clusterObjectsAdmin/getClusterObjectsReport', () => ({
                info: [{name: 'fooService', type: 'Service', instanceName: 'i1'}],
                breaks: {}
            }));
            hoistCore.route('GET', 'metricsAdmin/listMetrics', () => [
                {id: 'm1', name: 'jvm.memory', type: 'GAUGE', tags: []},
                {id: 'm2', name: 'jvm.threads', type: 'GAUGE', tags: []}
            ]);
            hoistCore.route('GET', 'roleAdmin/list', () => ({
                data: ['ROLE_A', 'ROLE_B'].map(name => ({
                    name,
                    category: 'Ops',
                    members: []
                }))
            }));
        });

        it.each<[string, new () => TabModel, string, string]>([
            ['config', ConfigPanelModel, 'name', 'confB'],
            ['jsonBlobs', JsonBlobModel, 'token', 'bbbb2222'],
            ['objects', ClusterObjectsModel, 'name', 'fooService'],
            ['metrics', MetricsModel, 'name', 'jvm.threads'],
            ['roles', RoleModel, 'name', 'ROLE_B']
        ])('opens the %s tab on the linked record', async (tab, modelClass, param, key) => {
            XH.navigate(`default.general.${tab}`, {[param]: key});

            const {gridModel} = await createTabAsync(modelClass);

            expect(gridModel.selectedRecord.data[param]).toBe(key);
            expect(XH.routerState.path).toBe(`/admin/general/${tab}?${param}=${key}`);
        });

        it('opens the roles tab on a role that a saved filter hides', async () => {
            XH.navigate('default.general.roles', {name: 'ROLE_B'});

            const {gridModel} = await createTabAsync(RoleModel, it =>
                it.gridModel.store.setFilter({field: 'name', op: '=', value: 'ROLE_A'})
            );

            expect(gridModel.selectedRecord.data.name).toBe('ROLE_B');
        });

        it('does not link to a role category', async () => {
            XH.navigate('default.general.roles', {name: 'ROLE_B'});
            const {gridModel} = await createTabAsync(RoleModel);

            gridModel.selModel.select('-Ops');

            expect(gridModel.selectedRecord.data.isGroupRow).toBe(true);
            expect(XH.routerState.params).toEqual({});
        });
    });
});

//------------------
// Helpers
//------------------
const ROUTE = 'default.general.config';

type TabModel = HoistModel & {gridModel: Pick<GridModel, 'selModel' | 'selectedRecord' | 'store'>};

/** A test app with the Admin Console's own routes. */
class AdminRoutesAppModel extends TestAppModel {
    roleModuleConfig = {
        enabled: true,
        userAssignmentSupported: true,
        directoryGroupsSupported: false
    };

    override getRoutes(): HoistRoute[] {
        return AppModel.prototype.getRoutes.call(AppModel.prototype);
    }
}

/** Create a grid that is linked to the route, then load it. */
function createLoaded(): GridModel {
    const gridModel = new GridModel({
            selModel: 'multiple',
            store: {idSpec: 'name'},
            columns: [{field: 'name'}]
        }),
        routeModel = new SelectionRouteModel({
            gridModel,
            route: ROUTE,
            param: 'name',
            unit: 'Config'
        });
    onTestFinished(() => {
        routeModel.destroy();
        gridModel.destroy();
    });
    gridModel.loadData([{name: 'alpha'}, {name: 'beta'}]);
    return gridModel;
}

async function createTabAsync<T extends TabModel>(
    modelClass: new () => T,
    beforeLoad?: (model: T) => void
): Promise<T> {
    const ret = new modelClass();
    onTestFinished(() => ret.destroy());
    beforeLoad?.(ret);
    await ret.loadAsync();
    return ret;
}

function spyOnToast() {
    return vi.spyOn(XH, 'warningToast').mockReturnValue(null);
}

function selectedNames(gridModel: GridModel): string[] {
    return gridModel.selectedRecords.map(it => it.data.name);
}
