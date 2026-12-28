/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {hoistCmp, type PlainObject, uses} from '@xh/hoist/core';
import {
    dashCanvas,
    DashCanvasModel,
    type DashCanvasItemState,
    type DashCanvasViewSpec
} from '@xh/hoist/desktop/cmp/dash';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {act, fireEvent, render} from '@testing-library/react';
import {useEffect} from 'react';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * The layout handshake between DashCanvasModel and react-grid-layout. RGL keeps its own copy of
 * the layout, syncs it from the `layout` prop, and reports changes back via `onLayoutChange`.
 */
describe('DashCanvas', () => {
    beforeAll(async () => {
        await initTestAppAsync();
    });

    // RGL makes all of its handles tab stops, so a dashboard would need eight tabs per widget.
    describe('keyboard resizing', () => {
        it('puts one resize handle per widget in the tab order', async () => {
            const model = createCanvas();
            renderCanvas(model);
            expect(tabStops()).toEqual(['se', 'se']);

            await act(async () => model.addView('chart'));
            expect(tabStops()).toEqual(['se', 'se', 'se']);
        });

        it('uses the right edge for an autoHeight widget, which has side handles only', () => {
            renderCanvas(createCanvas({autoHeight: true}));
            expect(tabStops()).toEqual(['e', 'e']);
        });

        it('has no tab stops while the layout is locked', async () => {
            const model = createCanvas();
            renderCanvas(model);

            await act(async () => (model.layoutLocked = true));
            expect(tabStops()).toEqual([]);

            await act(async () => (model.layoutLocked = false));
            expect(tabStops()).toEqual(['se', 'se']);
        });

        it('resizes a widget with the arrow keys', async () => {
            const model = createCanvas();
            renderCanvas(model);

            const handle = document.querySelector('.react-resizable-handle-se');
            await act(async () => fireEvent.keyDown(handle, {key: 'ArrowDown'}));

            expect(layoutsById(model)).toEqual({
                chart_0: {x: 0, y: 0, w: 6, h: 6},
                chart_1: {x: 0, y: 6, w: 6, h: 5}
            });
        });
    });

    it('adopts the layout RGL compacts from a model write', async () => {
        const model = createCanvas();
        renderCanvas(model);

        // chart_0 grows over chart_1, which RGL pushes down and reports back.
        await act(async () => model.loadState([item(0, 8), item(5, 5)]));

        expect(layoutsById(model)).toEqual({
            chart_0: {x: 0, y: 0, w: 6, h: 8},
            chart_1: {x: 0, y: 8, w: 6, h: 5}
        });
    });

    it('keeps the latest of two layout writes made before RGL catches up', async () => {
        const model = createCanvas();

        // Land the second write in the commit where RGL starts syncing to the first.
        const first = [item(0, 10), item(5, 5)],
            second = [item(0, 3), item(5, 5)];
        let pending = true;
        const onCommit = () => {
            if (pending && model.layout[0].h === 10) {
                pending = false;
                model.loadState(second);
            }
        };

        renderCanvas(model, onCommit);
        await act(async () => model.loadState(first));

        expect(pending).toBe(false);
        expect(layoutsById(model)).toEqual({
            chart_0: {x: 0, y: 0, w: 6, h: 3},
            chart_1: {x: 0, y: 3, w: 6, h: 5}
        });
    });
});

function createCanvas(viewSpec: Partial<DashCanvasViewSpec> = {}): DashCanvasModel {
    const ret = new DashCanvasModel({
        viewSpecs: [{id: 'chart', content: () => null, width: 6, height: 5, ...viewSpec}],
        initialState: [item(0, 5), item(5, 5)]
    });
    onTestFinished(() => ret.destroy());
    return ret;
}

function renderCanvas(model: DashCanvasModel, onCommit: () => void = () => {}) {
    // jsdom has no layout - DashCanvas holds off rendering RGL until it measures a width.
    const widthSpy = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(1200);
    onTestFinished(() => widthSpy.mockRestore());

    // Observes `layout`, so it commits with the canvas and its effect runs after RGL's.
    const harness = hoistCmp.factory({
        model: uses(DashCanvasModel),
        render({model}) {
            useEffect(onCommit, [model.layout]);
            return dashCanvas();
        }
    });
    render(harness({model}));
}

/** Axis of each resize handle in the tab order, in document order. */
function tabStops(): string[] {
    const handles = document.querySelectorAll('.react-resizable-handle[tabindex="0"]');
    return Array.from(handles, it => it.className.match(/handle-(\w+)/)[1]);
}

function item(y: number, h: number): DashCanvasItemState {
    return {layout: {x: 0, y, w: 6, h}, viewSpecId: 'chart'};
}

function layoutsById(model: DashCanvasModel): Record<string, PlainObject> {
    return Object.fromEntries(model.layout.map(({i, x, y, w, h}) => [i, {x, y, w, h}]));
}
