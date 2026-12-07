/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {type ViewInfo, ViewManagerModel, type ViewManagerConfig} from '@xh/hoist/cmp/viewmanager';
import {HoistModel, persist, type PersistOptions, type PlainObject, XH} from '@xh/hoist/core';
import {bindable} from '@xh/hoist/mobx';
import {wait} from '@xh/hoist/promise';
import {SECONDS} from '@xh/hoist/utils/datetime';
import {hoistCore, hoistError, initTestAppAsync, server, xhUrl} from '@xh/hoist/test-support';
import {http} from 'msw';
import {beforeAll, beforeEach, describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * ViewManagerModel run against the fake hoist-core's view endpoints: which view a user lands on, how
 * changes are tracked, saved and auto-saved, and the requests that carry them. Apps persist grid,
 * dashboard and filter state through these views, and the user's library of views lives only on
 * the server - a slip here loses or overwrites work users have saved.
 */
describe('ViewManagerModel', () => {
    const {jsonBlobs} = hoistCore;

    beforeAll(() => initTestAppAsync());

    beforeEach(() => {
        jsonBlobs.clear();
        addView('mine', 'My Positions', {value: {sortBy: 'pnl'}});
        addView('bobs', 'Bob Risk', {owner: 'bsmith', isShared: true});
        addView('firm', 'Firm Standard', {isGlobal: true, value: {sortBy: 'sector'}});
        XH.sessionStorageService.clear();
    });

    describe('createAsync', () => {
        it('loads views and user state for its type and instance', async () => {
            setState({autoSave: true});
            const vmm = await createAsync({instance: 'blotter'});

            const [req] = hoistCore.requestsTo('xhView/allData');
            expect(req.query).toEqual({type: 'portfolioGrid', viewInstance: 'blotter'});
            expect(vmm.views.map(it => it.token)).toEqual(['mine', 'bobs', 'firm']);
            expect(vmm.autoSave).toBe(true);
        });

        it.each<[string, PlainObject, Partial<ViewManagerConfig>, string]>([
            ['the saved current view', {currentView: 'mine'}, {}, 'mine'],
            ['initialViewSpec for a user with no current view', {}, {}, 'firm'],
            [
                'initialViewSpec when the current view was deleted',
                {currentView: 'gone'},
                {},
                'firm'
            ],
            ['the in-code default when the user last chose it', {currentView: null}, {}, null],
            // 76.0.0 (b50b59ce6) - users who had chosen the default before it was disabled.
            [
                'initialViewSpec when the user last chose the default, since disabled',
                {currentView: null},
                {enableDefault: false},
                'firm'
            ],
            [
                'the in-code default when initialViewSpec returns no view',
                {},
                {initialViewSpec: () => null},
                null
            ]
        ])('selects %s', async (_, state, config, token) => {
            setState(state);
            const vmm = await createAsync({initialViewSpec: firstGlobalView, ...config});

            expect(vmm.view.token).toBe(token);
            expect(vmm.getValue()).toEqual(token ? jsonBlobs.get(token).value : {});
        });

        it("records a newly selected view as the user's current view", async () => {
            await createAsync({initialViewSpec: firstGlobalView});
            await vi.waitFor(() =>
                expect(hoistCore.requestsTo('xhView/updateState')).toHaveLength(1)
            );

            const [req] = hoistCore.requestsTo('xhView/updateState');
            expect(req.query).toEqual({type: 'portfolioGrid', viewInstance: 'default'});
            expect(req.json).toEqual({currentView: 'firm'});
        });

        it('installs the default view and reports the error when views fail to load', async () => {
            failLoads();
            const handleException = vi.spyOn(XH, 'handleException').mockImplementation(() => {});

            const vmm = await createAsync({initialViewSpec: firstGlobalView});

            // Bound models read the value as soon as createAsync resolves.
            expect(vmm.view.isDefault).toBe(true);
            expect(vmm.getValue()).toEqual({});
            expect(handleException).toHaveBeenCalledOnce();
        });

        it("leaves the user's saved current view in place when views fail to load", async () => {
            setState({currentView: 'mine'});
            failLoads();
            vi.spyOn(XH, 'handleException').mockImplementation(() => {});

            await createAsync();
            await hoistCore.settleAsync();

            expect(jsonBlobs.viewState(TYPE).currentView).toBe('mine');
            expect(hoistCore.requestsTo('xhView/updateState')).toHaveLength(0);
        });
    });

    describe('manageGlobal', () => {
        // e8004e92f (v88) - defaults from the server's check of xhJsonBlobConfig.globalWriteRoles.
        it.each<[string, boolean, boolean, boolean]>([
            ['is true when the server allows it', true, undefined, true],
            ['is false when the config disables it', true, false, false],
            ['is false when the server denies it, even if the config allows', false, true, false],
            // hoist-core < v42 sends no answer.
            ['falls back to the config when the server sends no answer', undefined, true, true],
            ['is false when neither the server nor config allows it', undefined, undefined, false]
        ])('%s', async (_, fromServer, config, expected) => {
            if (fromServer === undefined) {
                hoistCore.route('GET', 'xhView/allData', () => ({
                    state: {userPinned: {}, autoSave: false},
                    views: []
                }));
            } else {
                allowGlobalWrites(fromServer);
            }
            const vmm = await createAsync({manageGlobal: config});

            expect(vmm.manageGlobal).toBe(expected);
        });
    });

    describe('defaultViewName', () => {
        it.each<[string, Partial<ViewManagerConfig>, string]>([
            ['joins defaultDisplayName and typeDisplayName', {}, 'Default Portfolio Grid'],
            ['uses a custom defaultDisplayName', {defaultDisplayName: 'new'}, 'New Portfolio Grid'],
            ['takes a full label from config', {defaultViewName: 'Default'}, 'Default']
        ])('%s', async (_, config, expected) => {
            const vmm = await createAsync(config);
            expect(vmm.defaultViewName).toBe(expected);
        });

        it('names the default view in the auto-save reason', async () => {
            setState({currentView: null, autoSave: true});
            const vmm = await createAsync({defaultViewName: 'Default'});

            expect(vmm.view.isDefault).toBe(true);
            expect(vmm.autoSaveUnavailableReason).toBe('Cannot auto-save Default.');
        });
    });

    describe('setValue', () => {
        it('tracks unsaved changes against the value of the current view', async () => {
            setState({currentView: 'mine'});
            const vmm = await createAsync();

            vmm.setValue({sortBy: 'name'});
            expect(vmm.isValueDirty).toBe(true);
            expect(vmm.getValue()).toEqual({sortBy: 'name'});

            // Values are compared as JSON, so keys with undefined values are not a change.
            vmm.setValue({sortBy: 'pnl', groupBy: undefined});
            expect(vmm.isValueDirty).toBe(false);
            expect(vmm.getValue()).toEqual({sortBy: 'pnl'});
        });

        it('preserves unsaved changes when the page reloads', async () => {
            setState({currentView: 'mine'});
            const vmm = await createAsync();
            vmm.setValue({sortBy: 'name'});

            const reloaded = await createAsync();
            expect(reloaded.view.value).toEqual({sortBy: 'pnl'});
            expect(reloaded.isValueDirty).toBe(true);
            expect(reloaded.getValue()).toEqual({sortBy: 'name'});
        });
    });

    describe('selectViewAsync', () => {
        it('confirms before discarding unsaved changes to an owned view', async () => {
            setState({currentView: 'mine'});
            const vmm = await createAsync(),
                confirm = vi.spyOn(XH, 'confirm').mockResolvedValueOnce(false);
            vmm.setValue({sortBy: 'name'});

            await vmm.selectViewAsync('firm');
            expect(confirm).toHaveBeenCalledOnce();
            expect(vmm.view.token).toBe('mine');
            expect(vmm.isValueDirty).toBe(true);

            confirm.mockResolvedValueOnce(true);
            await vmm.selectViewAsync('firm');
            expect(vmm.view.token).toBe('firm');
            expect(vmm.getValue()).toEqual({sortBy: 'sector'});
            expect(hoistCore.requestsTo('xhView/get').at(-1).query).toEqual({token: 'firm'});
        });

        // 90.0.0 - a slower, earlier view load replaced a later one.
        describe('when selections overlap', () => {
            beforeEach(() => addDeskViews());

            it('applies the view selected last when an earlier selection loads after it', async () => {
                const vmm = await createAsync(),
                    model = createGroupingModel(vmm),
                    {release} = holdView('east');
                vi.useFakeTimers();

                const east = vmm.selectViewAsync('east');
                await vmm.selectViewAsync('west');
                expect(vmm.selectTask.isPending).toBe(false);

                release();
                await east;
                await vi.advanceTimersByTimeAsync(250);

                expect(vmm.view.token).toBe('west');
                expect(model.groupBy).toBe('desk');
                expect(vmm.isValueDirty).toBe(false);
            });

            it('ignores the failure of a selection overtaken by a later one', async () => {
                const vmm = await createAsync();
                failNextView('east');
                const {release} = holdView('east');

                const east = vmm.selectViewAsync('east');
                await vmm.selectViewAsync('west');
                release();

                await expect(east).resolves.toBeUndefined();
                expect(vmm.view.token).toBe('west');
            });

            it('reports the failure of the latest selection', async () => {
                const vmm = await createAsync(),
                    {release} = holdView('east');
                failNextView('west');

                const east = vmm.selectViewAsync('east'),
                    west = await vmm.selectViewAsync('west').then(
                        () => 'loaded',
                        () => 'failed'
                    );
                release();
                await east;

                expect(west).toBe('failed');
                expect(vmm.view.token).not.toBe('east');
            });
        });
    });

    // 90.0.0 - a refresh reloaded the prior view over a newer selection.
    describe('refreshAsync', () => {
        beforeEach(() => addDeskViews());

        it('keeps a selection that loads during a refresh over an update to the prior view', async () => {
            setState({currentView: 'east'});
            const vmm = await createAsync();
            jsonBlobs.get('east').lastUpdated += 1000;

            const {release} = holdRequests('xhView/allData'),
                refresh = vmm.refreshAsync();
            await vmm.selectViewAsync('west');
            release();
            await refresh;
            await hoistCore.settleAsync();

            expect(vmm.view.token).toBe('west');
        });

        it('keeps a selection still loading over a refresh that finds the current view updated', async () => {
            setState({currentView: 'east'});
            const vmm = await createAsync();
            jsonBlobs.get('east').lastUpdated += 1000;

            const {release} = holdView('west'),
                west = vmm.selectViewAsync('west');
            await vmm.refreshAsync();
            release();
            await west;
            await hoistCore.settleAsync();

            expect(vmm.view.token).toBe('west');
        });

        it('applies pins and auto-save changed elsewhere', async () => {
            setState({currentView: 'east'});
            const vmm = await createAsync();

            setState({userPinned: {west: false}, autoSave: true});
            await vmm.refreshAsync();

            expect(vmm.isUserPinned(findView(vmm, 'west'))).toBe(false);
            expect(vmm.autoSave).toBe(true);
        });

        it('keeps a pin made just before a refresh, and saves it after 500ms', async () => {
            setState({currentView: 'east'});
            const vmm = await createAsync();
            vi.useFakeTimers();

            vmm.userUnpin(findView(vmm, 'west'));
            await vmm.refreshAsync();
            expect(vmm.isUserPinned(findView(vmm, 'west'))).toBe(false);

            await vi.advanceTimersByTimeAsync(500);
            await hoistCore.settleAsync();
            expect(jsonBlobs.viewState(TYPE).userPinned).toEqual({west: false});
        });

        it('keeps a pin made while a refresh fetch is in flight', async () => {
            setState({currentView: 'east'});
            const vmm = await createAsync();

            const {arrived, release} = holdRequests('xhView/allData'),
                refresh = vmm.refreshAsync();
            await arrived;
            vmm.userUnpin(findView(vmm, 'west'));
            release();
            await refresh;

            expect(vmm.isUserPinned(findView(vmm, 'west'))).toBe(false);
        });

        it('keeps a pin whose write is in flight when a refresh fetch is sent', async () => {
            setState({currentView: 'east'});
            const vmm = await createAsync();
            vi.useFakeTimers();

            const {arrived, release} = holdRequests('xhView/updateState');
            vmm.userUnpin(findView(vmm, 'west'));
            await vi.advanceTimersByTimeAsync(500);
            await arrived;
            await vmm.refreshAsync();
            release();
            await hoistCore.settleAsync();

            expect(vmm.isUserPinned(findView(vmm, 'west'))).toBe(false);
            expect(jsonBlobs.viewState(TYPE).userPinned).toEqual({west: false});
        });

        it('keeps an auto-save change whose write is in flight when a refresh is sent', async () => {
            setState({currentView: 'east'});
            const vmm = await createAsync();
            vi.useFakeTimers();

            const {arrived, release} = holdRequests('xhView/updateState');
            vmm.autoSave = true;
            await vi.advanceTimersByTimeAsync(500);
            await arrived;
            await vmm.refreshAsync();
            release();
            await hoistCore.settleAsync();

            expect(vmm.autoSave).toBe(true);
            expect(jsonBlobs.viewState(TYPE).autoSave).toBe(true);
        });
    });

    describe('user state writes', () => {
        beforeEach(() => addDeskViews());

        it('writes changes made within 500ms of each other as one', async () => {
            setState({currentView: 'east'});
            const vmm = await createAsync();
            vi.useFakeTimers();

            vmm.autoSave = true;
            await vi.advanceTimersByTimeAsync(400);
            vmm.userUnpin(findView(vmm, 'west'));
            await vi.advanceTimersByTimeAsync(400);
            expect(hoistCore.requestsTo('xhView/updateState')).toHaveLength(0);

            await vi.advanceTimersByTimeAsync(100);
            await hoistCore.settleAsync();
            expect(hoistCore.requestsTo('xhView/updateState').map(it => it.json)).toEqual([
                {userPinned: {west: false}, autoSave: true}
            ]);
        });

        it('writes only the keys that changed, keeping a pin made in another tab', async () => {
            setState({currentView: 'east'});
            const vmm = await createAsync();
            vi.useFakeTimers();

            setState({currentView: 'east', userPinned: {west: false}});
            vmm.autoSave = true;
            await vi.advanceTimersByTimeAsync(500);
            await hoistCore.settleAsync();

            expect(hoistCore.requestsTo('xhView/updateState').map(it => it.json)).toEqual([
                {autoSave: true}
            ]);
            expect(jsonBlobs.viewState(TYPE)).toMatchObject({
                userPinned: {west: false},
                autoSave: true
            });
        });

        it('logs a failed write, and the next refresh applies the server value', async () => {
            setState({currentView: 'east'});
            const vmm = await createAsync();

            vi.useFakeTimers();

            failNextStateWrite();
            vmm.autoSave = true;
            await vi.advanceTimersByTimeAsync(500);
            await hoistCore.settleAsync();
            expect(vmm.autoSave).toBe(true);
            expect(jsonBlobs.viewState(TYPE).autoSave).toBe(false);

            await vmm.refreshAsync();
            expect(vmm.autoSave).toBe(false);
        });
    });

    describe('persistCurrentView', () => {
        beforeEach(() => addDeskViews());

        const stateWrites = () => hoistCore.requestsTo('xhView/updateState').map(it => it.json);

        it('opens on initialViewSpec and never writes its current view when false', async () => {
            setState({currentView: 'east'});
            const vmm = await createAsync({
                persistCurrentView: false,
                initialViewSpec: firstGlobalView
            });
            expect(vmm.view.token).toBe('firm');
            vi.useFakeTimers();

            await vmm.selectViewAsync('west');
            await vi.advanceTimersByTimeAsync(500);
            await hoistCore.settleAsync();

            expect(stateWrites()).toEqual([]);
            expect(jsonBlobs.viewState(TYPE).currentView).toBe('east');
        });

        it('still writes pins and auto-save when false', async () => {
            const vmm = await createAsync({persistCurrentView: false});
            vi.useFakeTimers();

            vmm.autoSave = true;
            await vi.advanceTimersByTimeAsync(500);
            await hoistCore.settleAsync();

            expect(stateWrites()).toEqual([{autoSave: true}]);
        });

        it('writes the current view once turned on, and stops once turned off', async () => {
            const vmm = await createAsync({persistCurrentView: false});
            vi.useFakeTimers();
            await vmm.selectViewAsync('west');

            vmm.persistCurrentView = true;
            await vi.advanceTimersByTimeAsync(500);
            await hoistCore.settleAsync();
            expect(stateWrites()).toEqual([{currentView: 'west'}]);

            vmm.persistCurrentView = false;
            await vmm.selectViewAsync('east');
            await vi.advanceTimersByTimeAsync(500);
            await hoistCore.settleAsync();
            expect(stateWrites()).toEqual([{currentView: 'west'}]);
        });
    });

    describe('saveAsync', () => {
        it('writes unsaved changes to the current view', async () => {
            setState({currentView: 'mine'});
            const vmm = await createAsync(),
                toast = vi.spyOn(XH, 'successToast').mockImplementation(() => null);
            vmm.setValue({sortBy: 'name'});

            await vmm.saveAsync();

            const [req] = hoistCore.requestsTo('xhView/updateValue');
            expect(req.query).toEqual({token: 'mine'});
            expect(req.json).toEqual({sortBy: 'name'});
            expect(vmm.isValueDirty).toBe(false);
            expect(vmm.view.value).toEqual({sortBy: 'name'});
            expect(toast).toHaveBeenCalledOnce();
        });

        it('keeps changes made while a save is in flight', async () => {
            setState({currentView: 'mine'});
            const vmm = await createAsync();
            vi.spyOn(XH, 'successToast').mockImplementation(() => null);
            vmm.setValue({sortBy: 'name'});

            const {arrived, release} = holdRequests('xhView/updateValue'),
                save = vmm.saveAsync();
            await arrived;
            vmm.setValue({sortBy: 'size'});
            release();
            await save;

            expect(vmm.view.value).toEqual({sortBy: 'name'});
            expect(vmm.getValue()).toEqual({sortBy: 'size'});
            expect(vmm.isValueDirty).toBe(true);
        });

        it('confirms before overwriting a view saved elsewhere since it was loaded', async () => {
            setState({currentView: 'mine'});
            const vmm = await createAsync(),
                confirm = vi.spyOn(XH, 'confirm').mockResolvedValue(false);
            vmm.setValue({sortBy: 'name'});
            jsonBlobs.get('mine').lastUpdated += 60_000;

            await vmm.saveAsync();

            expect(confirm).toHaveBeenCalledOnce();
            expect(hoistCore.requestsTo('xhView/updateValue')).toHaveLength(0);
            expect(vmm.isValueDirty).toBe(true);
        });

        it('confirms before changing a global view for all users', async () => {
            setState({currentView: 'firm'});
            allowGlobalWrites(true);
            const vmm = await createAsync(),
                confirm = vi.spyOn(XH, 'confirm').mockResolvedValue(false);
            vmm.setValue({sortBy: 'name'});

            await vmm.saveAsync();

            expect(confirm).toHaveBeenCalledOnce();
            expect(hoistCore.requestsTo('xhView/updateValue')).toHaveLength(0);
        });
    });

    describe('autoSave', () => {
        it('saves changes to an owned view once they have settled for 2s', async () => {
            setState({currentView: 'mine', autoSave: true});
            const vmm = await createAsync();
            vi.useFakeTimers();

            vmm.setValue({sortBy: 'name'});
            await vi.advanceTimersByTimeAsync(1000);
            vmm.setValue({sortBy: 'size'});
            await vi.advanceTimersByTimeAsync(1999);
            expect(hoistCore.requestsTo('xhView/updateValue')).toHaveLength(0);

            await vi.advanceTimersByTimeAsync(1);
            await vi.waitFor(() => expect(vmm.isValueDirty).toBe(false));
            const reqs = hoistCore.requestsTo('xhView/updateValue');
            expect(reqs.map(it => it.json)).toEqual([{sortBy: 'size'}]);
        });

        it('keeps changes made while an auto-save is in flight', async () => {
            setState({currentView: 'mine', autoSave: true});
            const vmm = await createAsync();
            vi.useFakeTimers();

            vmm.setValue({sortBy: 'name'});
            const {arrived, release} = holdRequests('xhView/updateValue');
            await vi.advanceTimersByTimeAsync(2000);
            await arrived;

            vmm.setValue({sortBy: 'size'});
            release();
            await vi.waitFor(() => expect(vmm.saveTask.isPending).toBe(false));

            expect(vmm.view.value).toEqual({sortBy: 'name'});
            expect(vmm.getValue()).toEqual({sortBy: 'size'});
            expect(vmm.isValueDirty).toBe(true);
        });

        // 90.0.0 - a save that landed after a view switch reinstalled the prior view.
        it('keeps the newly selected view when an auto-save of the prior view lands after it', async () => {
            setState({currentView: 'mine', autoSave: true});
            const vmm = await createAsync();
            vi.useFakeTimers();

            vmm.setValue({sortBy: 'name'});
            const {arrived, release} = holdRequests('xhView/updateValue', {once: true});
            await vi.advanceTimersByTimeAsync(2000);
            await arrived;

            // Selecting a view saves the change again before it loads the view.
            await vmm.selectViewAsync('firm');
            const {lastUpdated} = findView(vmm, 'mine');

            // The held save lands last, and is recorded in the views list. Views list times in
            // whole seconds, so wait one before the save lands to give it a later time.
            await vi.advanceTimersByTimeAsync(1000);
            release();
            await vi.waitFor(() =>
                expect(findView(vmm, 'mine').lastUpdated).toBeGreaterThan(lastUpdated)
            );
            await vi.advanceTimersByTimeAsync(2000);

            expect(vmm.view.token).toBe('firm');
            expect(vmm.isValueDirty).toBe(false);
            expect(jsonBlobs.get('mine').value).toEqual({sortBy: 'name'});
        });
    });

    describe('saveAsAsync', () => {
        it('creates a view and selects it', async () => {
            const vmm = await createAsync(),
                toast = vi.spyOn(XH, 'successToast').mockImplementation(() => null);
            const spec = {
                name: 'Rates Desk',
                group: 'Desks',
                description: 'Rates positions',
                isShared: true,
                isGlobal: false,
                value: {sortBy: 'dv01'}
            };

            await vmm.saveAsAsync(spec);

            const [req] = hoistCore.requestsTo('xhView/create');
            expect(req.json).toEqual({type: 'portfolioGrid', ...spec});
            expect(vmm.view.name).toBe('Rates Desk');
            expect(vmm.view.isShared).toBe(true);
            expect(vmm.getValue()).toEqual({sortBy: 'dv01'});
            expect(vmm.ownedViews.map(it => it.name)).toContain('Rates Desk');
            expect(toast).toHaveBeenCalledOnce();
        });
    });

    describe('deleteViewsAsync', () => {
        it('deletes views by token, then selects initialViewSpec if the current view was deleted', async () => {
            addView('mine2', 'My Risk');
            setState({currentView: 'mine'});
            const vmm = await createAsync({initialViewSpec: firstGlobalView});

            await vmm.deleteViewsAsync(vmm.ownedViews);

            const [req] = hoistCore.requestsTo('xhView/delete');
            expect(req.query).toEqual({tokens: 'mine,mine2'});
            expect(vmm.views.map(it => it.token).sort()).toEqual(['bobs', 'firm']);
            expect(vmm.view.token).toBe('firm');
        });
    });

    describe('instances of one type', () => {
        beforeEach(() => vi.spyOn(XH, 'successToast').mockImplementation(() => null));

        const onView = (token: string) => (views: ViewInfo[]) =>
            views.find(it => it.token === token);

        const loadsOf = (vmm: ViewManagerModel) =>
            hoistCore
                .requestsTo('xhView/allData')
                .filter(it => it.query.viewInstance === vmm.instance);

        // Models join `XH.getModels()` a tick after construction, and the fake server answers sooner.
        const createInstanceAsync = async (config: Partial<ViewManagerConfig>) => {
            const ret = await createAsync(config);
            await wait();
            return ret;
        };

        it('show a view saved by another instance', async () => {
            const a = await createInstanceAsync({instance: 'a', initialViewSpec: onView('mine')}),
                b = await createInstanceAsync({instance: 'b', initialViewSpec: onView('mine')});

            // A view's lastUpdated is kept to the second - save in a later one than the load.
            vi.useFakeTimers({toFake: ['Date']});
            vi.setSystemTime(Date.now() + 2 * SECONDS);
            a.setValue({sortBy: 'name'});
            await a.saveAsync();

            await vi.waitFor(() => expect(b.getValue()).toEqual({sortBy: 'name'}));
        });

        it('list a view created or deleted by another instance', async () => {
            const a = await createInstanceAsync({instance: 'a'}),
                b = await createInstanceAsync({instance: 'b', initialViewSpec: firstGlobalView});

            await a.saveAsAsync({
                name: 'Rates Desk',
                group: null,
                description: null,
                isShared: false,
                isGlobal: false,
                value: {}
            });
            await vi.waitFor(() => expect(names(b.views)).toContain('Rates Desk'));

            await a.deleteViewsAsync([findView(a, 'mine')]);
            await vi.waitFor(() => expect(names(b.views)).not.toContain('My Positions'));
        });

        it('move off a view deleted by another instance, to its initialViewSpec', async () => {
            const mineElseFirm = (views: ViewInfo[]) =>
                    onView('mine')(views) ?? onView('firm')(views),
                a = await createInstanceAsync({instance: 'a', initialViewSpec: onView('mine')}),
                b = await createInstanceAsync({instance: 'b', initialViewSpec: mineElseFirm});
            expect(b.view.token).toBe('mine');

            await a.deleteViewsAsync([findView(a, 'mine')]);

            await vi.waitFor(() => expect(b.view.token).toBe('firm'));
        });

        it('refresh only the instances showing a view after its auto-save', async () => {
            setState({autoSave: true});
            const a = await createInstanceAsync({instance: 'a', initialViewSpec: onView('mine')}),
                b = await createInstanceAsync({instance: 'b', initialViewSpec: onView('mine')}),
                c = await createInstanceAsync({instance: 'c', initialViewSpec: onView('firm')});
            hoistCore.clearRequests();
            vi.useFakeTimers();

            a.setValue({sortBy: 'name'});
            await vi.advanceTimersByTimeAsync(2000);

            await vi.waitFor(() => expect(loadsOf(b)).toHaveLength(1));
            expect(loadsOf(c)).toHaveLength(0);
        });

        it('skip an instance that is still initializing', async () => {
            const a = await createInstanceAsync({instance: 'a', initialViewSpec: onView('mine')});
            const {arrived, release} = holdRequests('xhView/allData', {once: true}),
                bCreated = createAsync({instance: 'b'});
            await arrived;
            await wait();

            const refresh = vi.spyOn(ViewManagerModel.prototype, 'refreshAsync');
            onTestFinished(() => refresh.mockRestore());
            a.setValue({sortBy: 'name'});
            await a.saveAsync();
            release();
            const b = await bCreated;

            expect(refresh.mock.contexts).not.toContain(b);
        });

        it('show a pin changed by another instance', async () => {
            const a = await createInstanceAsync({instance: 'a'}),
                b = await createInstanceAsync({instance: 'b'});

            a.userUnpin(findView(a, 'mine'));

            await vi.waitFor(() => expect(b.userPinned).toEqual({mine: false}), {timeout: 2000});
        });

        it('leave instances of another type alone', async () => {
            const a = await createInstanceAsync({instance: 'a', initialViewSpec: onView('mine')});
            await createInstanceAsync({type: 'otherType'});
            const otherLoads = () =>
                hoistCore.requestsTo('xhView/allData').filter(it => it.query.type === 'otherType');
            expect(otherLoads()).toHaveLength(1);

            a.setValue({sortBy: 'name'});
            await a.saveAsync();
            await hoistCore.settleAsync();

            expect(otherLoads()).toHaveLength(1);
        });
    });

    describe('validateViewNameAsync', () => {
        it.each<[string, string, string, boolean, boolean]>([
            ['rejects a blank name', '  ', null, false, false],
            ['rejects the name of an owned view', ' My Positions ', null, false, false],
            [
                'accepts the current name of a view being renamed',
                'My Positions',
                'mine',
                false,
                true
            ],
            ["accepts the name of another user's shared view", 'Bob Risk', null, false, true],
            [
                'accepts the name of a global view for a personal view',
                'Firm Standard',
                null,
                false,
                true
            ],
            // 72.0.0 (2d7e67aa6) - global view names were not checked against other global views.
            [
                'rejects the name of a global view for a global view',
                'Firm Standard',
                null,
                true,
                false
            ]
        ])('%s', async (_, name, token, isGlobal, isValid) => {
            const vmm = await createAsync(),
                existing = vmm.views.find(it => it.token === token) ?? null;

            const error = await vmm.validateViewNameAsync(name, existing, isGlobal);
            expect(error).toEqual(isValid ? null : expect.any(String));
        });
    });

    describe('views', () => {
        it('classifies views as owned, shared with the user, or global', async () => {
            addView('desk', 'Desk View', {group: ' Desks / Rates '});
            const vmm = await createAsync();

            expect(names(vmm.ownedViews)).toEqual(['My Positions', 'Desk View']);
            expect(names(vmm.sharedViews)).toEqual(['Bob Risk']);
            expect(names(vmm.globalViews)).toEqual(['Firm Standard']);
            // Groups typed before paths were normalized still group together.
            expect(vmm.views.find(it => it.token === 'desk').group).toBe('Desks/Rates');
        });

        it('pins owned and global views by default, and saves user pins after 500ms', async () => {
            setState({currentView: 'mine', userPinned: {firm: false}});
            const vmm = await createAsync();
            expect(names(vmm.pinnedViews)).toEqual(['My Positions']);

            vi.useFakeTimers();
            vmm.userPin(vmm.views.find(it => it.token === 'bobs'));
            expect(names(vmm.pinnedViews)).toEqual(['My Positions', 'Bob Risk']);
            await vi.advanceTimersByTimeAsync(499);
            expect(hoistCore.requestsTo('xhView/updateState')).toHaveLength(0);
            await vi.advanceTimersByTimeAsync(1);
            await hoistCore.settleAsync();

            const reqs = hoistCore.requestsTo('xhView/updateState');
            expect(reqs).toHaveLength(1);
            expect(reqs[0].json).toEqual({userPinned: {firm: false, bobs: true}});
        });
    });

    describe('persistWith', () => {
        it('applies the selected view to bound models, and records their changes', async () => {
            setState({currentView: 'mine'});
            const vmm = await createAsync();
            class PositionsModel extends HoistModel {
                // No write debounce, so changes reach the view manager as they are made.
                override persistWith = {viewManagerModel: vmm, debounce: 0};
                @bindable @persist accessor sortBy = 'symbol';
            }
            const model = new PositionsModel();
            onTestFinished(() => model.destroy());
            expect(model.sortBy).toBe('pnl');

            await vmm.selectViewAsync('firm');
            expect(model.sortBy).toBe('sector');

            // The in-code default view restores the model's own initial state.
            await vmm.selectViewAsync(null);
            expect(model.sortBy).toBe('symbol');

            model.sortBy = 'name';
            expect(vmm.isValueDirty).toBe(true);
            expect(vmm.getValue()).toEqual({sortBy: 'name'});
        });

        // 90.0.0 - a write pending at a view switch landed in the new view.
        describe('when views are selected in quick succession', () => {
            beforeEach(() => addDeskViews());

            it('keeps a change made in the prior view out of the new one', async () => {
                const vmm = await createAsync(),
                    // A settleTime, as dashboards use, skips the write of the incoming view's
                    // state, which would otherwise replace the pending one.
                    model = createGroupingModel(vmm, {settleTime: 1000});
                await vmm.selectViewAsync('east');

                vi.useFakeTimers();
                await vi.advanceTimersByTimeAsync(1001);
                model.groupBy = 'trader';
                await vmm.selectViewAsync('west');
                await vi.advanceTimersByTimeAsync(250);

                expect(model.groupBy).toBe('desk');
                expect(vmm.isValueDirty).toBe(false);
                expect(vmm.getValue()).toEqual({groupBy: 'desk'});
            });

            it('applies the new view to a model rebuilt across the switch', async () => {
                const vmm = await createAsync();
                vi.useFakeTimers();

                // Applying a view queues a write of the model's state. The model is destroyed, as
                // when its component unmounts, while that write is still pending.
                const prior = createGroupingModel(vmm);
                await vmm.selectViewAsync('east');
                prior.destroy();
                await vmm.selectViewAsync('west');
                const model = createGroupingModel(vmm);
                await vi.advanceTimersByTimeAsync(250);

                expect(model.groupBy).toBe('desk');
                expect(vmm.isValueDirty).toBe(false);
                expect(createGroupingModel(vmm).groupBy).toBe('desk');
            });

            it('keeps a change made in the prior view out of the new one when its model is destroyed', async () => {
                const vmm = await createAsync(),
                    model = createGroupingModel(vmm, {settleTime: 1000});
                await vmm.selectViewAsync('east');

                vi.useFakeTimers();
                await vi.advanceTimersByTimeAsync(1001);
                model.groupBy = 'trader';
                await vmm.selectViewAsync('west');
                model.destroy();
                expect(vmm.getValue()).toEqual({groupBy: 'desk'});

                await vi.advanceTimersByTimeAsync(250);
                expect(vmm.isValueDirty).toBe(false);
            });
        });
    });
});

//------------------
// Test support
//------------------
const TYPE = 'portfolioGrid';

async function createAsync(config: Partial<ViewManagerConfig> = {}): Promise<ViewManagerModel> {
    const ret = await ViewManagerModel.createAsync({type: TYPE, ...config});
    onTestFinished(() => ret.destroy());
    return ret;
}

/** Two views that group by different fields. */
function addDeskViews() {
    addView('east', 'East Desks', {value: {groupBy: 'region'}});
    addView('west', 'West Desks', {value: {groupBy: 'desk'}});
}

/** A model bound to a view manager, writing its changes with the default 250ms debounce. */
function createGroupingModel(vmm: ViewManagerModel, opts: PersistOptions = {}) {
    class GroupingModel extends HoistModel {
        override persistWith = {viewManagerModel: vmm, ...opts};
        @bindable @persist accessor groupBy = 'none';
    }
    const ret = new GroupingModel();
    onTestFinished(() => ret.destroy());
    return ret;
}

function findView(vmm: ViewManagerModel, token: string): ViewInfo {
    return vmm.views.find(it => it.token === token);
}

function firstGlobalView(views: ViewInfo[]): ViewInfo {
    return views.find(it => it.isGlobal);
}

function names(views: ViewInfo[]): string[] {
    return views.map(it => it.name);
}

function addView(token: string, name: string, spec: PlainObject = {}) {
    hoistCore.jsonBlobs.addView({type: TYPE, token, name, ...spec});
}

function setState(state: PlainObject) {
    hoistCore.jsonBlobs.setViewState(TYPE, state);
}

/** Answer every `xhView/allData` in this test with a server error. */
function failLoads() {
    hoistCore.route('GET', 'xhView/allData', () =>
        hoistError(500, {message: 'Database unavailable'})
    );
}

/** Answer the next `xhView/updateState` with a server error. */
function failNextStateWrite() {
    let failed = false;
    server.use(
        http.post(xhUrl('xhView/updateState'), () => {
            if (failed) return;
            failed = true;
            return hoistError(500, {message: 'Database unavailable'});
        })
    );
}

/** Let - or stop - any user write global views of this type, for this test only. */
function allowGlobalWrites(allow: boolean) {
    const {jsonBlobs} = hoistCore,
        prev = jsonBlobs.globalWriteRoles;
    jsonBlobs.globalWriteRoles = {[TYPE]: allow ? ['*'] : []};
    onTestFinished(() => {
        jsonBlobs.globalWriteRoles = prev;
    });
}

/**
 * Hold requests to a path until released, then let the fake serve them. `arrived` resolves when
 * the first held request arrives - the fake records a request only once it serves it. With `once`,
 * only the first request is held, and later ones go straight through.
 */
function holdRequests(
    path: string,
    {once = false, filter}: {once?: boolean; filter?: (req: Request) => boolean} = {}
): {arrived: Promise<void>; release: () => void} {
    let onArrived: () => void,
        release: () => void,
        held = false;
    const arrived = new Promise<void>(resolve => (onArrived = resolve)),
        gate = new Promise<void>(resolve => (release = resolve));
    server.use(
        http.all(xhUrl(path), async ({request}) => {
            if (once && held) return;
            if (filter && !filter(request)) return;
            held = true;
            onArrived();
            await gate;
            // Return nothing, so the request falls through to the next handler and the fake.
        })
    );
    return {arrived, release};
}

/** Hold fetches of one view until released. Fetches of other views go through. */
function holdView(token: string): {arrived: Promise<void>; release: () => void} {
    return holdRequests('xhView/get', {filter: req => viewToken(req) === token});
}

/**
 * Answer the next fetch of one view with a server error. Call it before {@link holdView} for the
 * same view, so a held fetch fails once released.
 */
function failNextView(token: string) {
    let failed = false;
    server.use(
        http.get(xhUrl('xhView/get'), ({request}) => {
            if (failed || viewToken(request) !== token) return;
            failed = true;
            return hoistError(500, {message: 'Database unavailable'});
        })
    );
}

/** The token of a view fetch, read from its query string. */
function viewToken(req: Request): string {
    return new URL(req.url).searchParams.get('token');
}
