/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {HoistModel} from '@xh/hoist/core';
import {checkbox, radioInput, switchInput} from '@xh/hoist/mobile/cmp/input';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * The shared Checkbox, SwitchInput and RadioInput in a mobile app. Each renders a native input that
 * commits on every change. Control.spec.ts covers the desktop app.
 */
describe('Checkbox, SwitchInput and RadioInput (mobile)', () => {
    beforeAll(() => initTestAppAsync({isMobileApp: true}));

    it('renders a checkbox as a native checkbox reflecting the bound value', () => {
        const {input} = renderBound(checkbox, true);
        expect(input.type).toBe('checkbox');
        expect(input.checked).toBe(true);
        expect(input.closest('label').classList).toContain('xh-control--checkbox');
    });

    it('commits a checkbox toggle immediately', () => {
        const {input, model} = renderBound(checkbox, false);
        fireEvent.click(input);
        expect(model.value).toBe(true);
        fireEvent.click(input);
        expect(model.value).toBe(false);
    });

    it('disables the native input when disabled', () => {
        const {input} = renderBound(checkbox, false, {disabled: true});
        expect(input.disabled).toBe(true);
    });

    it('shows a label beside the checkbox, and toggles when it is clicked', () => {
        const {input, model} = renderBound(checkbox, false, {label: 'Remember me'});
        const label = input.closest('label');
        expect(label.textContent).toBe('Remember me');
        fireEvent.click(label);
        expect(model.value).toBe(true);
    });

    it('shows an unset checkbox as indeterminate when displayUnsetState is set', () => {
        const {input} = renderBound(checkbox, null, {displayUnsetState: true});
        expect(input.indeterminate).toBe(true);
    });

    it('renders a switch as a native checkbox drawn as a toggle, reflecting the bound value', () => {
        const {input} = renderBound(switchInput, true);
        expect(input.type).toBe('checkbox');
        expect(input.checked).toBe(true);
        expect(input.closest('label').classList).toContain('xh-control--switch');
        expect(input.parentElement.querySelector('.xh-control__indicator')).not.toBeNull();
    });

    it('commits a switch toggle immediately', () => {
        const {input, model} = renderBound(switchInput, false);
        fireEvent.click(input);
        expect(model.value).toBe(true);
    });

    it('disables the native switch input when disabled', () => {
        const {input} = renderBound(switchInput, true, {disabled: true});
        expect(input.disabled).toBe(true);
    });

    it('renders radio options in a radiogroup sharing one name, and commits a choice', () => {
        const model = boundModel('b');
        render(radioInput({model, bind: 'value', testId: 'radios', options: ['a', 'b']}));
        const group = screen.getByTestId('radios'),
            [a, b] = Array.from(group.querySelectorAll('input'));
        expect(group.getAttribute('role')).toBe('radiogroup');
        expect(a.name).toBe(b.name);
        expect(b.checked).toBe(true);

        fireEvent.click(a);
        expect(model.value).toBe('a');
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
