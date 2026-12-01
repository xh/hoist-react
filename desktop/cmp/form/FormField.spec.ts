/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {form, FormModel} from '@xh/hoist/cmp/form';
import {switchInput, textInput} from '@xh/hoist/cmp/input';
import {required} from '@xh/hoist/data';
import type {FormFieldProps} from '@xh/hoist/desktop/cmp/form';
import {defaultReadonlyRenderer, formField} from '@xh/hoist/desktop/cmp/form';
import {dateInput, picker} from '@xh/hoist/desktop/cmp/input';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {act, render} from '@testing-library/react';
import type {ReactElement} from 'react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * FormField lays out its input and leaves the input's own props alone. An input fills the field
 * from CSS, and a width on the input sizes it within the field.
 */
describe('FormField (desktop)', () => {
    beforeAll(() => initTestAppAsync());

    function renderField(child: ReactElement, props: Partial<FormFieldProps> = {}) {
        const model = new FormModel({fields: [{name: 'value', initialValue: 'Red'}]});
        onTestFinished(() => model.destroy());
        return render(
            form({model, children: formField({field: 'value', ...props, children: child})})
        );
    }

    it('leaves a sizeable input without an inline width or flex', () => {
        const {container} = renderField(textInput());
        const root = container.querySelector<HTMLElement>('.xh-text-input');
        expect(root.style.width).toBe('');
        expect(root.style.flex).toBe('');
    });

    it('keeps a width set on the input', () => {
        const {container} = renderField(textInput({width: 120}));
        expect(container.querySelector<HTMLElement>('.xh-text-input').style.width).toBe('120px');
    });

    it('wraps a filling input in a block tooltip target when minimal', () => {
        const {container} = renderField(picker({options: ['Red', 'Green']}), {minimal: true});
        expect(container.querySelector('.xh-picker').parentElement.tagName).toBe('DIV');
    });

    it('keeps an inline tooltip target for an input with its own width, or a control', () => {
        const sized = renderField(picker({options: ['Red'], width: 120}), {minimal: true});
        expect(sized.container.querySelector('.xh-picker').parentElement.tagName).toBe('SPAN');

        const control = renderField(switchInput(), {minimal: true});
        expect(control.container.querySelector('.xh-switch-input').parentElement.tagName).toBe(
            'SPAN'
        );
    });

    it('shows a read-only list of plain values as a comma-separated list, and objects as JSON', () => {
        expect(defaultReadonlyRenderer(['Red', 'Green'])).toBe('Red, Green');
        expect(defaultReadonlyRenderer([{id: 1}])).toBe(JSON.stringify([{id: 1}], null, 2));
    });

    it.each<[string, string, () => ReactElement]>([
        ['TextInput', '.xh-text-input', () => textInput()],
        ['DateInput', '.xh-date-input', () => dateInput()],
        ['Picker', '.xh-picker', () => picker({options: ['Red']})]
    ])(
        'puts the validation classes on the %s root, which draws the state',
        async (_, rootSelector, input) => {
            const model = new FormModel({fields: [{name: 'value', rules: [required]}]});
            onTestFinished(() => model.destroy());
            const {container} = render(
                form({model, children: formField({field: 'value', children: input()})})
            );
            await act(() => model.validateAsync({display: true}));

            const root = container.querySelector(rootSelector);
            expect(root.classList).toContain('xh-input');
            expect(root.classList).toContain('xh-input--invalid');
        }
    );
});
