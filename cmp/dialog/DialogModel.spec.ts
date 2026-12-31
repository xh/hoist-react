/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {dialog, DialogModel, type DialogConfig} from '@xh/hoist/cmp/dialog';
import {a, div, input} from '@xh/hoist/cmp/layout';
import type {PersistOptions, PlainObject} from '@xh/hoist/core';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {createPortal} from 'react-dom';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * A dialog the user can resize, move and maximize, and the persistence of those choices. jsdom has
 * no layout, so `setLayout` sets the sizes that a test depends on, and the geometry of a drag is
 * mostly left out.
 */
describe('DialogModel', () => {
    beforeAll(() => initTestAppAsync());

    const open = (model: DialogModel) =>
        dialog({isOpen: true, title: 'Edit', width: 600, onClose: vi.fn(), model});

    it('adds no handles, button or modifiers by default', async () => {
        render(dialog({isOpen: true, title: 'Edit', width: 600}));
        const el = await screen.findByRole('dialog');
        expect(el.className).toBe('xh-dialog');
        expect(el.querySelector('.xh-dialog__resize-handle')).toBeNull();
        expect(screen.queryByLabelText('Maximize')).toBeNull();
    });

    it('takes its config as modelConfig', async () => {
        render(dialog({isOpen: true, title: 'Edit', modelConfig: {resizable: true}}));
        const el = await screen.findByRole('dialog');
        expect(el.querySelectorAll('.xh-dialog__resize-handle')).toHaveLength(8);
    });

    it('shows a title bar with no title only when draggable or maximizable', async () => {
        const {unmount} = render(dialog({isOpen: true, modelConfig: {resizable: true}}));
        const plain = await screen.findByRole('dialog');
        expect(plain.querySelector('.xh-dialog__header')).toBeNull();
        unmount();

        render(dialog({isOpen: true, modelConfig: {draggable: true}}));
        const draggable = await screen.findByRole('dialog');
        expect(draggable.querySelector('.xh-dialog__header')).not.toBeNull();
        expect(draggable.querySelector('h2')).toBeNull();
    });

    it('applies the user size and position over its layout props', async () => {
        setLayout({width: 1400, height: 900});
        const model = createDialog({resizable: true, draggable: true});
        Object.assign(model, {width: 700, x: 20, y: 30});
        render(open(model));
        const el = await screen.findByRole('dialog');
        expect(el.style.width).toBe('700px');
        expect(el.style.left).toBe('20px');
        expect(el.style.top).toBe('30px');
        expect(el.className).toContain('xh-dialog--draggable');
    });

    it('centers a dialog the user has not moved', async () => {
        setLayout({width: 1400, height: 900});
        render(open(createDialog({draggable: true})));
        const el = await screen.findByRole('dialog');
        expect(el.style.left).toBe('');
        expect(el.style.top).toBe('');
    });

    it('stays within a smaller window, and returns to its place in a larger one', async () => {
        const store = new MemoryStore({dialog: {x: 700, y: 500}}),
            model = createDialog({draggable: true, persistWith: store.options}),
            leftTopAsync = async () => {
                const {unmount} = render(open(model)),
                    {left, top} = (await screen.findByRole('dialog')).style;
                unmount();
                return [left, top];
            };

        setLayout({width: 1400, height: 900});
        expect(await leftTopAsync()).toEqual(['700px', '500px']);
        setLayout({width: 800, height: 600});
        expect(await leftTopAsync()).toEqual(['200px', '300px']);
        setLayout({width: 500, height: 200});
        expect(await leftTopAsync()).toEqual(['0px', '0px']);
        setLayout({width: 1400, height: 900});
        expect(await leftTopAsync()).toEqual(['700px', '500px']);

        expect(model).toMatchObject({x: 700, y: 500});
        expect(store.setData).not.toHaveBeenCalled();
    });

    it('moves by a drag on the title bar', async () => {
        setLayout({width: 1400, height: 900});
        const model = createDialog({draggable: true});
        render(open(model));
        const title = await screen.findByText('Edit');

        drag(title, [20, 30]);
        expect(model).toMatchObject({x: 20, y: 30});
        // Once started, a drag follows the pointer all the way back.
        drag(title, [20, 30], [1, 0]);
        expect(model).toMatchObject({x: 1, y: 0});
    });

    it('stays centered on a click that moves the pointer slightly', async () => {
        setLayout({width: 1400, height: 900});
        const model = createDialog({resizable: true, draggable: true});
        render(open(model));
        const el = await screen.findByRole('dialog');

        drag(screen.getByText('Edit'), [0, 0], [1, 2]);
        drag(el.querySelector('.xh-dialog__resize-handle--se'), [0, 0], [1, 2]);
        expect(model).toMatchObject({x: null, y: null, width: null, height: null});
    });

    it('keeps its saved position on a click in a window too small for it', async () => {
        setLayout({width: 800, height: 600});
        const model = createDialog({draggable: true});
        Object.assign(model, {x: 700, y: 500});
        render(open(model));

        drag(await screen.findByText('Edit'), [0, 0], [1, 2]);
        expect(model).toMatchObject({x: 700, y: 500});
    });

    it('drops a margin from a dialog that moves, so it can reach every edge', async () => {
        setLayout({width: 1400, height: 900});
        const model = createDialog({draggable: true});
        render(dialog({isOpen: true, model, margin: 20, style: {marginTop: 5, color: 'red'}}));
        const {style} = await screen.findByRole('dialog');
        expect(style.margin).toBe('');
        expect(style.marginTop).toBe('');
        expect(style.color).toBe('red');

        act(() => Object.assign(model, {x: 20, y: 30}));
        expect([style.marginLeft, style.marginRight]).toEqual(['0px', 'auto']);
        act(() => model.reset());
        expect([style.marginLeft, style.marginRight]).toEqual(['', '']);
    });

    it('fills the window when maximized, and restores its size', async () => {
        const model = createDialog({resizable: true, maximizable: true});
        render(open(model));
        const el = await screen.findByRole('dialog');

        fireEvent.click(screen.getByLabelText('Maximize'));
        expect(el.className).toContain('xh-dialog--maximized');
        expect(el.style.width).toBe('');
        expect(el.querySelector('.xh-dialog__resize-handle')).toBeNull();

        fireEvent.click(screen.getByLabelText('Restore'));
        expect(el.className).not.toContain('xh-dialog--maximized');
        expect(el.style.width).toBe('600px');
    });

    it('restores its own size on a double-click on a resize handle', async () => {
        const model = createDialog({resizable: true, draggable: true});
        Object.assign(model, {width: 700, height: 400, x: 20});
        render(open(model));
        const el = await screen.findByRole('dialog');

        fireEvent.doubleClick(el.querySelector('.xh-dialog__resize-handle--se'));
        expect(model).toMatchObject({width: null, height: null, x: 20});
        expect(el.style.width).toBe('600px');
    });

    it('also centers a dialog that is not draggable on that double-click', async () => {
        const model = createDialog({resizable: true});
        Object.assign(model, {width: 700, x: 50});
        render(open(model));
        const el = await screen.findByRole('dialog');

        fireEvent.doubleClick(el.querySelector('.xh-dialog__resize-handle--e'));
        expect(model).toMatchObject({width: null, x: null});
    });

    it('keeps its content mounted when maximized and restored', async () => {
        const model = createDialog({resizable: true, maximizable: true});
        render(dialog({isOpen: true, model, children: input({'aria-label': 'Name'})}));
        const el = await screen.findByLabelText('Name');

        fireEvent.click(screen.getByLabelText('Maximize'));
        expect(screen.getByLabelText('Name')).toBe(el);
        fireEvent.click(screen.getByLabelText('Restore'));
        expect(screen.getByLabelText('Name')).toBe(el);
    });

    it('fills the window when maximized, over a size set by style', async () => {
        const model = createDialog({maximizable: true});
        model.setMaximized(true);
        render(
            dialog({
                isOpen: true,
                model,
                padding: 10,
                style: {width: 600, maxHeight: 400, color: 'red'}
            })
        );
        const el = await screen.findByRole('dialog');
        expect(el.style.width).toBe('');
        expect(el.style.maxHeight).toBe('');
        expect(el.style.padding).toBe('10px');
        expect(el.style.color).toBe('red');
    });

    it('leaves a double-click on a control in the title to that control', async () => {
        const model = createDialog({maximizable: true}),
            title = div(
                'Edit',
                a({href: '#', children: 'Help'}),
                createPortal(div('Menu item'), document.body)
            );
        render(dialog({isOpen: true, title, model}));

        fireEvent.doubleClick(await screen.findByText('Help'));
        fireEvent.doubleClick(screen.getByText('Menu item'));
        expect(model.maximized).toBe(false);
        fireEvent.doubleClick(screen.getByText('Edit'));
        expect(model.maximized).toBe(true);
    });

    it('resets to its own size and centered position', () => {
        const model = createDialog({resizable: true, draggable: true, maximizable: true});
        Object.assign(model, {width: 700, height: 400, x: 20, y: 30, maximized: true});
        model.reset();
        expect(model).toMatchObject({
            width: null,
            height: null,
            x: null,
            y: null,
            maximized: false
        });
    });

    it('refuses to maximize a dialog that is not maximizable', () => {
        const model = createDialog({resizable: true});
        expect(() => model.setMaximized(true)).toThrow();
        expect(model.maximized).toBe(false);
    });

    describe('persistence', () => {
        it('restores a saved size, position and maximized state', () => {
            const store = new MemoryStore({
                    dialog: {width: 700, height: 400, x: 20, y: 30, maximized: true}
                }),
                model = createDialog({
                    resizable: true,
                    draggable: true,
                    maximizable: true,
                    persistWith: store.options
                });
            expect(model).toMatchObject({
                width: 700,
                height: 400,
                x: 20,
                y: 30,
                maximized: true
            });
        });

        it('saves and restores only the state a dialog supports', () => {
            const store = new MemoryStore({dialog: {width: 700, x: 20, maximized: true}}),
                model = createDialog({resizable: true, persistWith: store.options});
            expect(model).toMatchObject({width: 700, x: null, maximized: false});

            model.width = 800;
            expect(store.data).toEqual({dialog: {width: 800, height: null}});
        });
    });
});

//------------------
// Test support
//------------------
function createDialog(config: DialogConfig): DialogModel {
    const model = new DialogModel(config);
    onTestFinished(() => model.destroy());
    return model;
}

/** Lay out a 600px by 300px dialog in a window of the given size. */
function setLayout(window: {width: number; height: number}) {
    const spy = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element
    ) {
        const {width, height} = this.classList.contains('xh-dialog')
            ? {width: 600, height: 300}
            : window;
        return new DOMRect(0, 0, width, height);
    });
    onTestFinished(() => spy.mockRestore());
}

/** Press on an element, move the pointer to each offset from there, and release. */
function drag(el: Element, ...offsets: [number, number][]) {
    // jsdom rejects a capture for a synthetic event, which has no active pointer.
    const spy = vi.spyOn(Element.prototype, 'setPointerCapture').mockImplementation(() => {});
    fireEvent.pointerDown(el, {button: 0, clientX: 100, clientY: 100});
    offsets.forEach(([dx, dy]) =>
        fireEvent.pointerMove(el, {clientX: 100 + dx, clientY: 100 + dy})
    );
    fireEvent.pointerUp(el);
    spy.mockRestore();
}

/** In-memory backing store for a model's persistWith, written with no debounce. */
class MemoryStore {
    data: PlainObject;
    readonly setData = vi.fn((data: PlainObject) => (this.data = data));

    constructor(data: PlainObject = {}) {
        this.data = data;
    }

    get options(): PersistOptions {
        return {getData: () => this.data, setData: this.setData, debounce: 0};
    }
}
