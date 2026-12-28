/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {ViewManagerModel} from '@xh/hoist/cmp/viewmanager';
import {ViewManager, viewManager} from '@xh/hoist/desktop/cmp/viewmanager';
import {hoistCore, initTestAppAsync} from '@xh/hoist/test-support';
import {render, screen} from '@testing-library/react';
import {beforeAll, beforeEach, describe, expect, it, onTestFinished} from 'vitest';

/** The desktop ViewManager's menu button, which every app with saved views shows. */
describe('ViewManager', () => {
    const TYPE = 'portfolioGrid';

    beforeAll(() => initTestAppAsync());

    beforeEach(() => {
        hoistCore.jsonBlobs.clear();
        hoistCore.jsonBlobs.addView({type: TYPE, token: 'mine', name: 'My Positions'});
        hoistCore.jsonBlobs.setViewState(TYPE, {currentView: 'mine'});
    });

    const createAsync = async () => {
        const ret = await ViewManagerModel.createAsync({type: TYPE});
        onTestFinished(() => ret.destroy());
        return ret;
    };

    it('shows the current view on its menu button', async () => {
        render(viewManager({model: await createAsync()}));

        expect(await screen.findByRole('button', {name: /My Positions/})).toBeTruthy();
    });

    it('renders no model attribute on its menu button', async () => {
        render(viewManager({model: await createAsync()}));

        const btn = await screen.findByRole('button', {name: /My Positions/});
        expect(btn.hasAttribute('model')).toBe(false);
    });

    it('takes its app-level prop defaults from ViewManager.defaults, and a prop overrides them', async () => {
        const model = await createAsync();
        ViewManager.defaults.showSaveButton = 'always';
        onTestFinished(() => {
            ViewManager.defaults.showSaveButton = 'whenDirty';
        });

        const {unmount} = render(viewManager({model, testId: 'vm'}));
        await screen.findByRole('button', {name: /My Positions/});
        expect(screen.queryByTestId('vm-save-btn')).toBeTruthy();
        unmount();

        render(viewManager({model, testId: 'vm', showSaveButton: 'never'}));
        await screen.findByRole('button', {name: /My Positions/});
        expect(screen.queryByTestId('vm-save-btn')).toBeNull();
    });
});
