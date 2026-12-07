/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {ComponentSize} from '@xh/hoist/core';
import {XH} from '@xh/hoist/core';
import {useLayoutContext} from '@xh/hoist/core/impl/LayoutContext';

/** An input's resolved size, and the class that sets its size tokens on its root. */
export interface InputSize {
    size: ComponentSize;
    className: string;
}

/**
 * Resolve an input's size: its own `size` prop, else the size its container gives it, such as a
 * compact toolbar or a FormField, else `'standard'`. Call it once, at the input's outermost root, and put the class on that root.
 *
 * A standard input has no class, so it takes its parent's font. An explicit `'standard'` in a
 * compact or large container takes the `xh-input--standard` class, which resets the font.
 *
 * An input that renders another input passes its resolved size to it, so the inner input takes
 * the size of the outer one. Mobile inputs have one size and no class.
 * @internal
 */
export function useInputSize(size: ComponentSize): InputSize {
    const layoutSize = useLayoutContext().size;
    if (XH.isMobileApp) return {size: 'standard', className: null};

    const ret = size ?? layoutSize ?? 'standard',
        inSizedLayout = layoutSize != null && layoutSize !== 'standard';
    return {
        size: ret,
        className: ret !== 'standard' || inSizedLayout ? `xh-input--${ret}` : null
    };
}
