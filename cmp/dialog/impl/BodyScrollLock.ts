/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {XH} from '@xh/hoist/core';
import {hasDraggableParent} from '@xh/hoist/utils/impl';
import {useEffect} from 'react';
import './BodyScrollLock.scss';

/**
 * Classes set on the body while any modal layer is open, which stop the page behind it from
 * scrolling.
 */
const LOCK_CLASSES = ['xh-overlay-open'];

let lockCount = 0;

/**
 * Lock body scroll while `active` is true, counting nested locks. In a mobile app, also keep a drag
 * from moving the page within the visual viewport, which `overflow: hidden` does not stop.
 */
export function useBodyScrollLock(active: boolean) {
    useEffect(() => {
        if (!active) return;
        if (lockCount++ === 0) lock();
        return () => {
            if (--lockCount === 0) unlock();
        };
    }, [active]);
}

//------------------------
// Implementation
//------------------------
function lock() {
    document.body.classList.add(...LOCK_CLASSES);
    if (XH.appSpec?.isMobileApp) {
        document.addEventListener('touchstart', onTouchStart, {passive: true});
        // Not passive, so it can prevent the browser's own pan.
        document.addEventListener('touchmove', onTouchMove, {passive: false});
    }
}

function unlock() {
    document.body.classList.remove(...LOCK_CLASSES);
    document.removeEventListener('touchstart', onTouchStart);
    document.removeEventListener('touchmove', onTouchMove);
}

let touchStart: {x: number; y: number} = null;

function onTouchStart(e: TouchEvent) {
    const {clientX, clientY} = e.touches[0];
    touchStart = {x: clientX, y: clientY};
}

/** Prevent a drag unless an element under it can scroll that way. */
function onTouchMove(e: TouchEvent) {
    // Leave a pinch zoom, and a drag that adjusts the selected text of an input, to the browser.
    if (!touchStart || !e.cancelable || e.touches.length > 1 || hasTextSelection(e.target)) return;

    const {clientX, clientY} = e.touches[0],
        dx = clientX - touchStart.x,
        dy = clientY - touchStart.y,
        isHorizontal = Math.abs(dx) > Math.abs(dy),
        direction = isHorizontal ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up';
    if (!hasDraggableParent(e, direction)) e.preventDefault();
}

function hasTextSelection(target: EventTarget): boolean {
    const {selectionStart, selectionEnd} = target as HTMLInputElement;
    return selectionStart != null && selectionStart < selectionEnd;
}
