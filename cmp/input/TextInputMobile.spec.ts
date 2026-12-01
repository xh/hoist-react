/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {textArea, textInput} from '@xh/hoist/cmp/input';
import {HoistModel} from '@xh/hoist/core';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen} from '@testing-library/react';
import {createRef} from 'react';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * The shared TextInput and TextArea in a mobile app. These guard how and when the value reaches the
 * model, and the mobile defaults. TextInput.spec.ts covers the desktop app.
 */
describe('TextInput and TextArea (mobile)', () => {
    beforeAll(() => initTestAppAsync({isMobileApp: true}));

    it('renders the bound value in a text input, in the shared input box', () => {
        const {input} = renderInput('hello');
        expect(input.tagName).toBe('INPUT');
        expect(input.type).toBe('text');
        expect(input.value).toBe('hello');
        expect(input.parentElement.classList).toContain('xh-input-group');
    });

    it('fills its parent by default, with no inline width', () => {
        const {input} = renderInput('a');
        expect(input.closest<HTMLElement>('.xh-text-input').style.width).toBe('');
    });

    it('lets explicit width and flex props win over style', () => {
        const {input} = renderInput('a', {style: {flex: 1, width: 300}, flex: 0, width: null}),
            root = input.closest<HTMLElement>('.xh-text-input');
        expect(root.style.flexGrow).toBe('0');
        expect(root.style.width).toBe('');
    });

    it('applies style to its root, not to the native input', () => {
        const {input} = renderInput('a', {style: {marginTop: 4}});
        expect(input.closest<HTMLElement>('.xh-text-input').style.marginTop).toBe('4px');
        expect(input.style.marginTop).toBe('');
    });

    it('passes autoCapitalize to the input', () => {
        const {input} = renderInput('a', {autoCapitalize: 'none'});
        expect(input.getAttribute('autocapitalize')).toBe('none');
    });

    it('applies id, autoFocus and inputRef to the input', () => {
        const inputRef = createRef<HTMLInputElement>(),
            {input} = renderInput('a', {id: 'name-input', autoFocus: true, inputRef});
        expect(input.id).toBe('name-input');
        expect(document.activeElement).toBe(input);
        expect(inputRef.current).toBe(input);
    });

    it('commits on blur, not on every keystroke', () => {
        const {input, model} = renderInput('a');
        fireEvent.focus(input);
        fireEvent.change(input, {target: {value: 'abc'}});
        expect(model.value).toBe('a');
        fireEvent.blur(input);
        expect(model.value).toBe('abc');
    });

    it('commits on Enter', () => {
        const {input, model} = renderInput('a');
        fireEvent.focus(input);
        fireEvent.change(input, {target: {value: 'abc'}});
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(model.value).toBe('abc');
    });

    it('commits a cleared or whitespace-only entry as null', () => {
        const {input, model} = renderInput('a');
        fireEvent.focus(input);
        fireEvent.change(input, {target: {value: '   '}});
        fireEvent.blur(input);
        expect(model.value).toBeNull();
    });

    it('clears and commits via the clear button', () => {
        const onCommit = vi.fn(),
            {model} = renderInput('abc', {enableClear: true, onCommit});
        fireEvent.click(screen.getByTestId('name-clear-btn'));
        expect(model.value).toBeNull();
        expect(onCommit).toHaveBeenCalledWith(null, 'abc');
    });

    it('hides the clear button when empty or disabled', () => {
        renderInput(null, {enableClear: true});
        expect(screen.queryByTestId('name-clear-btn')).toBeNull();
        renderInput('abc', {enableClear: true, disabled: true, testId: 'other'});
        expect(screen.queryByTestId('other-clear-btn')).toBeNull();
    });

    it('applies domAttrs to the input itself', () => {
        const {input} = renderInput('a', {domAttrs: {'aria-label': 'Name'}});
        expect(input.getAttribute('aria-label')).toBe('Name');
    });

    it('renders a textarea with the desktop class, filling its parent', () => {
        const {input} = renderInput('one', {}, textArea);
        expect(input.tagName).toBe('TEXTAREA');
        expect(input.classList).toContain('xh-text-area');
        expect(input.classList).not.toContain('xh-textarea');
        // No inline width: CSS stretches it to fill, margins included.
        expect(input.style.width).toBe('');
    });

    it('commits a textarea on Enter, without blocking the new line', () => {
        const {input, model} = renderInput('one', {}, textArea);
        fireEvent.focus(input);
        fireEvent.change(input, {target: {value: 'two'}});
        expect(fireEvent.keyDown(input, {key: 'Enter'})).toBe(true);
        expect(model.value).toBe('two');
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

function renderInput(value: string, props: any = {}, factory = textInput) {
    const model = new FormModel(value);
    onTestFinished(() => model.destroy());
    render(factory({model, bind: 'value', testId: 'name', ...props}));
    const input = screen.getByTestId(props.testId ?? 'name') as HTMLInputElement;
    return {input, model};
}
