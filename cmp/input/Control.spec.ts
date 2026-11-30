/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {HoistModel} from '@xh/hoist/core';
import {checkbox, radioInput, switchInput} from '@xh/hoist/desktop/cmp/input';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen} from '@testing-library/react';
import {createRef} from 'react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * How the shared Checkbox, SwitchInput and RadioInput render and commit values in a desktop app.
 * Forms, grid filters and admin panels bind to them. ControlMobile.spec.ts covers the mobile app.
 */
describe('Checkbox, SwitchInput and RadioInput (desktop)', () => {
    beforeAll(() => initTestAppAsync());

    it('renders a checkbox as a native input in a label, with Hoist control classes', () => {
        const {input} = renderBound(checkbox, true, {label: 'Active'});
        const label = input.closest('label');
        expect(input.type).toBe('checkbox');
        expect(input.checked).toBe(true);
        ['xh-check-box', 'xh-control', 'xh-control--checkbox', 'xh-control--inline'].forEach(cls =>
            expect(label.classList).toContain(cls)
        );
        expect(label.querySelector('.xh-control__indicator')).not.toBeNull();
        expect(label.textContent).toBe('Active');
    });

    it('commits a checkbox toggle', () => {
        const {input, model} = renderBound(checkbox, false);
        fireEvent.click(input);
        expect(model.value).toBe(true);
    });

    it('toggles when its label is clicked', () => {
        const {input, model} = renderBound(checkbox, false, {label: 'Active'});
        fireEvent.click(input.closest('label'));
        expect(model.value).toBe(true);
    });

    it('applies tabIndex and id to the native input', () => {
        const {input} = renderBound(switchInput, false, {tabIndex: -1, id: 'my-switch'});
        expect(input.tabIndex).toBe(-1);
        expect(input.id).toBe('my-switch');
    });

    it('shows an unset checkbox as indeterminate when displayUnsetState is set', () => {
        const {input} = renderBound(checkbox, null, {displayUnsetState: true});
        expect(input.indeterminate).toBe(true);
    });

    it('puts the indicator after the label when labelSide is left', () => {
        const {input} = renderBound(checkbox, false, {labelSide: 'left'});
        expect(input.closest('label').classList).toContain('xh-control--align-right');
    });

    it('disables the native input and marks the label disabled', () => {
        const {input} = renderBound(switchInput, false, {disabled: true});
        expect(input.disabled).toBe(true);
        expect(input.closest('label').classList).toContain('xh-control--disabled');
    });

    it('renders a switch as a checkbox input with switch class names, and commits toggles', () => {
        const {input, model} = renderBound(switchInput, false);
        expect(input.type).toBe('checkbox');
        expect(input.closest('label').classList).toContain('xh-control--switch');
        fireEvent.click(input);
        expect(model.value).toBe(true);
    });

    it('renders radio options in a radiogroup sharing one name, and commits a choice', () => {
        const model = boundModel('b');
        render(
            radioInput({
                model,
                bind: 'value',
                testId: 'radios',
                options: ['a', 'b', {value: 'c', label: 'C', disabled: true}]
            })
        );
        const group = screen.getByTestId('radios'),
            [a, b, c] = Array.from(group.querySelectorAll('input'));
        expect(group.getAttribute('role')).toBe('radiogroup');
        expect(group.classList).toContain('xh-radio-input');
        expect(new Set([a.name, b.name, c.name]).size).toBe(1);
        expect(b.checked).toBe(true);
        expect(c.disabled).toBe(true);
        expect(screen.getByTestId('radios-a')).toBe(a);

        fireEvent.click(a);
        expect(model.value).toBe('a');
    });

    it('commits a radio option value with its own type, and shows it checked', () => {
        const model = boundModel(1);
        render(radioInput({model, bind: 'value', testId: 'radios', options: [1, 2]}));
        const [, two] = Array.from(screen.getByTestId('radios').querySelectorAll('input'));

        fireEvent.click(two);
        expect(model.value).toBe(2);
        expect(two.checked).toBe(true);
    });

    it('focuses the first enabled radio option on focus()', () => {
        const model = boundModel('b'),
            ref = createRef<any>();
        render(
            radioInput({
                model,
                bind: 'value',
                ref,
                testId: 'radios',
                options: [{value: 'a', disabled: true}, 'b']
            })
        );
        ref.current.focus();
        expect(document.activeElement).toBe(screen.getByTestId('radios-b'));
    });

    it('focuses the checked radio option on focus(), as a Tab into the group would', () => {
        const model = boundModel('c'),
            ref = createRef<any>();
        render(radioInput({model, bind: 'value', ref, testId: 'radios', options: ['a', 'b', 'c']}));
        ref.current.focus();
        expect(document.activeElement).toBe(screen.getByTestId('radios-c'));
    });

    it('stays focused while focus moves between its options', () => {
        const model = boundModel('a'),
            ref = createRef<any>();
        render(radioInput({model, bind: 'value', ref, testId: 'radios', options: ['a', 'b']}));
        const a = screen.getByTestId('radios-a'),
            b = screen.getByTestId('radios-b');
        fireEvent.focus(a);
        fireEvent.blur(a, {relatedTarget: b});
        fireEvent.focus(b);
        expect(ref.current.hasFocus).toBe(true);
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
