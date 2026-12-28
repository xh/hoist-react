/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {RouterModel} from '@xh/hoist/appcontainer/RouterModel';
import {wait} from '@xh/hoist/promise';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';

/**
 * OverlayBackStack makes browser Back close the topmost open overlay in a mobile app. It adds
 * entries to the history that the router also writes to, so a break here strands users on a page or
 * moves them off one with a form still open. Runs with a real router over jsdom's history.
 */
describe('OverlayBackStack', () => {
    let model: RouterModel;

    beforeEach(() => {
        window.history.pushState(null, '', '/start');
        model = new RouterModel();
        model.addRoutes([
            {name: 'start', path: '/start'},
            {name: 'list', path: '/list'},
            {name: 'detail', path: '/detail'}
        ]);
        model.router.start();
        model.router.navigate('list');
    });

    afterEach(() => {
        model.router.stop();
        model.destroy();
    });

    it('closes the topmost layer on Back, one per press, before the page changes', async () => {
        const dialog = openLayer(),
            menu = openLayer();

        await backAsync();
        expect(menu.close).toHaveBeenCalledOnce();
        expect(dialog.close).not.toHaveBeenCalled();

        await backAsync();
        expect(dialog.close).toHaveBeenCalledOnce();
        expect(route()).toBe('list');

        await backAsync();
        expect(route()).toBe('start');
    });

    it('takes a single Back to leave the page after a layer closed by its own button', async () => {
        openLayer().remove();
        await backAsync();
        expect(route()).toBe('start');
    });

    it('closes the layer beneath with a single Back after the top one closed by its own button', async () => {
        const dialog = openLayer();
        openLayer().remove();

        await backAsync();
        expect(dialog.close).toHaveBeenCalledOnce();
        expect(route()).toBe('list');
    });

    it('asks again on each Back while a layer stays open', async () => {
        const close = vi.fn();
        model.overlayBackStack.add(close);

        await backAsync();
        await backAsync();
        expect(close).toHaveBeenCalledTimes(2);
        expect(route()).toBe('list');
    });

    it('leaves one Back per page after a layer navigates as it closes', async () => {
        const dialog = openLayer(),
            menu = openLayer();
        menu.remove();
        dialog.remove();
        model.router.navigate('detail');
        expect(route()).toBe('detail');

        await backAsync();
        expect(route()).toBe('list');
        await backAsync();
        expect(route()).toBe('start');
    });

    it('still closes a layer that stays open across a route change', async () => {
        const dialog = openLayer();
        model.router.navigate('detail');
        await wait(150);

        await backAsync();
        expect(dialog.close).toHaveBeenCalledOnce();
        expect(route()).toBe('detail');

        await backAsync();
        expect(route()).toBe('list');
    });

    it('ignores Forward to the entry of a closed layer', async () => {
        openLayer();
        await backAsync();
        window.history.forward();
        await wait(200);
        expect(route()).toBe('list');

        await backAsync();
        expect(route()).toBe('start');
    });

    //------------------
    // Helpers
    //------------------
    const route = () => model.currentState.name;

    function openLayer() {
        const close = vi.fn(() => remove()),
            remove = model.overlayBackStack.add(close);
        return {close, remove};
    }

    // jsdom traverses history in a later task, and a skipped entry takes a second traversal.
    async function backAsync() {
        window.history.back();
        await wait(200);
    }
});
