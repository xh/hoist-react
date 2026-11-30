/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {HoistModel} from '@xh/hoist/core';
import {searchInput} from '@xh/hoist/mobile/cmp/input';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * SearchInput is a TextInput preset: a native search input with a search icon and a clear button.
 * These guard the preset and how it commits in a mobile app, where apps use it most.
 */
describe('SearchInput (mobile)', () => {
    beforeAll(() => initTestAppAsync({isMobileApp: true}));

    it('renders a search input with the bound value and a search icon', () => {
        const {input} = renderInput('ibm');
        expect(input.type).toBe('search');
        expect(input.value).toBe('ibm');
        expect(
            input.parentElement.querySelector('.xh-input-group__left-element svg')
        ).not.toBeNull();
        expect(input.closest('.xh-search-input').classList).toContain('xh-text-input');
    });

    it('commits the trimmed value on Enter', () => {
        const {input, model} = renderInput(null);
        fireEvent.focus(input);
        fireEvent.change(input, {target: {value: '  aapl '}});
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(model.value).toBe('aapl');
    });

    // An empty search commits null, never ''.
    it('commits a cleared or whitespace-only entry as null', () => {
        const {input, model} = renderInput('ibm');
        fireEvent.focus(input);
        fireEvent.change(input, {target: {value: ''}});
        fireEvent.keyDown(input, {key: 'Enter'});
        expect(model.value).toBeNull();

        const other = renderInput('msft', {testId: 'search2'});
        fireEvent.focus(other.input);
        fireEvent.change(other.input, {target: {value: '  '}});
        fireEvent.blur(other.input);
        expect(other.model.value).toBeNull();
    });

    it('clears and commits null via its clear button, which is out of the tab order', () => {
        const {model} = renderInput('ibm'),
            clearBtn = screen.getByTestId('search-clear-btn');
        expect(clearBtn.tabIndex).toBe(-1);
        fireEvent.click(clearBtn);
        expect(model.value).toBeNull();
    });

    it('hides the clear button when enableClear is false', () => {
        renderInput('ibm', {enableClear: false});
        expect(screen.queryByTestId('search-clear-btn')).toBeNull();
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

function renderInput(value: string, props: any = {}) {
    const model = new FormModel(value);
    onTestFinished(() => model.destroy());
    const testId = props.testId ?? 'search';
    render(searchInput({model, bind: 'value', ...props, testId}));
    const input = screen.getByTestId(testId) as HTMLInputElement;
    return {input, model};
}
