/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {useOnResize, useOnVisibleChange} from '@xh/hoist/utils/react';
import {render} from '@testing-library/react';
import {createElement} from 'react';
import {beforeEach, describe, expect, it, vi} from 'vitest';

/**
 * React hooks over DOM observers. Charts and app views use `useOnVisibleChange` to catch up when a
 * hidden tab shows, and `useOnResize` to fit their size. With a `debounce`, that work waits, and
 * is dropped if the component unmounts first, as its model may be gone.
 */
describe('Hooks', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.stubGlobal('ResizeObserver', FakeResizeObserver);
    });

    describe('useOnResize', () => {
        it('with a debounce, drops a pending call when the component unmounts', async () => {
            const fn = vi.fn(),
                {unmount} = renderObserved(() => useOnResize(fn, {debounce: 100}));

            FakeResizeObserver.latest.resize(100, 50);
            unmount();
            await vi.advanceTimersByTimeAsync(100);
            expect(fn).not.toHaveBeenCalled();
        });
    });

    describe('useOnVisibleChange', () => {
        it('calls back during the observer callback by default', () => {
            const fn = vi.fn();
            renderObserved(() => useOnVisibleChange(fn));

            FakeResizeObserver.latest.resize(100, 50);
            expect(fn).toHaveBeenCalledExactlyOnceWith(true);
        });

        it('with a debounce, calls back once the wait has passed', async () => {
            const fn = vi.fn();
            renderObserved(() => useOnVisibleChange(fn, {debounce: 0}));

            FakeResizeObserver.latest.resize(100, 50);
            expect(fn).not.toHaveBeenCalled();
            await vi.advanceTimersByTimeAsync(0);
            expect(fn).toHaveBeenCalledExactlyOnceWith(true);
        });

        it('with a debounce, drops a pending call when the component unmounts', async () => {
            const fn = vi.fn(),
                {unmount} = renderObserved(() => useOnVisibleChange(fn, {debounce: 0}));

            FakeResizeObserver.latest.resize(100, 50);
            unmount();
            await vi.advanceTimersByTimeAsync(0);
            expect(fn).not.toHaveBeenCalled();
        });
    });
});

/**
 * Stands in for the browser's ResizeObserver, which jsdom lacks. A test reports a new size for the
 * observed node with `resize()`, as the browser does after layout.
 */
class FakeResizeObserver {
    static latest: FakeResizeObserver;

    constructor(private callback: ResizeObserverCallback) {
        FakeResizeObserver.latest = this;
    }

    observe() {}
    unobserve() {}
    disconnect() {}

    resize(width: number, height: number) {
        const entry = {contentRect: {width, height}} as ResizeObserverEntry;
        this.callback([entry], this as unknown as ResizeObserver);
    }
}

/** Render a div with the callback ref that `useRef` returns, e.g. from `useOnResize`. */
function renderObserved(useRef: () => (node: any) => void) {
    const Observed = () => createElement('div', {ref: useRef()});
    return render(createElement(Observed));
}
