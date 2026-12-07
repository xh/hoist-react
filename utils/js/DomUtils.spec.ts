/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {observeResize, observeVisibleChange, scrollIntoViewWithin} from '@xh/hoist/utils/js';
import {beforeEach, describe, expect, it, vi} from 'vitest';

/**
 * DOM helpers. `scrollIntoViewWithin` scrolls only the container it is given, so a tab switcher can
 * show its active tab without moving a scrolling panel or page around it. `observeVisibleChange`
 * tells components such as charts and app views when a hidden tab shows, and with a `debounce`
 * lets that work wait until the tab has drawn. A debounced observer never calls back once
 * disconnected, as its component may be gone.
 */
describe('DomUtils', () => {
    describe('scrollIntoViewWithin', () => {
        // The container's visible area spans 0-100 on both axes. jsdom has no layout, so the
        // element and container positions are mocked.
        it.each([
            ['cut off at the end', [80, 130], {left: 30, top: 0}],
            ['cut off at the start', [-20, 30], {left: -20, top: 0}],
            ['larger than the container, by showing its start', [20, 150], {left: 20, top: 0}],
            ['cut off on both axes', [80, 130, 90, 120], {left: 30, top: 20}]
        ])('scrolls just far enough to show an element %s', (_, pos, expected) => {
            const container = scrollIntoView(pos);
            expect(container.scrollBy).toHaveBeenCalledWith({...expected, behavior: 'auto'});
        });

        it('leaves the container alone when the element is already in view', () => {
            const container = scrollIntoView([20, 70]);
            expect(container.scrollBy).not.toHaveBeenCalled();
        });
    });

    describe('observeResize', () => {
        beforeEach(() => vi.stubGlobal('ResizeObserver', FakeResizeObserver));

        it('with a debounce, drops a pending call when disconnected', async () => {
            vi.useFakeTimers();
            const fn = vi.fn(),
                ret = observeResize(fn, document.createElement('div'), {debounce: 100}),
                observer = FakeResizeObserver.latest;
            expect(ret).toBe(observer);

            observer.resize(100, 50);
            ret.disconnect();
            await vi.advanceTimersByTimeAsync(100);
            expect(fn).not.toHaveBeenCalled();
            expect(observer.isDisconnected).toBe(true);
        });
    });

    describe('observeVisibleChange', () => {
        beforeEach(() => vi.stubGlobal('ResizeObserver', FakeResizeObserver));

        it('calls back during the observer callback on each change in visibility', () => {
            const fn = vi.fn(),
                observer = observe(fn);

            observer.resize(100, 50);
            expect(fn).toHaveBeenCalledExactlyOnceWith(true);
            observer.resize(200, 50);
            expect(fn).toHaveBeenCalledTimes(1);
            observer.resize(0, 0);
            expect(fn).toHaveBeenLastCalledWith(false);
        });

        it('with a debounce of 0, calls back on a later task, not during the observer callback', async () => {
            vi.useFakeTimers();
            const fn = vi.fn(),
                observer = observe(fn, {debounce: 0});

            observer.resize(100, 50);
            expect(fn).not.toHaveBeenCalled();
            await vi.advanceTimersByTimeAsync(0);
            expect(fn).toHaveBeenCalledExactlyOnceWith(true);
        });

        it('with a debounce, calls back with only the latest visibility, and only if it changed', async () => {
            vi.useFakeTimers();
            const fn = vi.fn(),
                observer = observe(fn, {debounce: 50});

            observer.resize(100, 50);
            observer.resize(0, 0);
            observer.resize(100, 50);
            await vi.advanceTimersByTimeAsync(50);
            expect(fn).toHaveBeenCalledExactlyOnceWith(true);

            // Hidden and shown again within the wait: still visible, so no call.
            observer.resize(0, 0);
            observer.resize(100, 50);
            await vi.advanceTimersByTimeAsync(50);
            expect(fn).toHaveBeenCalledTimes(1);

            observer.resize(0, 0);
            await vi.advanceTimersByTimeAsync(50);
            expect(fn).toHaveBeenLastCalledWith(false);
        });

        it('drops a pending debounced call when disconnected', async () => {
            vi.useFakeTimers();
            const fn = vi.fn(),
                observer = observe(fn, {debounce: 0});

            observer.resize(100, 50);
            observer.disconnect();
            await vi.advanceTimersByTimeAsync(0);
            expect(fn).not.toHaveBeenCalled();
            expect(observer.isDisconnected).toBe(true);
        });
    });
});

/**
 * Stands in for the browser's ResizeObserver, which jsdom lacks. A test reports a new size for the
 * observed node with `resize()`, as the browser does after layout.
 */
class FakeResizeObserver {
    static latest: FakeResizeObserver;
    isDisconnected = false;

    constructor(private callback: ResizeObserverCallback) {
        FakeResizeObserver.latest = this;
    }

    observe() {}
    unobserve() {}
    disconnect() {
        this.isDisconnected = true;
    }

    resize(width: number, height: number) {
        const entry = {contentRect: {width, height}} as ResizeObserverEntry;
        this.callback([entry], this as unknown as ResizeObserver);
    }
}

/** Run `observeVisibleChange` on a new element, and return the observer it creates. */
function observe(fn: (visible: boolean) => any, opts?: {debounce?: number}): FakeResizeObserver {
    const ret = observeVisibleChange(fn, document.createElement('div'), opts);
    expect(ret).toBe(FakeResizeObserver.latest);
    return FakeResizeObserver.latest;
}

/**
 * Run `scrollIntoViewWithin` on an element at `[left, right, top?, bottom?]` in a container
 * spanning 0-100 on both axes. The element defaults to 0-20 vertically. Returns the container.
 */
function scrollIntoView([left, right, top = 0, bottom = 20]: number[]): HTMLElement {
    const elem = document.createElement('div'),
        container = document.createElement('div');
    vi.spyOn(elem, 'getBoundingClientRect').mockReturnValue({left, right, top, bottom} as DOMRect);
    vi.spyOn(container, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        right: 100,
        top: 0,
        bottom: 100
    } as DOMRect);
    container.scrollBy = vi.fn();
    scrollIntoViewWithin(elem, container);
    return container;
}
