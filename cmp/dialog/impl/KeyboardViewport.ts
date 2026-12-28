/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {XH} from '@xh/hoist/core';
import {isEqual} from 'lodash';
import {useEffect, useState} from 'react';

/** The part of the window above an open on-screen keyboard, in px from the top of the window. */
export interface KeyboardViewport {
    top: number;
    height: number;
}

/** Height lost to a smaller cause than a keyboard, such as a rounding error or a browser toolbar. */
const MIN_KEYBOARD_HEIGHT = 80;

/**
 * The area left visible above the on-screen keyboard in a mobile app, or null while no keyboard is
 * open. A browser lays the keyboard over the page and shrinks only the visual viewport, so neither
 * fixed positioning nor `100dvh` accounts for it.
 * @internal
 */
export function useKeyboardViewport(active: boolean): KeyboardViewport {
    const [ret, setRet] = useState<KeyboardViewport>(null);

    useEffect(() => {
        const {visualViewport} = window;
        if (!active || !visualViewport || !XH.appSpec?.isMobileApp) return;

        const update = () => {
            const next = readKeyboardViewport();
            setRet(prev => (isEqual(prev, next) ? prev : next));
        };
        update();
        // The browser can also pan the visual viewport down the page, to reveal the focused input.
        visualViewport.addEventListener('resize', update);
        visualViewport.addEventListener('scroll', update);
        return () => {
            visualViewport.removeEventListener('resize', update);
            visualViewport.removeEventListener('scroll', update);
            setRet(null);
        };
    }, [active]);

    return ret;
}

function readKeyboardViewport(): KeyboardViewport {
    const {height, offsetTop, scale} = window.visualViewport,
        // Zooming in also shrinks the visual viewport. Measure at the page's own scale, and ignore
        // the offset, as it then includes the user's own panning.
        isZoomed = scale > 1.01,
        fullHeight = isZoomed ? height * scale : height,
        keyboardHeight = document.documentElement.clientHeight - fullHeight;
    return keyboardHeight < MIN_KEYBOARD_HEIGHT
        ? null
        : {top: isZoomed ? 0 : offsetTop, height: fullHeight};
}
