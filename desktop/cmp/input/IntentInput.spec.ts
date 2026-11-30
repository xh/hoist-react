/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {HoistModel} from '@xh/hoist/core';
import {intentInput} from '@xh/hoist/desktop/cmp/input';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {render, screen} from '@testing-library/react';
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
});

//------------------
// Helpers
//------------------
class FormModel extends HoistModel {
    @bindable accessor value: string = null;
}
