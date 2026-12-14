/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PopoverTargetProps} from '@xh/hoist/cmp/popover';
import {forEach, isFunction} from 'lodash';
import type {SyntheticEvent} from 'react';

/**
 * Open delay for a button's tooltip. Longer than a standalone tooltip's, so tooltips do not flash
 * up as the pointer crosses a toolbar.
 * @internal
 */
export const BUTTON_TOOLTIP_OPEN_DELAY = 500;

/**
 * The tooltip's event handlers for a button rendered as its target, each run after any the button
 * already has.
 * @internal
 */
export function tooltipTargetHandlers(
    targetProps: PopoverTargetProps,
    buttonProps: Record<string, any>
) {
    const ret = {};
    forEach(targetProps, (tooltipFn, name) => {
        if (!name.startsWith('on') || !isFunction(tooltipFn)) return;
        const buttonFn = buttonProps[name];
        ret[name] = buttonFn
            ? (e: SyntheticEvent) => {
                  buttonFn(e);
                  tooltipFn(e);
              }
            : tooltipFn;
    });
    return ret;
}
