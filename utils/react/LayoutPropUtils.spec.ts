/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {getLayoutStyle} from '@xh/hoist/utils/react';
import {describe, expect, it} from 'vitest';

/**
 * getLayoutStyle builds the style of a component's root from its `style` prop and its layout props.
 * Inputs rely on it, so an explicit layout prop wins over `style` on every input.
 */
describe('getLayoutStyle', () => {
    it('merges style with the layout props, which win over it', () => {
        expect(getLayoutStyle({style: {width: 300, color: 'red'}, width: 120, flex: 1})).toEqual({
            width: '120px',
            color: 'red',
            flex: '1'
        });
    });

    it('leaves the style alone for a layout prop that is undefined', () => {
        expect(getLayoutStyle({style: {width: 300}, width: undefined})).toEqual({width: 300});
    });

    it('clears a style for a layout prop that is null', () => {
        expect(getLayoutStyle({style: {width: 300}, width: null})).toEqual({width: null});
    });
});
