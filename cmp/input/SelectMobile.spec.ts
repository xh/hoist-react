/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {SelectProps} from '@xh/hoist/cmp/input';
import {select} from '@xh/hoist/cmp/input';
import {HoistModel} from '@xh/hoist/core';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, waitFor} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * The shared Select in a mobile app. These guard the mobile defaults, which keep the on-screen
 * keyboard closed, and the full-screen view that keeps typed entry above it. Select.spec.ts covers
 * the desktop app.
 */
describe('Select (mobile)', () => {
    beforeAll(async () => {
        await initTestAppAsync({isMobileApp: true});
        // jsdom has no layout, so lacks the `scrollIntoView()` that Select calls on opening its menu.
        Element.prototype.scrollIntoView = () => {};
    });

    it('takes no typed input by default, so tapping it does not open the keyboard', () => {
        const {input} = renderSelect('US');
        expect(input.inputMode).toBe('none');
    });

    it('takes typed input with enableFilter', () => {
        const {input} = renderSelect('US', {enableFilter: true});
        expect(input.inputMode).not.toBe('none');
    });

    it('commits the option the user picks', async () => {
        const {input, model} = renderSelect('US');
        fireEvent.keyDown(input, {key: 'ArrowDown'});
        await pickOption('EU');
        expect(model.value).toBe('EU');
    });

    it('commits an array of values with enableMulti', async () => {
        const {input, model} = renderSelect(['US'], {enableMulti: true});
        fireEvent.keyDown(input, {key: 'ArrowDown'});
        await pickOption('EU');
        expect(model.value).toEqual(['US', 'EU']);
    });

    describe('with enableFullscreen', () => {
        it('shows the select in a full-screen view with its title when focused', () => {
            const {input} = renderSelect('US', {enableFullscreen: true, fullscreenTitle: 'Region'});
            fireEvent.focus(input);

            const view = fullscreenPortal();
            expect(view.querySelector('.xh-select')).not.toBeNull();
            expect(view.textContent).toContain('Region');
        });

        // Guards a v92 regression: a high `fullscreenZIndex` hid the menu behind the view.
        it('renders its menu inside the view, so the menu shows at any fullscreenZIndex', async () => {
            const {input} = renderSelect('US', {enableFullscreen: true, fullscreenZIndex: 10002});
            fireEvent.focus(input);

            await waitFor(() =>
                expect(fullscreenPortal().querySelector('.xh-select__menu')).not.toBeNull()
            );
        });

        it('commits the picked option and closes the view', async () => {
            const {input, model} = renderSelect('US', {enableFullscreen: true});
            fireEvent.focus(input);

            // The view opens its menu on focus.
            await pickOption('EU');
            expect(model.value).toBe('EU');
            expect(fullscreenPortal().querySelector('.xh-select')).toBeNull();
        });

        it('closes the view and keeps the value on browser Back', async () => {
            const {input, model} = renderSelect('US', {enableFullscreen: true});
            fireEvent.focus(input);
            expect(fullscreenPortal().querySelector('.xh-select')).not.toBeNull();

            window.history.back();
            await waitFor(() => expect(fullscreenPortal().querySelector('.xh-select')).toBeNull());
            expect(model.value).toBe('US');
        });
    });
});

//------------------
// Helpers
//------------------
function renderSelect(value: any, props: Partial<SelectProps> = {}) {
    const model = new FormModel(value);
    onTestFinished(() => model.destroy());
    const {container} = render(
        select({model, bind: 'value', options: ['US', 'Emerging Markets', 'EU'], ...props})
    );
    return {model, input: container.querySelector('input')};
}

async function pickOption(label: string) {
    const option = await waitFor(() => {
        const ret = Array.from(document.querySelectorAll('.xh-select__option')).find(
            it => it.textContent === label
        );
        expect(ret).toBeDefined();
        return ret;
    });
    fireEvent.click(option);
}

function fullscreenPortal(): HTMLElement {
    return document.getElementById('xh-select-input-fullscreen-portal');
}

class FormModel extends HoistModel {
    @bindable accessor value: any;

    constructor(value: any) {
        super();
        this.value = value;
    }
}
