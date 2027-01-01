/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
// Load the Admin Console as an app does - ConfigPanelModel alone hits an import cycle.
import '@xh/hoist/admin/AppModel';
import {ConfigPanelModel} from '@xh/hoist/admin/tabs/general/config/ConfigPanelModel';
import {JsonBlobModel} from '@xh/hoist/admin/tabs/userData/jsonblob/JsonBlobModel';
import type {PlainObject} from '@xh/hoist/core';
import {XH} from '@xh/hoist/core';
import {authFailure, hoistCore, initTestAppAsync} from '@xh/hoist/test-support';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';
import type {DifferModel} from './DifferModel';

/**
 * The Admin Console differ, which compares configs across environments and copies them between
 * those environments. Pins what counts as a difference, so admins are not flooded with false
 * diffs, which records a sync must never overwrite, and the checks made before a write reaches
 * another environment.
 */
describe('DifferModel', () => {
    const REMOTE = 'https://uat.example.com',
        remoteUrl = (path: string) => `${REMOTE}${XH.baseUrl}${path}`;

    beforeAll(async () => {
        hoistCore.roles = ['APP_USER', 'HOIST_ADMIN_READER', 'HOIST_ADMIN'];
        await initTestAppAsync();
    });

    //------------------------
    // What counts as a difference
    //------------------------
    // Regression: hoist-core sends `resolvedValue` and `defaultValue` for typedClass configs,
    // derived from each instance's code. Environments on different versions flagged them all.
    it('ignores code-derived config values', async () => {
        const model = await openDifferAsync({
            local: [{name: 'conf', resolvedValue: {a: 1}, defaultValue: {a: 1}}],
            remote: [{name: 'conf', resolvedValue: {a: 1, b: 2}, defaultValue: {a: 2}}]
        });

        expect(statusOf(model, 'conf')).toBe('identical');
    });

    it('compares JSON config values by content, not formatting', async () => {
        const model = await openDifferAsync({
            local: [
                {name: 'reformatted', valueType: 'json', value: '{"a": 1, "b": 2}'},
                {name: 'changed', valueType: 'json', value: '{"a": 1}'}
            ],
            remote: [
                {name: 'reformatted', valueType: 'json', value: '{\n  "b": 2,\n  "a": 1\n}'},
                {name: 'changed', valueType: 'json', value: '{"a": 2}'}
            ]
        });

        expect(statusOf(model, 'reformatted')).toBe('identical');
        expect(statusOf(model, 'changed')).toBe('value');
    });

    //------------------------
    // Environments
    //------------------------
    it('reports why an environment cannot be compared', async () => {
        const statusWhen = async (remote: Partial<RemoteSpec>) => {
            const model = await openDifferAsync({local: [], remote: [], ...remote});
            return model.envs[1].status;
        };

        expect(await statusWhen({})).toBe('ready');
        expect(await statusWhen({version: () => Response.error()})).toBe('unreachable');
        expect(await statusWhen({version: () => ({appCode: 'otherApp'})})).toBe('wrongApp');
        expect(await statusWhen({authStatus: () => authFailure(401)})).toBe('unauthenticated');
        expect(await statusWhen({records: () => authFailure(403)})).toBe('forbidden');
    });

    it('leaves an environment that failed to load out of the comparison', async () => {
        const model = await openDifferAsync({
            local: [{name: 'conf', value: 'a'}],
            remote: [],
            records: () => authFailure(403)
        });

        expect(model.readyEnvs).toEqual([model.localEnv]);
        expect(statusOf(model, 'conf')).toBe('identical');
    });

    it('never offers an environment as a target unless the user is an admin there', async () => {
        const model = await openDifferAsync({local: [], remote: [], remoteRoles: ['APP_USER']});

        expect(model.envs[1].canWrite).toBe(false);
        expect(model.envs[1].statusText).toBe('Read-only');
    });

    it('compares a snapshot as a read-only environment', async () => {
        const model = await openDifferAsync({local: [{name: 'conf', value: 'a'}], remote: null});

        model.addSnapshotEnv(
            JSON.stringify({environment: 'UAT', data: [{name: 'conf', value: 'b'}]})
        );

        expect(model.envs[1]).toMatchObject({
            name: 'UAT (snapshot)',
            isReady: true,
            canWrite: false
        });
        expect(statusOf(model, 'conf')).toBe('value');
    });

    // Regression: each environment generates its own token for a blob. Every blob read as
    // different, and an update wrote the source's token over the one that views and pins refer to.
    it('ignores the token of a JSON blob', async () => {
        const blob = {name: 'view', owner: 'jdoe', type: 'xhView', value: '{}'};
        hoistCore.route('GET', 'jsonBlobDiffAdmin/jsonBlobs', () => ({
            data: [{...blob, token: 'aaaa1111'}]
        }));
        // The differ reads its own settings from a config.
        hoistCore.route('GET', 'configDiffAdmin/configs', () => ({data: []}));
        const panelModel = new JsonBlobModel();
        onTestFinished(() => panelModel.destroy());
        panelModel.openDiffer();
        const model = panelModel.differModel;
        model.addSnapshotEnv(JSON.stringify({data: [{...blob, token: 'bbbb2222'}]}));
        await hoistCore.settleAsync();

        expect(model.rows.map(it => it.status)).toEqual(['identical']);
    });

    //------------------------
    // Staging
    //------------------------
    it('defaults to copying from the first other environment into this one', async () => {
        const model = await openDifferAsync({local: [], remote: []});

        expect(model.sourceId).toBe(REMOTE);
        expect(model.targetIds).toEqual(['local']);
    });

    it('drops the new source from the targets when the user changes the source', async () => {
        const model = await openDifferAsync({local: [], remote: []});
        expect(model.targetIds).toEqual(['local']);

        model.sourceId = 'local';

        expect(model.targetIds).toEqual([]);
    });

    it('offers to stage only the rows that staging would change', async () => {
        const model = await openDifferAsync({
            local: [
                {name: 'same', value: 'a'},
                {name: 'changed', value: 'a'}
            ],
            remote: [
                {name: 'same', value: 'a'},
                {name: 'changed', value: 'b'}
            ]
        });

        expect(model.canStageRow('changed')).toBe(true);
        expect(model.canStageRow('same')).toBe(false);
    });

    // Regression: a multi-select input sets null when the user clears its last value.
    it('stages nothing once the user clears every target', async () => {
        const model = await openDifferAsync({
            local: [{name: 'conf', value: 'a'}],
            remote: [{name: 'conf', value: 'b'}]
        });

        model.targetIds = null;

        expect(model.targetEnvs).toEqual([]);
        expect(model.stage(['conf'])).toBe(0);
    });

    it('stages a delete for a chosen row, but never as part of staging all differences', async () => {
        const model = await openDifferAsync({
            local: [
                {name: 'localOnly', value: 'a'},
                {name: 'changed', value: 'a'}
            ],
            remote: [{name: 'changed', value: 'b'}]
        });

        model.stageAllDifferences();
        expect(model.operations.map(it => [it.rowId, it.type])).toEqual([['changed', 'update']]);

        model.stageRows(['localOnly']);
        expect(model.operations.map(it => [it.rowId, it.type])).toEqual([
            ['changed', 'update'],
            ['localOnly', 'delete']
        ]);
    });

    it('drops a staged change once the target matches the source', async () => {
        const local = [{name: 'conf', value: 'a'}],
            model = await openDifferAsync({local, remote: [{name: 'conf', value: 'b'}]});

        model.stageAllDifferences();
        expect(model.operations).toHaveLength(1);

        local[0].value = 'b';
        await model.refreshAsync();
        expect(model.operations).toEqual([]);
        expect(model.changes).toEqual([]);
    });

    //------------------------
    // Applying
    //------------------------
    it('never applies values to or from password or overridden configs', async () => {
        const configs = [
                {name: 'plain'},
                {name: 'secret', valueType: 'pwd'},
                {name: 'overridden', overrideValue: 'x'}
            ],
            model = await openDifferAsync({
                local: configs.map(it => ({...it, value: 'local'})),
                remote: configs.map(it => ({...it, value: 'remote'}))
            });

        model.stageRows(['plain', 'secret', 'overridden']);
        await model.reviewModel.applyAsync();

        const [req] = hoistCore.requestsTo('configDiffAdmin/applyRemoteValues');
        expect(JSON.parse(req.form.records).map(it => it.name)).toEqual(['plain']);
    });

    it('writes to a remote environment with the endpoint that earlier servers serve', async () => {
        const model = await openDifferAsync({
            local: [
                {name: 'changed', value: 'a'},
                {name: 'new', value: 'n'}
            ],
            remote: [
                {name: 'changed', value: 'b'},
                {name: 'retired', value: 'r'}
            ]
        });

        model.sourceId = 'local';
        model.targetIds = [REMOTE];
        model.stageRows(['changed', 'new', 'retired']);
        await model.reviewModel.applyAsync();

        const [req] = hoistCore.requestsTo(remoteUrl('configDiffAdmin/applyRemoteValues'));
        expect(JSON.parse(req.form.records)).toEqual([
            {name: 'changed', remoteValue: {name: 'changed', value: 'a'}, source: 'Development'},
            {name: 'new', remoteValue: {name: 'new', value: 'n'}, source: 'Development'},
            {name: 'retired', remoteValue: null, source: 'Development'}
        ]);
    });

    // Each target environment audits what it receives, so a batch must name the source per record.
    it('tells the target which environment each value came from, and logs nothing itself', async () => {
        const model = await openDifferAsync({
                local: [
                    {name: 'one', value: 'a'},
                    {name: 'two', value: 'a'}
                ],
                remote: [
                    {name: 'one', value: 'b'},
                    {name: 'two', value: 'a'}
                ]
            }),
            track = vi.spyOn(XH, 'track');
        model.addSnapshotEnv(
            JSON.stringify({environment: 'Staging', data: [{name: 'two', value: 'c'}]})
        );

        model.targetIds = ['local'];
        model.stage(['one'], {sourceId: REMOTE});
        model.stage(['two'], {sourceId: model.envs[2].id});
        await model.reviewModel.applyAsync();

        const [req] = hoistCore.requestsTo('configDiffAdmin/applyRemoteValues'),
            sources = JSON.parse(req.form.records).map(it => [it.name, it.source]);
        expect(sources).toEqual([
            ['one', 'UAT'],
            ['two', 'Staging (snapshot)']
        ]);
        expect(track).not.toHaveBeenCalled();
    });

    it('applies nothing if a target record changed after it was loaded', async () => {
        const local = [{name: 'conf', value: 'a', lastUpdated: 100}],
            model = await openDifferAsync({local, remote: [{name: 'conf', value: 'b'}]}),
            handleException = vi.spyOn(XH, 'handleException').mockImplementation(() => {});

        model.stageAllDifferences();
        // Another admin saves the config before this one applies.
        local[0] = {name: 'conf', value: 'c', lastUpdated: 200};
        await model.reviewModel.applyAsync();

        expect(hoistCore.requestsTo('configDiffAdmin/applyRemoteValues')).toEqual([]);
        expect(handleException.mock.calls[0][0]).toMatchObject({name: 'Records Changed'});
        // The differ now shows the latest data.
        expect(model.rows[0].cells.local.data.value).toBe('c');
    });

    it('requires the user to type a confirmation before a write to production', async () => {
        const model = await openDifferAsync({
                local: [{name: 'conf', value: 'a'}],
                remote: [{name: 'conf', value: 'b'}],
                remoteEnvironment: 'Production'
            }),
            confirm = vi.spyOn(XH, 'confirm').mockResolvedValue(false);

        model.sourceId = 'local';
        model.targetIds = [REMOTE];
        model.stageAllDifferences();
        await model.reviewModel.applyAsync();

        expect(confirm.mock.calls[0][0]).toMatchObject({extraConfirmText: 'Production'});
        expect(hoistCore.requestsTo(remoteUrl('configDiffAdmin/applyRemoteValues'))).toEqual([]);
    });

    it('keeps the changes of an environment whose write failed, and only those', async () => {
        const local = [{name: 'conf', value: 'a'}],
            model = await openDifferAsync({local, remote: [{name: 'conf', value: 'b'}]}),
            handleException = vi.spyOn(XH, 'handleException').mockImplementation(() => {});
        hoistCore.route('POST', remoteUrl('configDiffAdmin/applyRemoteValues'), () =>
            authFailure(500)
        );
        // A second source, so one apply writes to this environment and to the remote one.
        model.addSnapshotEnv(JSON.stringify({data: [{name: 'conf', value: 'c'}]}));
        const snapshotId = model.envs[2].id;

        model.targetIds = ['local', REMOTE];
        model.stage(['conf'], {sourceId: snapshotId});
        hoistCore.route('POST', 'configDiffAdmin/applyRemoteValues', () => {
            local[0].value = 'c';
            return {success: true};
        });
        await model.reviewModel.applyAsync();

        expect(handleException).toHaveBeenCalledOnce();
        expect(model.operations.map(it => it.targetId)).toEqual([REMOTE]);
    });

    it('lists the changes for two environments of one name as separate targets', async () => {
        const model = await openDifferAsync({
            local: [{name: 'conf', value: 'a'}],
            remote: [{name: 'conf', value: 'b'}],
            remoteEnvironment: XH.environmentService.get('appEnvironment')
        });
        model.addSnapshotEnv(JSON.stringify({data: [{name: 'conf', value: 'c'}]}));
        model.targetIds = ['local', REMOTE];
        model.stage(['conf'], {sourceId: model.envs[2].id});

        const {gridModel} = model.reviewModel;
        expect(gridModel.groupBy).toEqual(['targetId']);
        expect(gridModel.store.records.map(it => it.get('targetId'))).toEqual(['local', REMOTE]);
    });

    // Regression: a source that fails a reload has no records. Each staged update then looked
    // like a delete of the target record.
    it('holds a staged change, and applies nothing from it, while its source is down', async () => {
        let isRemoteUp = true;
        const model = await openDifferAsync({
            local: [{name: 'conf', value: 'a'}],
            remote: [{name: 'conf', value: 'b'}],
            records: () => (isRemoteUp ? {data: [{name: 'conf', value: 'b'}]} : authFailure(500))
        });
        model.stageAllDifferences();
        expect(model.operations).toHaveLength(1);

        isRemoteUp = false;
        await model.refreshAsync();
        expect(model.operations).toEqual([]);
        await model.reviewModel.applyAsync();
        expect(hoistCore.requestsTo('configDiffAdmin/applyRemoteValues')).toEqual([]);

        isRemoteUp = true;
        await model.refreshAsync();
        expect(model.operations.map(it => it.type)).toEqual(['update']);
    });

    // "Stage all" never stages a delete. Newer data must not turn what it staged into one.
    it('drops a staged update that newer data would turn into a delete', async () => {
        const remote = [{name: 'conf', value: 'b'}],
            model = await openDifferAsync({local: [{name: 'conf', value: 'a'}], remote});
        model.stageAllDifferences();
        expect(model.operations.map(it => it.type)).toEqual(['update']);

        // The config is deleted from the source.
        remote.length = 0;
        await model.refreshAsync();

        expect(model.operations).toEqual([]);
        expect(model.changes).toEqual([]);
    });

    it('counts the changes held for an environment that is down, and can clear them', async () => {
        let isRemoteUp = true;
        const model = await openDifferAsync({
            local: [{name: 'conf', value: 'a'}],
            remote: [],
            records: () => (isRemoteUp ? {data: [{name: 'conf', value: 'b'}]} : authFailure(500))
        });
        model.stageAllDifferences();
        expect(model.heldCount).toBe(0);

        isRemoteUp = false;
        await model.refreshAsync();
        expect(model.heldCount).toBe(1);

        model.clearChanges();
        expect(model.heldCount).toBe(0);
    });

    //------------------------
    // Environment-specific records
    //------------------------
    it('saves the records marked as environment-specific to the xhDifferConfig config', async () => {
        const differConfig = {id: 7, name: 'xhDifferConfig', value: '{"envSpecific": {}}'},
            model = await openDifferAsync({
                local: [differConfig, {name: 'host', value: 'dev'}],
                remote: [{name: 'host', value: 'uat'}]
            });
        hoistCore.route('PUT', 'rest/configAdmin', () => ({data: {}}));
        expect(model.canMarkEnvSpecific).toBe(true);

        await model.setEnvSpecificAsync(['host'], true);

        const [req] = hoistCore.requestsTo('rest/configAdmin').filter(it => it.method === 'PUT');
        expect(req.json.data.id).toBe(7);
        expect(JSON.parse(req.json.data.value)).toEqual({envSpecific: {config: ['host']}});
        expect(statusOf(model, 'host')).toBe('expected');
    });

    it('never compares or copies xhDifferConfig, which would erase markings made here', async () => {
        const conf = (ids: string[]) => ({
                name: 'xhDifferConfig',
                value: JSON.stringify({envSpecific: {config: ids}})
            }),
            model = await openDifferAsync({local: [conf(['host'])], remote: [conf([])]});

        model.stageAllDifferences();

        expect(model.rows).toEqual([]);
        expect(model.changes).toEqual([]);
        expect(model.supportsEnvSpecific).toBe(true);
    });

    it('cannot mark records as environment-specific on a server without xhDifferConfig', async () => {
        const model = await openDifferAsync({local: [{name: 'host', value: 'dev'}], remote: []});

        expect(model.canMarkEnvSpecific).toBe(false);
    });

    //------------------------
    // Implementation
    //------------------------
    interface RemoteSpec {
        /** Configs of this environment. The array is read on each request. */
        local: PlainObject[];
        /** Configs of the remote environment, or null to compare no remote environment. */
        remote: PlainObject[];
        remoteRoles?: string[];
        remoteEnvironment?: string;
        version?: () => unknown;
        authStatus?: () => unknown;
        records?: () => unknown;
    }

    /** Open the differ from the Config tab, against a local and a remote environment. */
    async function openDifferAsync({
        local,
        remote,
        remoteRoles = ['HOIST_ADMIN_READER', 'HOIST_ADMIN'],
        remoteEnvironment = 'UAT',
        version = () => ({appCode: XH.appCode, appVersion: '1.0.0'}),
        authStatus = () => ({
            authenticated: true,
            identity: {user: {username: 'jdoe'}, roles: remoteRoles}
        }),
        records = () => ({data: remote})
    }: RemoteSpec): Promise<DifferModel> {
        hoistCore.route('GET', 'configDiffAdmin/configs', () => ({data: local}));
        hoistCore.route('POST', 'configDiffAdmin/applyRemoteValues', () => ({success: true}));
        // Applying to this environment reloads the Config tab's grid.
        hoistCore.route('GET', 'rest/configAdmin', () => ({data: []}));
        hoistCore.route('GET', 'rest/configAdmin/lookupData', () => ({}));

        hoistCore.route('GET', remoteUrl('xh/version'), version);
        hoistCore.route('GET', remoteUrl('xh/authStatus'), authStatus);
        hoistCore.route('GET', remoteUrl('xh/environment'), () => ({
            appEnvironment: remoteEnvironment,
            appVersion: '1.0.0'
        }));
        hoistCore.route('GET', remoteUrl('configDiffAdmin/configs'), records);
        hoistCore.route('POST', remoteUrl('configDiffAdmin/applyRemoteValues'), () => ({
            success: true
        }));

        const panelModel = new ConfigPanelModel();
        onTestFinished(() => panelModel.destroy());
        panelModel.openDiffer();

        const model = panelModel.differModel;
        if (remote) model.addRemoteEnv({url: REMOTE});
        await hoistCore.settleAsync();
        return model;
    }

    function statusOf(model: DifferModel, name: string) {
        return model.rows.find(it => it.id === name).status;
    }
});
