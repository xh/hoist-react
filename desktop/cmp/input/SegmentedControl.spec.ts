/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {HoistModel} from '@xh/hoist/core';
import type {SegmentedControlProps} from '@xh/hoist/desktop/cmp/input';
import {segmentedControl} from '@xh/hoist/desktop/cmp/input';
import {Icon} from '@xh/hoist/icon';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * How the desktop SegmentedControl shows and selects its options.
 */
describe('SegmentedControl (desktop)', () => {
    beforeAll(() => initTestAppAsync());

    const options = ['day', 'week', {value: 'month', label: 'Month', disabled: true}];

    it('renders a radio group of buttons, with only the selected one pressed in', () => {
        renderBound('week', {options});
        const radios = screen.getAllByRole('radio');
        expect(radios.map(it => it.textContent)).toEqual(['day', 'week', 'Month']);
        expect(radios.map(it => it.getAttribute('aria-checked'))).toEqual([
            'false',
            'true',
            'false'
        ]);
        expect(
            radios.map(it => it.classList.contains('xh-segmented-control__option--selected'))
        ).toEqual([false, true, false]);
        expect(radios.map(it => it.tabIndex)).toEqual([-1, 0, -1]);
        expect((radios[2] as HTMLButtonElement).disabled).toBe(true);
        expect(screen.getByRole('radiogroup').classList).toContain('xh-segmented-control__options');
    });

    it('selects an option on click', () => {
        const {model} = renderBound('week', {options});
        fireEvent.click(screen.getByText('day'));
        expect(model.value).toBe('day');
    });

    it('moves the selection with the arrow keys, skipping disabled options and wrapping', () => {
        const {model} = renderBound('week', {options});
        const week = screen.getByText('week').closest('button');
        week.focus();
        fireEvent.keyDown(week, {key: 'ArrowRight'});
        expect(model.value).toBe('day');
        expect(document.activeElement).toBe(screen.getByText('day').closest('button'));
    });

    it('makes the first option tabbable when nothing is selected', () => {
        renderBound(null, {options});
        expect(screen.getAllByRole('radio').map(it => it.tabIndex)).toEqual([0, -1, -1]);
    });

    it('renders an icon-only option without a text element', () => {
        renderBound(null, {options: [{value: 'a', icon: Icon.add()}]});
        const radio = screen.getByRole('radio');
        expect(radio.querySelector('svg')).not.toBeNull();
        expect(radio.querySelector('.xh-segmented-control__option-text')).toBeNull();
    });

    it('applies layout props as styles, not HTML attributes', () => {
        renderBound('week', {options, width: 150, flexGrow: 2});
        const el = screen.getByRole('radiogroup').parentElement;
        expect(el.style.width).toBe('150px');
        expect(el.style.flexGrow).toBe('2');
        expect(el.hasAttribute('width')).toBe(false);
    });

    it('treats the deprecated compact flag as size compact', () => {
        renderBound('week', {options, compact: true});
        expect(screen.getByRole('radiogroup').parentElement.classList).toContain(
            'xh-input--compact'
        );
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

function renderBound(value: string, props: any) {
    const model = new FormModel(value);
    onTestFinished(() => model.destroy());
    render(segmentedControl({model, bind: 'value', ...props}));
    return {model};
}

/**
 * A two-option SegmentedControl with `toggleOnClick` stands in for a switch on desktop - On / Off,
 * Show / Hide - so any click on it must flip the value, as a switch would.
 */
describe('SegmentedControl toggleOnClick (desktop)', () => {
    beforeAll(() => initTestAppAsync());

    it('flips the value when the selected segment is clicked', () => {
        const {model, el} = renderControl(true, {toggleOnClick: true});

        fireEvent.click(segment(el, 'On'));
        expect(model.value).toBe(false);
        fireEvent.click(segment(el, 'Off'));
        expect(model.value).toBe(true);
    });

    it('selects the clicked segment when it is not selected', () => {
        const {model, el} = renderControl(true, {toggleOnClick: true});

        fireEvent.click(segment(el, 'Off'));
        expect(model.value).toBe(false);
    });

    it('flips the value on a click on the tray between segments', () => {
        const {model, el} = renderControl(false, {toggleOnClick: true});

        fireEvent.click(el);
        expect(model.value).toBe(true);
    });

    it('selects the clicked segment when nothing is selected yet', () => {
        const {model, el} = renderControl(null, {toggleOnClick: true});

        fireEvent.click(segment(el, 'Off'));
        expect(model.value).toBe(false);
    });

    // jsdom doesn't turn Space or Enter into a click on a focused button, as browsers do, so
    // this checks what they rely on: the selected segment is the tab stop, and its click flips.
    it('keeps the selected segment as the only tab stop, for Space and Enter to flip', () => {
        const {model, el} = renderControl(true, {toggleOnClick: true}),
            stops = Array.from(el.querySelectorAll('button')).filter(b => b.tabIndex === 0);

        expect(stops).toEqual([segment(el, 'On')]);
        fireEvent.click(stops[0]);
        expect(model.value).toBe(false);
        expect(el.querySelector('button[tabindex="0"]')).toBe(segment(el, 'Off'));
    });

    it('does not toggle without the prop, with three options, or when disabled', () => {
        const plain = renderControl(true, {});
        fireEvent.click(segment(plain.el, 'On'));
        expect(plain.model.value).toBe(true);

        const three = renderControl('a', {
            toggleOnClick: true,
            options: ['a', 'b', 'c']
        });
        fireEvent.click(segment(three.el, 'a'));
        expect(three.model.value).toBe('a');

        const disabled = renderControl(true, {toggleOnClick: true, disabled: true});
        fireEvent.click(disabled.el);
        expect(disabled.model.value).toBe(true);
    });
});

class ValueModel extends HoistModel {
    @bindable accessor value: any;
}

function renderControl(value: any, props: Partial<SegmentedControlProps>) {
    const model = new ValueModel();
    model.value = value;
    const el = render(
        segmentedControl({
            model,
            bind: 'value',
            options: [
                {value: true, label: 'On'},
                {value: false, label: 'Off'}
            ],
            ...props
        } as SegmentedControlProps)
    ).container.querySelector<HTMLElement>('.xh-segmented-control');
    return {model, el};
}

function segment(el: HTMLElement, label: string): HTMLElement {
    return Array.from(el.querySelectorAll('button')).find(b => b.textContent === label);
}
