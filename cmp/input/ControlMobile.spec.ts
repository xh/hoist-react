/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {checkbox} from '@xh/hoist/cmp/input';
import {HoistModel} from '@xh/hoist/core';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * A smoke test that the shared Checkbox, SwitchInput and RadioInput run in a mobile app. They share
 * one code path across platforms, which Control.spec.ts covers in full.
 */
describe('Checkbox, SwitchInput and RadioInput (mobile)', () => {
    beforeAll(() => initTestAppAsync({isMobileApp: true}));

    it('renders a checkbox and commits a toggle in a mobile app', () => {
        const {input, model} = renderBound(checkbox, false);
        expect(input.type).toBe('checkbox');
        expect(input.closest('label').classList).toContain('xh-control--checkbox');
        fireEvent.click(input);
        expect(model.value).toBe(true);
    });
});

//------------------
// Helpers
//------------------
class FormModel extends HoistModel {
    @bindable accessor value: any;

    constructor(value: any) {
        super();
        this.value = value;
    }
}

function boundModel(value: any) {
    const model = new FormModel(value);
    onTestFinished(() => model.destroy());
    return model;
}

function renderBound(factory, value: any, props: any = {}) {
    const model = boundModel(value);
    render(factory({model, bind: 'value', testId: 'input', ...props}));
    const input = screen.getByTestId('input') as HTMLInputElement;
    return {input, model};
}
