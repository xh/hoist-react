/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {LayoutContextValue} from '@xh/hoist/core/impl/LayoutContext';
import {layoutProvider, useLayoutContext} from '@xh/hoist/core/impl/LayoutContext';
import {render} from '@testing-library/react';
import type {ReactElement} from 'react';
import {createElement} from 'react';
import {describe, expect, it} from 'vitest';

/**
 * Each provider sets the values it is given and keeps its parent's value for the rest. Null
 * clears a value, and `reset` clears them all.
 */
describe('LayoutContext', () => {
    function layoutOf(tree: (probe: ReactElement) => ReactElement): LayoutContextValue {
        let ret: LayoutContextValue;
        const Probe = () => {
            ret = useLayoutContext();
            return null;
        };
        render(tree(createElement(Probe)));
        return ret;
    }

    it('is empty with no provider', () => {
        expect(layoutOf(probe => probe)).toEqual({});
    });

    it("keeps the parent's value for each one a provider omits", () => {
        const layout = layoutOf(probe =>
            layoutProvider({
                kind: 'row',
                size: 'compact',
                children: layoutProvider({size: 'large', children: probe})
            })
        );
        expect(layout).toEqual({kind: 'row', size: 'large'});
    });

    it('clears a value passed as null, and every value on reset', () => {
        const row = (children: ReactElement) =>
            layoutProvider({kind: 'row', size: 'compact', children});
        expect(layoutOf(probe => row(layoutProvider({kind: null, children: probe})))).toEqual({
            kind: null,
            size: 'compact'
        });
        expect(layoutOf(probe => row(layoutProvider({reset: true, children: probe})))).toEqual({});
    });
});
