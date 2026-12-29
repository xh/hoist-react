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
 * Default delay in ms before a tooltip opens on hover.
 * @internal
 */
export const TOOLTIP_OPEN_DELAY = 200;

/**
 * Merge a tooltip's event handlers with those of the element that is its target.
 *
 * Returns the handler props, such as `onPointerDown`, to spread onto the element. Where the
 * element has a handler of the same name, the returned handler calls the element's first, then the
 * tooltip's.
 * @internal
 */
export function tooltipTargetHandlers(
    targetProps: PopoverTargetProps,
    elProps: Record<string, any>
) {
    const ret = {};
    forEach(targetProps, (tooltipFn, name) => {
        if (!name.startsWith('on') || !isFunction(tooltipFn)) return;
        const elFn = elProps[name];
        ret[name] = elFn
            ? (e: SyntheticEvent) => {
                  elFn(e);
                  tooltipFn(e);
              }
            : tooltipFn;
    });
    return ret;
}
