/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {numberInput} from '@xh/hoist/cmp/input';
import {HoistModel} from '@xh/hoist/core';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * How the shared NumberInput edits, steps and commits numbers in a desktop app.
 * NumberInputMobile.spec.ts covers the mobile defaults.
 */
describe('NumberInput (desktop)', () => {
    beforeAll(() => initTestAppAsync());

    it('renders a text input with Hoist control classes', () => {
        const {input} = renderBound(null, {});
        expect(input.type).toBe('text');
        expect(input.classList).toContain('xh-input-group__input');
        expect(input.closest('.xh-numeric-input').classList).toContain('xh-number-input');
        expect(input.getAttribute('inputmode')).toBeNull();
    });

    it('takes its default width from CSS, and applies every layout prop to its root', () => {
        const {input} = renderBound(null, {height: 40, minWidth: 300}),
            root = input.closest<HTMLElement>('.xh-numeric-input');
        expect(root.style.width).toBe('');
        expect(root.style.height).toBe('40px');
        expect(root.style.minWidth).toBe('300px');
        expect(input.parentElement.getAttribute('style')).toBeNull();
    });

    it('applies style to its root, not to the native input', () => {
        const {input} = renderBound(null, {style: {marginTop: 4, width: 300}}),
            root = input.closest<HTMLElement>('.xh-numeric-input');
        expect(root.style.marginTop).toBe('4px');
        expect(root.style.width).toBe('300px');
        expect(input.style.marginTop).toBe('');
        expect(input.style.textAlign).toBe('right');
    });

    it('lets explicit width and flex props win over style', () => {
        const {input} = renderBound(null, {style: {flex: 1, width: 300}, flex: 0, width: null}),
            root = input.closest<HTMLElement>('.xh-numeric-input');
        expect(root.style.flexGrow).toBe('0');
        expect(root.style.width).toBe('');
    });

    it('commits typed digits on Enter', () => {
        const {input, model} = renderBound(null, {});
        fireEvent.focus(input);
        fireEvent.change(input, {target: {value: '42.5'}});
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(model.value).toBe(42.5);
    });

    it('steps with the arrow keys - Shift for a major step, Alt for a minor one', () => {
        const {input, model} = renderBound(5, {precision: 2});
        fireEvent.focus(input);

        fireEvent.keyDown(input, {key: 'ArrowUp'});
        expect(input.value).toBe('6');
        fireEvent.keyDown(input, {key: 'ArrowUp', shiftKey: true});
        expect(input.value).toBe('16');
        fireEvent.keyDown(input, {key: 'ArrowDown', altKey: true});
        expect(input.value).toBe('15.99');

        fireEvent.keyDown(input, {key: 'Enter'});
        expect(model.value).toBe(15.99);
    });

    it('keeps a stepped value within min and max', () => {
        const {input} = renderBound(9, {max: 10});
        fireEvent.focus(input);
        fireEvent.keyDown(input, {key: 'ArrowUp', shiftKey: true});
        expect(input.value).toBe('10');
    });

    it('blocks keys that cannot appear in a number, but not modified ones', () => {
        const {input} = renderBound(null, {});
        expect(isBlocked(input, {key: 'a'})).toBe(true);
        expect(isBlocked(input, {key: '7'})).toBe(false);
        expect(isBlocked(input, {key: 'a', ctrlKey: true})).toBe(false);
    });

    it('allows letters for shorthand units', () => {
        const {input, model} = renderBound(null, {enableShorthandUnits: true});
        expect(isBlocked(input, {key: 'k'})).toBe(false);
        fireEvent.focus(input);
        fireEvent.change(input, {target: {value: '2k'}});
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(model.value).toBe(2000);
    });

    it('strips non-numeric characters from pasted text', () => {
        const {input, model} = renderBound(null, {});
        fireEvent.focus(input);
        fireEvent.paste(input);
        fireEvent.change(input, {target: {value: '$1x23'}});
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(model.value).toBe(123);
    });

    it('steps a value shown with commas while editing', () => {
        const {input} = renderBound(1234, {displayWithCommas: 'always'});
        fireEvent.focus(input);
        expect(input.value).toBe('1,234');
        fireEvent.keyDown(input, {key: 'ArrowUp'});
        expect(input.value).toBe('1,235');
    });
});

//------------------
// Helpers
//------------------
class FormModel extends HoistModel {
    @bindable accessor value: number;

    constructor(value: number) {
        super();
        this.value = value;
    }
}

function renderBound(value: number, props: any) {
    const model = new FormModel(value);
    onTestFinished(() => model.destroy());
    render(numberInput({model, bind: 'value', testId: 'input', ...props}));
    const input = screen.getByTestId('input') as HTMLInputElement;
    return {input, model};
}

// A typed key is blocked if its keydown or keypress has its default prevented.
function isBlocked(input: HTMLElement, init: {key: string; ctrlKey?: boolean}): boolean {
    const charCode = init.key.charCodeAt(0);
    return !fireEvent.keyDown(input, init) || !fireEvent.keyPress(input, {...init, charCode});
}
