/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {HoistModel} from '@xh/hoist/core';
import {intentInput} from '@xh/hoist/desktop/cmp/input';
import {toolbar} from '@xh/hoist/desktop/cmp/toolbar';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {render, screen} from '@testing-library/react';
import type {ReactElement} from 'react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * How the desktop IntentInput applies the props that size it.
 */
describe('IntentInput (desktop)', () => {
    beforeAll(() => initTestAppAsync());

    it('applies layout props as styles, not HTML attributes', () => {
        const model = new FormModel();
        onTestFinished(() => model.destroy());
        render(intentInput({model, bind: 'value', width: 150, flexGrow: 2}));
        const el = screen.getByRole('radiogroup');
        expect(el.style.width).toBe('150px');
        expect(el.style.flexGrow).toBe('2');
        expect(el.hasAttribute('width')).toBe(false);
    });

    describe('size', () => {
        function renderRoot(props: object, wrap = (el: ReactElement) => el): HTMLElement {
            const model = new FormModel();
            onTestFinished(() => model.destroy());
            render(wrap(intentInput({model, bind: 'value', ...props})));
            return screen.getByRole('radiogroup');
        }

        it('takes the size class from the size prop', () => {
            expect(renderRoot({size: 'large'}).classList).toContain('xh-input--large');
        });

        it('is compact in a compact toolbar', () => {
            const inBar = (el: ReactElement) => toolbar({compact: true, children: [el]});
            expect(renderRoot({}, inBar).classList).toContain('xh-input--compact');
        });

        it('treats the deprecated compact flag as size compact', () => {
            expect(renderRoot({compact: true}).classList).toContain('xh-input--compact');
        });
    });
});

//------------------
// Helpers
//------------------
class FormModel extends HoistModel {
    @bindable accessor value: string = null;
}
