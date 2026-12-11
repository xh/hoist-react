/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {div} from '@xh/hoist/cmp/layout';
import {numberInput} from '@xh/hoist/cmp/input';
import {HoistModel} from '@xh/hoist/core';
import {bindable} from '@xh/hoist/mobx';
import {wait} from '@xh/hoist/promise';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * How the shared NumberInput edits, steps and commits numbers in a desktop app.
 * NumberInputMobile.spec.ts covers the mobile defaults.
 */
describe('NumberInput (desktop)', () => {
    beforeAll(() => initTestAppAsync());

    it('renders a text input with Hoist control classes, and the id it is given', () => {
        const {input} = renderBound(null, {id: 'qty-input'});
        expect(input.type).toBe('text');
        expect(input.id).toBe('qty-input');
        expect(input.classList).toContain('xh-input-group__input');
        expect(input.closest('.xh-numeric-input').classList).toContain('xh-number-input');
        expect(input.getAttribute('inputmode')).toBeNull();
        expect(input.style.textAlign).toBe('right');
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

    describe('selectOnFocus', () => {
        it('selects the text of a focused input', async () => {
            const [input] = renderPair({selectOnFocus: true}),
                select = vi.spyOn(input, 'select');
            input.focus();
            await wait();
            expect(select).toHaveBeenCalledOnce();
        });

        // In Chrome, select() also takes focus, so a stale select on the first input pulled
        // focus back from the second, and the two inputs then traded focus in an endless loop.
        it('skips the select once focus has moved on to another input', async () => {
            const [first, second] = renderPair({selectOnFocus: true}),
                firstSelect = vi.spyOn(first, 'select'),
                secondSelect = vi.spyOn(second, 'select');
            first.focus();
            second.focus();
            await wait();
            expect(firstSelect).not.toHaveBeenCalled();
            expect(secondSelect).toHaveBeenCalledOnce();
            expect(document.activeElement).toBe(second);
        });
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

// Two inputs side by side, each bound to its own model.
function renderPair(props: any): [HTMLInputElement, HTMLInputElement] {
    const models = [new FormModel(1), new FormModel(2)];
    onTestFinished(() => models.forEach(it => it.destroy()));
    render(
        div(
            numberInput({model: models[0], bind: 'value', testId: 'first', ...props}),
            numberInput({model: models[1], bind: 'value', testId: 'second', ...props})
        )
    );
    return [
        screen.getByTestId('first') as HTMLInputElement,
        screen.getByTestId('second') as HTMLInputElement
    ];
}

// A typed key is blocked if its keydown or keypress has its default prevented.
function isBlocked(input: HTMLElement, init: {key: string; ctrlKey?: boolean}): boolean {
    const charCode = init.key.charCodeAt(0);
    return !fireEvent.keyDown(input, init) || !fireEvent.keyPress(input, {...init, charCode});
}
