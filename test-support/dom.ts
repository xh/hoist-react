/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {fireEvent} from '@testing-library/react';

/**
 * Press an element as a mouse does: pointerdown, mousedown, then click. Use it for components
 * that react to the press before the click, such as a popover that closes on an outside press.
 */
export function press(el: Element) {
    fireEvent.pointerDown(el);
    fireEvent.mouseDown(el);
    fireEvent.click(el);
}
