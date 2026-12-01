/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {textArea, textInput} from '@xh/hoist/cmp/input';
import {HoistModel} from '@xh/hoist/core';
import {Icon} from '@xh/hoist/icon';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen} from '@testing-library/react';
import {createRef} from 'react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * How the shared TextInput and TextArea render and commit values in a desktop app. Forms, filters
 * and dialogs across desktop bind to them. TextInputMobile.spec.ts covers the mobile defaults.
 */
describe('TextInput and TextArea (desktop)', () => {
    beforeAll(() => initTestAppAsync());

    it('renders a native text input in a Hoist input group', () => {
        const {input} = renderBound(textInput, 'Hello', {placeholder: 'Name'});
        expect(input.tagName).toBe('INPUT');
        expect(input.type).toBe('text');
        expect(input.value).toBe('Hello');
        expect(input.placeholder).toBe('Name');
        expect(input.classList).toContain('xh-input-group__input');
        expect(input.parentElement.classList).toContain('xh-input-group');
        expect(input.closest('.xh-text-input')).not.toBeNull();
    });

    it('commits typed text on Enter, and an empty value as null', () => {
        const {input, model} = renderBound(textInput, 'a');
        fireEvent.change(input, {target: {value: 'abc'}});
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(model.value).toBe('abc');

        fireEvent.change(input, {target: {value: ''}});
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(model.value).toBeNull();
    });

    it('shows a left icon, and a clear button that clears the value', () => {
        const {input, model} = renderBound(textInput, 'abc', {
            leftIcon: Icon.search(),
            enableClear: true
        });
        const left = input.parentElement.firstElementChild;
        expect(left.classList).toContain('xh-input-group__left-element');
        expect(left.querySelector('svg')).not.toBeNull();

        fireEvent.click(screen.getByTestId('input-clear-btn'));
        expect(model.value).toBeNull();
    });

    it('focuses the input on a press elsewhere in the box, but not on an edge button', () => {
        const {input} = renderBound(textInput, 'abc', {leftIcon: Icon.search(), enableClear: true}),
            group = input.parentElement;

        fireEvent.mouseDown(group.querySelector('.xh-input-group__left-element'));
        expect(document.activeElement).toBe(input);

        input.blur();
        fireEvent.mouseDown(screen.getByTestId('input-clear-btn'));
        expect(document.activeElement).not.toBe(input);
    });

    it('marks the group disabled with the input', () => {
        const {input} = renderBound(textInput, 'a', {disabled: true});
        expect(input.disabled).toBe(true);
        expect(input.parentElement.classList).toContain('xh-input-group--disabled');
    });

    it('applies every layout prop to its root, not to the box', () => {
        const {input} = renderBound(textInput, 'a', {height: 40, minWidth: 300, margin: 4}),
            root = input.closest<HTMLElement>('.xh-text-input');
        expect(root.style.height).toBe('40px');
        expect(root.style.minWidth).toBe('300px');
        expect(root.style.margin).toBe('4px');
        expect(input.parentElement.getAttribute('style')).toBeNull();
    });

    it('renders a native textarea that commits on Enter', () => {
        const {input, model} = renderBound(textArea, 'one');
        expect(input.tagName).toBe('TEXTAREA');
        fireEvent.change(input, {target: {value: 'two'}});
        // The keydown is not cancelled, so the browser still types the new line.
        expect(fireEvent.keyDown(input, {key: 'Enter'})).toBe(true);
        expect(model.value).toBe('two');
    });

    it('passes native props to the input', () => {
        const inputRef = createRef<HTMLInputElement>(),
            {input} = renderBound(textInput, 'a', {
                id: 'name-input',
                autoCapitalize: 'none',
                autoFocus: true,
                inputRef
            });
        expect(input.id).toBe('name-input');
        expect(input.getAttribute('autocapitalize')).toBe('none');
        expect(document.activeElement).toBe(input);
        expect(inputRef.current).toBe(input);
    });

    it('does not commit a textarea on Shift + Enter', () => {
        const {input, model} = renderBound(textArea, 'one');
        fireEvent.change(input, {target: {value: 'two'}});
        fireEvent.keyDown(input, {key: 'Enter', shiftKey: true});
        expect(model.value).toBe('one');
    });
});

//------------------
// Helpers
//------------------
class FormModel extends HoistModel {
    @bindable accessor value: string;

    constructor(value: string) {
        super();
        this.value = value;
    }
}

function renderBound(factory, value: string, props: any = {}) {
    const model = new FormModel(value);
    onTestFinished(() => model.destroy());
    render(factory({model, bind: 'value', testId: 'input', ...props}));
    const input = screen.getByTestId(props.testId ?? 'input') as HTMLInputElement;
    return {input, model};
}
