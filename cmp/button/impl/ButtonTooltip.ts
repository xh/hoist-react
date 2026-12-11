/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PopoverTargetProps} from '@xh/hoist/cmp/popover';
import {forEach} from 'lodash';
import type {SyntheticEvent} from 'react';

/**
 * Open delay for a button's tooltip. Longer than a standalone tooltip's, so tooltips do not flash
 * up as the pointer crosses a toolbar.
 * @internal
 */
export const BUTTON_TOOLTIP_OPEN_DELAY = 500;

// Tooltip handlers for the button, keyed by the button prop that runs each. Pointer rather than
// mouse enter and leave, which React drops for a disabled button - so its tooltip still shows.
const TOOLTIP_HANDLERS = {
    onPointerEnter: 'onMouseEnter',
    onPointerLeave: 'onMouseLeave',
    onPointerDown: 'onPointerDown',
    onFocus: 'onFocus',
    onBlur: 'onBlur'
};

/**
 * The tooltip's hover and focus handlers for a button rendered as its target, each run after any
 * the button already has.
 * @internal
 */
export function tooltipTargetHandlers(
    targetProps: PopoverTargetProps,
    buttonProps: Record<string, any>
) {
    const ret = {};
    forEach(TOOLTIP_HANDLERS, (tooltipName, name) => {
        const tooltipFn = targetProps[tooltipName],
            buttonFn = buttonProps[name];
        if (!tooltipFn) return;
        ret[name] = buttonFn
            ? (e: SyntheticEvent) => {
                  buttonFn(e);
                  tooltipFn(e);
              }
            : tooltipFn;
    });
    return ret;
}
