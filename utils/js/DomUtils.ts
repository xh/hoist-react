/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {debounce as lodashDebounce, isFinite} from 'lodash';
import type {SyntheticEvent} from 'react';

/**
 * Is this element visible and not within a hidden sub-tree (e.g. hidden tab)?
 * Based on the underlying css 'display' property of all ancestor properties.
 */
export function isDisplayed(elem: HTMLElement): boolean {
    if (!elem) return false;
    while (elem) {
        if (elem.style.display === 'none') return false;
        elem = elem.parentElement;
    }
    return true;
}

/**
 * Observe when a dom node's size changes.
 *
 * @param fn - function to be called with the co-ordinates of the node.
 * @param node - The DOM node to observe
 * @param opts - extra options, currently supporting a `debounce` specified in ms.
 * @returns ResizeObserver used to implement this function. Be sure to call disconnect()
 *      on this when finished. Disconnecting also cancels a debounced call not yet run.
 *
 * Unlike the raw ResizeObserver implementation, this function will not run the
 * callback when the dimensions are both changed to 0 or is changed back from 0
 * to a previous size.  This is to improve performance by avoiding responding to
 * visibility changes.
 *
 * For a hook that conveniently wraps this function see {@link useOnResize}.
 */
export function observeResize(
    fn: (size: DOMRect) => any,
    node: Element,
    opts: {debounce?: number} = {}
): ResizeObserver {
    let prevWidth = null,
        prevHeight = null;
    const callback = (e: ResizeObserverEntry[]) => {
        const {contentRect} = e[0],
            {width, height} = contentRect,
            isVisible = width !== 0 && height !== 0,
            hasChanged = width !== prevWidth || height !== prevHeight;

        if (isVisible && hasChanged) {
            prevWidth = width;
            prevHeight = height;
            fn(contentRect);
        }
    };
    return createResizeObserver(callback, node, opts.debounce);
}

/**
 * Observe when a dom node's visibility changes.
 *
 * By default, `fn` runs before the browser paints the change, so the browser does not show a newly
 * visible node until `fn` returns. Set `debounce` to run `fn` later instead. A `debounce` of 0 runs
 * it just after the paint, so heavy work that `fn` starts, such as refreshing a view on a tab
 * switch, does not delay showing the node. A debounced `fn` gets only the latest visibility, and
 * runs only if that visibility differs from the last one it got.
 *
 * @param fn - function that takes a single argument with visibility.
 * @param node - The DOM node to observe
 * @param opts - extra options, currently supporting a `debounce` specified in ms.
 * @returns ResizeObserver used to implement this function. Be sure to call disconnect() on this
 *      when finished. Disconnecting also cancels a debounced call not yet run.
 *
 * For a hook that conveniently wraps this function see {@link useOnVisibleChange}.
 */
export function observeVisibleChange(
    fn: (visible: boolean) => any,
    node: Element,
    opts: {debounce?: number} = {}
): ResizeObserver {
    let prevVisible = null;
    const callback = (e: ResizeObserverEntry[]) => {
        const {width, height} = e[0].contentRect,
            visible = width !== 0 && height !== 0,
            hasChanged = visible !== prevVisible;

        if (hasChanged) {
            prevVisible = visible;
            fn(visible);
        }
    };
    return createResizeObserver(callback, node, opts.debounce);
}

/**
 * Observe `node` with `callback`, debounced if `debounce` is a number of ms. Disconnecting the
 * returned observer cancels a debounced call not yet run, so `callback` never runs after its owner
 * has stopped observing, e.g. once a component has unmounted.
 */
function createResizeObserver(
    callback: (e: ResizeObserverEntry[]) => void,
    node: Element,
    debounce: number
): ResizeObserver {
    if (!isFinite(debounce) || debounce < 0) {
        const ret = new ResizeObserver(callback);
        ret.observe(node);
        return ret;
    }

    const debounced = lodashDebounce(callback, debounce),
        ret = new ResizeObserver(debounced),
        disconnect = ret.disconnect.bind(ret);
    ret.disconnect = () => {
        debounced.cancel();
        disconnect();
    };
    ret.observe(node);
    return ret;
}

/**
 * Determines whether an element has an ancestor with a specific class name
 */
export function elemWithin(target: HTMLElement, className: string): boolean {
    for (let elem = target; elem; elem = elem.parentElement) {
        if (elem.classList.contains(className)) return true;
    }
    return false;
}

/**
 * Scroll `container` by the smallest distance that shows all of `elem`, one of its descendants.
 * Unlike `Element.scrollIntoView()`, this never scrolls an ancestor of `container`, such as a
 * scrolling panel or the page.
 */
export function scrollIntoViewWithin(
    elem: HTMLElement,
    container: HTMLElement,
    behavior: ScrollBehavior = 'auto'
) {
    const inner = elem.getBoundingClientRect(),
        outer = container.getBoundingClientRect(),
        left = scrollDelta(inner.left - outer.left, inner.right - outer.right),
        top = scrollDelta(inner.top - outer.top, inner.bottom - outer.bottom);

    if (left || top) container.scrollBy({left, top, behavior});
}

/**
 * A convenience handler that will call 'stopPropagation'
 * and 'preventDefault' on an event.
 */
export function consumeEvent(e: Event | SyntheticEvent) {
    e.stopPropagation();
    e.preventDefault();
}

/**
 * A convenience handler that will 'stopPropagation' on an event.
 */
export function stopPropagation(e: Event | SyntheticEvent) {
    e.stopPropagation();
}

//------------------------
// Implementation
//------------------------
// Distance to scroll along one axis, given how far the element's start and end sit past the
// container's. A negative start or positive end is cut off. Too big to fit, it shows its start.
function scrollDelta(startOffset: number, endOffset: number): number {
    if (startOffset < 0) return startOffset;
    if (endOffset > 0) return Math.min(startOffset, endOffset);
    return 0;
}
