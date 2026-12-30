/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {act, fireEvent} from '@testing-library/react';
import {onTestFinished, vi} from 'vitest';

/**
 * Press an element as a mouse does: pointerdown, mousedown, then click. Use it for components
 * that react to the press before the click, such as a popover that closes on an outside press.
 */
export function press(el: Element) {
    fireEvent.pointerDown(el);
    fireEvent.mouseDown(el);
    fireEvent.click(el);
}

/**
 * Stand in a visual viewport, which jsdom does not have, over a window of the given height. Call
 * `update()` to change it, as an on-screen keyboard does. Removed when the test finishes.
 */
export function stubVisualViewport(windowHeight: number) {
    const viewport = Object.assign(new EventTarget(), {
        height: windowHeight,
        offsetTop: 0,
        scale: 1
    });
    vi.stubGlobal('visualViewport', viewport);
    const clientHeight = vi
        .spyOn(document.documentElement, 'clientHeight', 'get')
        .mockReturnValue(windowHeight);
    // Nor has it `scrollIntoView`, which the dialog calls to keep the focused input in view.
    Element.prototype.scrollIntoView = vi.fn();
    onTestFinished(() => {
        delete Element.prototype.scrollIntoView;
        vi.unstubAllGlobals();
        clientHeight.mockRestore();
    });
    return {
        update(props: {height?: number; offsetTop?: number; scale?: number}) {
            Object.assign(viewport, props);
            act(() => void viewport.dispatchEvent(new Event('resize')));
        }
    };
}
