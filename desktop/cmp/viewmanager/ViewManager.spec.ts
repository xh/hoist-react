/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {ViewManagerConfig} from '@xh/hoist/cmp/viewmanager';
import {ViewManagerModel} from '@xh/hoist/cmp/viewmanager';
import {ViewManager, viewManager} from '@xh/hoist/desktop/cmp/viewmanager';
import {hoistCore, initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen, waitFor, within} from '@testing-library/react';
import {beforeAll, beforeEach, describe, expect, it, onTestFinished} from 'vitest';

/** The desktop ViewManager's menu button, which every app with saved views shows. */
describe('ViewManager', () => {
    const TYPE = 'portfolioGrid';

    beforeAll(() => initTestAppAsync());

    beforeEach(() => {
        hoistCore.jsonBlobs.clear();
        hoistCore.jsonBlobs.addView({
            type: TYPE,
            token: 'mine',
            name: 'My Positions',
            value: {sortBy: 'pnl'}
        });
        hoistCore.jsonBlobs.setViewState(TYPE, {currentView: 'mine'});
    });

    const createAsync = async (config: Partial<ViewManagerConfig> = {}) => {
        const ret = await ViewManagerModel.createAsync({type: TYPE, ...config});
        onTestFinished(() => ret.destroy());
        return ret;
    };

    const openMenuAsync = async () => {
        fireEvent.click(await screen.findByRole('button', {name: /My Positions/}));
        await screen.findByText('Save As...');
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

    it('offers Show Changes on its menu when enableShowChanges is true', async () => {
        render(viewManager({model: await createAsync({enableShowChanges: true})}));
        await openMenuAsync();

        expect(screen.queryByText('Show Changes...')).toBeTruthy();
    });

    it('leaves Show Changes off its menu by default', async () => {
        render(viewManager({model: await createAsync()}));
        await openMenuAsync();

        expect(screen.queryByText('Show Changes...')).toBeNull();
    });

    describe('Show Changes dialog', () => {
        const openAsync = async () => {
            const model = await createAsync({enableShowChanges: true});
            model.setValue({sortBy: 'qty'});
            render(viewManager({model, testId: 'vm'}));
            return reopenAsync();
        };

        const reopenAsync = async () => {
            await openMenuAsync();
            fireEvent.click(screen.getByText('Show Changes...'));
            return screen.findByRole('dialog', {name: /Unsaved changes to/});
        };

        const closeAsync = async () => {
            fireEvent.click(screen.getByTestId('vm-changes-dialog-close-btn'));
            await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
        };

        it('compares the saved value of the view with its unsaved value', async () => {
            const dialog = await openAsync();
            expect(await within(dialog).findByText('1 difference')).toBeTruthy();

            // The tree needs ag-Grid enterprise, so read the values from the text mode.
            fireEvent.click(within(dialog).getByRole('radio', {name: 'Text'}));
            const [saved, unsaved] = await within(dialog).findAllByRole('textbox');
            expect(saved.textContent).toContain('"sortBy": "pnl"');
            expect(unsaved.textContent).toContain('"sortBy": "qty"');
        });

        it('stays maximized when closed and opened again', async () => {
            const dialog = await openAsync();
            fireEvent.click(within(dialog).getByRole('button', {name: 'Maximize'}));
            await closeAsync();

            const reopened = await reopenAsync();
            expect(within(reopened).getByRole('button', {name: 'Restore'})).toBeTruthy();
        });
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
