/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {FieldModel} from '@xh/hoist/cmp/form';
import {form, FormModel} from '@xh/hoist/cmp/form';
import {switchInput, textInput} from '@xh/hoist/cmp/input';
import {htmlButton, span} from '@xh/hoist/cmp/layout';
import {required} from '@xh/hoist/data';
import type {FormFieldProps} from '@xh/hoist/desktop/cmp/form';
import {defaultReadonlyRenderer, formField} from '@xh/hoist/desktop/cmp/form';
import {dateInput, picker} from '@xh/hoist/desktop/cmp/input';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {act, render} from '@testing-library/react';
import type {ReactElement} from 'react';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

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
});

/**
 * Apps put per-field buttons beside an input with `rightItems`, and swap or wrap the input with
 * `inputRenderer` - often for every field at once, through a form's `fieldDefaults`.
 */
describe('FormField rightItems and inputRenderer (desktop)', () => {
    beforeAll(() => initTestAppAsync());

    const reset = htmlButton({className: 'reset', children: 'Reset'});

    describe('rightItems', () => {
        it('follows the input in its row when inline', () => {
            const el = renderItemsField({inline: true, rightItems: [reset]}),
                row = el.querySelector('.xh-form-field__inner > .xh-form-field__input-row');

            expect(row.children[0].matches('input, .xh-input')).toBe(true);
            expect(row.querySelector('.xh-form-field__right-items .reset')).not.toBeNull();
        });

        it('sits after the input, for the label row, when stacked', () => {
            const el = renderItemsField({rightItems: [reset]});

            expect(el.classList).toContain('xh-form-field--right-items');
            expect(el.querySelector('.xh-form-field__input-row')).toBeNull();
            expect(el.lastElementChild.matches('.xh-form-field__right-items')).toBe(true);
            expect(el.lastElementChild.querySelector('.reset')).not.toBeNull();
        });

        it('takes a function of the field model, and keys the elements itself', () => {
            const error = vi.spyOn(console, 'error').mockImplementation(() => {}),
                rightItems = vi.fn((f: FieldModel) => [
                    span({className: 'a', children: f.name}),
                    span({className: 'b', children: f.name})
                ]),
                el = renderItemsField({inline: true, rightItems});

            expect(rightItems).toHaveBeenCalledWith(expect.objectContaining({name: 'title'}));
            expect(el.querySelectorAll('.xh-form-field__right-items span')).toHaveLength(2);
            expect(error.mock.calls.flat().join()).not.toMatch(/unique "key"/);
            error.mockRestore();
        });

        it('render only while the field is not readonly', () => {
            const {el, formModel} = renderItemsForm({rightItems: [reset]});
            expect(el.querySelector('.reset')).not.toBeNull();

            act(() => (formModel.readonly = true));
            expect(el.querySelector('.reset')).toBeNull();
            expect(el.classList).not.toContain('xh-form-field--right-items');
        });

        it('come from fieldDefaults, and a field turns them off with null', () => {
            const {container} = renderItemsForms(
                {rightItems: [reset]},
                formField({field: 'title', children: textInput()}),
                formField({field: 'size', rightItems: null, children: textInput()})
            );

            expect(container.querySelectorAll('.reset')).toHaveLength(1);
        });
    });

    describe('rightItemsWidth', () => {
        it('reserves its width on an inline field, with or without items', () => {
            const without = renderItemsField({inline: true, rightItemsWidth: 48}),
                items = without.querySelector<HTMLElement>(
                    '.xh-form-field__input-row > .xh-form-field__right-items'
                );

            expect(items.style.width).toBe('48px');
            expect(items.children).toHaveLength(0);
        });

        it('keeps the width reserved while readonly', () => {
            const {el, formModel} = renderItemsForm({
                inline: true,
                rightItems: [reset],
                rightItemsWidth: 48
            });

            act(() => (formModel.readonly = true));
            expect(el.querySelector<HTMLElement>('.xh-form-field__right-items').style.width).toBe(
                '48px'
            );
        });

        it('is ignored when stacked', () => {
            const el = renderItemsField({rightItemsWidth: 48});

            expect(el.querySelector('.xh-form-field__right-items')).toBeNull();
            expect(el.querySelector('.xh-form-field__input-row')).toBeNull();
        });
    });

    describe('inputRenderer', () => {
        it('gets the bound input, with the id the label points at', () => {
            let received: ReactElement;
            const el = renderItemsField({
                inputRenderer: (input: ReactElement, f: FieldModel) => {
                    received = input;
                    return span({className: 'wrapped', children: [f.name, input]});
                }
            });

            expect(received.props).toMatchObject({bind: 'value', id: expect.any(String)});
            expect(el.querySelector('label').htmlFor).toBe(received.props['id']);
            expect(el.querySelector('.wrapped input').id).toBe(received.props['id']);
        });

        it('replaces the input with what it returns', () => {
            const el = renderItemsField({
                inputRenderer: () => span({className: 'chip', children: 'x'})
            });

            expect(el.querySelector('input')).toBeNull();
            expect(el.querySelector('.xh-form-field__inner > .chip')).not.toBeNull();
        });

        it('is not called while the field is readonly', () => {
            const inputRenderer = vi.fn(input => input),
                {formModel} = renderItemsForm({inputRenderer});

            inputRenderer.mockClear();
            act(() => (formModel.readonly = true));
            expect(inputRenderer).not.toHaveBeenCalled();
        });
    });
});

function renderItemsField(props: Partial<FormFieldProps>): HTMLElement {
    return renderItemsForm(props).el;
}

function renderItemsForm(props: Partial<FormFieldProps>) {
    const {container, formModel} = renderItemsForms(
        {},
        formField({field: 'title', ...props, children: textInput()})
    );
    return {el: container.querySelector<HTMLElement>('.xh-form-field'), formModel};
}

function renderItemsForms(fieldDefaults: Partial<FormFieldProps>, ...children: ReactElement[]) {
    const formModel = new FormModel({fields: [{name: 'title'}, {name: 'size'}]});
    onTestFinished(() => formModel.destroy());
    const {container} = render(form({model: formModel, fieldDefaults, children}));
    return {container, formModel};
}
