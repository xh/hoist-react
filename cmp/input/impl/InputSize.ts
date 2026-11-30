/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {ComponentSize} from '@xh/hoist/core';
import {elementFactory, XH} from '@xh/hoist/core';
import {createContext, useContext} from 'react';

/**
 * The size a row gives the inputs in it. A compact Toolbar and a compact panel header provide
 * `'compact'`. Popover and dialog content reset it to null, so an input there keeps its own size.
 * @internal
 */
export const InputSizeContext = createContext<ComponentSize>(null);

/** @internal */
export const inputSizeProvider = elementFactory(InputSizeContext.Provider);

/** An input's resolved size, and the class that sets its size tokens on its root. */
export interface InputSize {
    size: ComponentSize;
    className: string;
}

/**
 * Resolve an input's size: its own `size` prop, else the size of the row it sits in, else
 * `'standard'`. Call it once, at the input's outermost root, and put the class on that root.
 *
 * A standard input has no class, so it takes its parent's font. An explicit `'standard'` in a
 * compact or large row takes the `xh-input--standard` class, which resets the font.
 *
 * An input that renders another input passes its resolved size to it, so the inner input takes
 * the size of the outer one. Mobile inputs have one size and no class.
 * @internal
 */
export function useInputSize(size: ComponentSize): InputSize {
    const rowSize = useContext(InputSizeContext);
    if (XH.isMobileApp) return {size: 'standard', className: null};

    const ret = size ?? rowSize ?? 'standard',
        inSizedRow = rowSize != null && rowSize !== 'standard';
    return {
        size: ret,
        className: ret !== 'standard' || inSizedRow ? `xh-input--${ret}` : null
    };
}
