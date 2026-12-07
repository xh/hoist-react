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
import {toolbar} from '@xh/hoist/desktop/cmp/toolbar';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {act, fireEvent, render, screen} from '@testing-library/react';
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

    it.each<[string, string, string, () => ReactElement]>([
        ['a filling input', 'DIV', '.xh-picker', () => picker({options: ['Red']})],
        [
            'an input with its own width',
            'SPAN',
            '.xh-picker',
            () => picker({options: ['Red'], width: 120})
        ],
        ['a control', 'SPAN', '.xh-switch-input', () => switchInput()]
    ])('wraps %s in a %s tooltip target when minimal', (_, tagName, selector, input) => {
        const {container} = renderField(input(), {minimal: true});
        expect(container.querySelector(selector).parentElement.tagName).toBe(tagName);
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

    describe('testIds', () => {
        const tooShort = () => 'Too short',
            noDigits = () => 'Needs a digit';

        async function renderInvalid(rules, props: Partial<FormFieldProps> = {}) {
            const model = new FormModel({fields: [{name: 'code', rules}]});
            onTestFinished(() => model.destroy());
            const ret = render(
                form({
                    model,
                    testId: 'order',
                    children: formField({
                        field: 'code',
                        info: 'Six letters',
                        ...props,
                        children: textInput()
                    })
                })
            );
            await act(() => model.validateAsync({display: true}));
            return ret;
        }

        it('derives ids for the info and validation messages from the field testId', async () => {
            await renderInvalid([tooShort]);
            expect(screen.getByTestId('order-code-info-msg').textContent).toBe('Six letters');
            const msg = screen.getByTestId('order-code-validation-msg');
            expect(msg.classList).toContain('xh-form-field__inner__validation-msg');
            expect(msg.textContent).toBe('Too short');
        });

        it('puts the validation id on the first message when several show', async () => {
            await renderInvalid([tooShort, noDigits]);
            expect(screen.getByTestId('order-code-validation-msg').textContent).toBe(
                'Too short (...)'
            );
        });

        it('shows no message ids on a valid field', () => {
            const model = new FormModel({fields: [{name: 'code'}]});
            onTestFinished(() => model.destroy());
            render(
                form({
                    model,
                    testId: 'order',
                    children: formField({field: 'code', children: textInput()})
                })
            );
            expect(screen.queryByTestId('order-code-validation-msg')).toBeNull();
            expect(screen.queryByTestId('order-code-info-msg')).toBeNull();
        });

        it('derives an id for the validation tooltip of a minimal field', async () => {
            const {container} = await renderInvalid([tooShort, noDigits], {minimal: true});
            expect(screen.queryByTestId('order-code-validation-msg')).toBeNull();

            fireEvent.mouseEnter(container.querySelector('.xh-popover__target-wrapper'));
            const tip = await screen.findByTestId('order-code-validation-tooltip');
            expect([...tip.querySelectorAll('li')].map(it => it.textContent)).toEqual([
                'Too short',
                'Needs a digit'
            ]);
        });
    });
});

/**
 * A FormField takes its size, label side and minimal mode from its own props, then its Form's
 * `fieldDefaults`, then the container it sits in. A row, such as a toolbar, puts labels on the
 * left and shows validation in a tooltip. A compact row makes the field and its input compact.
 */
describe('FormField layout from its container (desktop)', () => {
    beforeAll(() => initTestAppAsync());

    type Wrap = (field: ReactElement) => ReactElement;
    const inBody: Wrap = f => f,
        inToolbar: Wrap = f => toolbar(f),
        inCompactToolbar: Wrap = f => toolbar({compact: true, children: f});

    function renderField(
        wrap: Wrap,
        props: Partial<FormFieldProps> = {},
        fieldDefaults: Partial<FormFieldProps> = {},
        child: ReactElement = textInput()
    ) {
        const model = new FormModel({fields: [{name: 'value', initialValue: 'Red'}]});
        onTestFinished(() => model.destroy());
        const {container} = render(
            form({
                model,
                fieldDefaults,
                children: wrap(
                    formField({field: 'value', label: 'Value', ...props, children: child})
                )
            })
        );
        return {
            field: container.querySelector<HTMLElement>('.xh-form-field'),
            input: container.querySelector<HTMLElement>('.xh-text-input')
        };
    }

    const classesOf = (el: HTMLElement, pattern: RegExp) =>
        [...el.classList].filter(it => pattern.test(it));
    const labelSideOf = (field: HTMLElement) => classesOf(field, /--label-/);
    const sizeOf = (el: HTMLElement) => classesOf(el, /--(compact|standard|large)$/);
    // A minimal field wraps its input in a tooltip target. Otherwise the input sits in the slot.
    const isMinimal = (input: HTMLElement) =>
        !input.parentElement.classList.contains('xh-form-field__inner');

    it('puts its label on top, at standard size and not minimal, in ordinary content', () => {
        const {field, input} = renderField(inBody);
        expect(labelSideOf(field)).toEqual(['xh-form-field--label-top']);
        expect(field.classList).not.toContain('xh-form-field--in-row');
        expect(sizeOf(field)).toEqual([]);
        expect(isMinimal(input)).toBe(false);
    });

    it('puts its label on the left and is minimal in a toolbar', () => {
        const {field, input} = renderField(inToolbar);
        expect(labelSideOf(field)).toEqual(['xh-form-field--label-left']);
        expect(field.classList).toContain('xh-form-field--in-row');
        expect(isMinimal(input)).toBe(true);
    });

    it('makes itself and its input compact in a compact toolbar', () => {
        const {field, input} = renderField(inCompactToolbar);
        expect(sizeOf(field)).toEqual(['xh-form-field--compact']);
        expect(sizeOf(input)).toEqual(['xh-input--compact']);
    });

    it('gives its own size to its input, unless the input sets one', () => {
        expect(sizeOf(renderField(inBody, {size: 'large'}).input)).toEqual(['xh-input--large']);
        const {field, input} = renderField(
            inCompactToolbar,
            {size: 'standard'},
            {},
            textInput({size: 'large'})
        );
        expect(sizeOf(field)).toEqual([]);
        expect(sizeOf(input)).toEqual(['xh-input--large']);
    });

    it("takes the Form's fieldDefaults over its container, and its own props over both", () => {
        const defaults: Partial<FormFieldProps> = {
            size: 'large',
            labelSide: 'top',
            minimal: false
        };
        const fromDefaults = renderField(inCompactToolbar, {}, defaults);
        expect(sizeOf(fromDefaults.field)).toEqual(['xh-form-field--large']);
        expect(labelSideOf(fromDefaults.field)).toEqual(['xh-form-field--label-top']);
        expect(isMinimal(fromDefaults.input)).toBe(false);

        const own = renderField(
            inCompactToolbar,
            {size: 'standard', labelSide: 'left', minimal: true},
            defaults
        );
        expect(sizeOf(own.field)).toEqual([]);
        expect(labelSideOf(own.field)).toEqual(['xh-form-field--label-left']);
        expect(isMinimal(own.input)).toBe(true);
    });

    it("maps deprecated inline: true to labelSide 'left', and inline: false to unset", () => {
        expect(labelSideOf(renderField(inBody, {inline: true}).field)).toEqual([
            'xh-form-field--label-left'
        ]);
        expect(labelSideOf(renderField(inToolbar, {inline: false}).field)).toEqual([
            'xh-form-field--label-left'
        ]);
        expect(labelSideOf(renderField(inBody, {inline: false}).field)).toEqual([
            'xh-form-field--label-top'
        ]);
    });

    it('does not set a label min width in a toolbar, and keeps an explicit labelWidth', () => {
        const label = (field: HTMLElement) =>
            field.querySelector<HTMLElement>('.xh-form-field__label');
        expect(label(renderField(inToolbar).field).style.minWidth).toBe('');
        const {field} = renderField(inToolbar, {labelWidth: 60});
        expect(label(field).style.width).toBe('60px');
        expect(label(field).style.minWidth).toBe('0px');
    });
});
