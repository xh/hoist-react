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
 * Open delay for a button's tooltip. Short on an icon-only button, where the tooltip is its only
 * label. Longer on a button with text, where the tooltip only adds detail and the user is usually
 * about to click. Both are longer than a standalone tooltip's, so tooltips do not flash up as the
 * pointer crosses a toolbar.
 * @internal
 */
export function buttonTooltipOpenDelay(hasText: boolean): number {
    return hasText ? 500 : 200;
}

/**
 * Merge a tooltip's event handlers with those of the button that is its target.
 *
 * Returns the handler props, such as `onPointerDown`, to spread onto the button. Where the button
 * has a handler of the same name, the returned handler calls the button's first, then the tooltip's.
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
