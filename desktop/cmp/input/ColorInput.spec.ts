/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {HoistModel} from '@xh/hoist/core';
import {colorInput} from '@xh/hoist/desktop/cmp/input';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen, within} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * ColorInput offers the registered colors as swatches, and takes a color name or a hex as its
 * value.
 */
describe('ColorInput', () => {
    beforeAll(() => initTestAppAsync());

    function open(props: object = {}, value: string = null): ValueModel {
        const model = new ValueModel();
        model.value = value;
        onTestFinished(() => model.destroy());
        render(colorInput({model, bind: 'value', testId: 'color', ...props}));
        fireEvent.click(screen.getByTestId('color-trigger'));
        return model;
    }

    const menu = () => document.querySelector('.xh-color-input__menu') as HTMLElement;

    it('offers the registered colors by group, semantic first', () => {
        open();
        const labels = [...menu().querySelectorAll('.xh-color-input__group-label')].map(
            it => it.textContent
        );
        expect(labels.slice(0, 3)).toEqual(['Semantic', 'Intents', 'Palette']);
        expect(labels.at(-1)).toBe('Custom');
    });

    it('sets a color name from a swatch, and closes', () => {
        const model = open();
        fireEvent.click(within(menu()).getByLabelText('Negative'));
        expect(model.value).toBe('negative');
        expect(menu()).toBeNull();
    });

    it('narrows to the given colors, in order, and offers None with enableClear', () => {
        const model = open(
            {colors: ['teal', 'warning'], enableClear: true, enableCustom: false},
            'teal'
        );
        const names = [...menu().querySelectorAll('.xh-swatch')].map(it =>
            it.getAttribute('aria-label')
        );
        expect(names).toEqual(['None', 'Teal', 'Warning']);

        fireEvent.click(within(menu()).getByLabelText('None'));
        expect(model.value).toBeNull();
    });

    it('sets a hex from the hex field once it is complete', () => {
        const model = open();
        const hex = menu().querySelector('.xh-color-input__custom input:not([type=color])');
        fireEvent.change(hex, {target: {value: '#0a8'}});
        expect(model.value).toBe('#0a8');
        fireEvent.change(hex, {target: {value: '#0a8f8'}});
        expect(model.value).toBe('#0a8');
        fireEvent.change(hex, {target: {value: '0A8F8A'}});
        expect(model.value).toBe('#0a8f8a');
    });

    it('shows the label of a registered color, and a hex in upper case', () => {
        const model = new ValueModel();
        onTestFinished(() => model.destroy());
        model.value = 'accent';
        render(colorInput({model, bind: 'value', testId: 'named'}));
        expect(screen.getByTestId('named-trigger').textContent).toContain('Accent');

        model.value = '#0a8f8a';
        render(colorInput({model, bind: 'value', testId: 'hex'}));
        expect(screen.getByTestId('hex-trigger').textContent).toContain('#0A8F8A');
    });
});

//------------------
// Helpers
//------------------
class ValueModel extends HoistModel {
    @bindable accessor value: string = null;
}
