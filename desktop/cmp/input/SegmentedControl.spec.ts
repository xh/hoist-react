/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {HoistModel} from '@xh/hoist/core';
import {segmentedControl} from '@xh/hoist/desktop/cmp/input';
import {toolbar} from '@xh/hoist/desktop/cmp/toolbar';
import {Icon} from '@xh/hoist/icon';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen} from '@testing-library/react';
import type {ReactElement} from 'react';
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

    describe('size', () => {
        const root = () => screen.getByRole('radiogroup').parentElement;

        it('takes the size class from the size prop', () => {
            renderBound('week', {options, size: 'large'});
            expect(root().classList).toContain('xh-input--large');
        });

        it('is compact in a compact toolbar', () => {
            renderBound('week', {options}, el => toolbar({compact: true, children: [el]}));
            expect(root().classList).toContain('xh-input--compact');
        });

        it('keeps an explicit size in a compact toolbar', () => {
            renderBound('week', {options, size: 'standard'}, el =>
                toolbar({compact: true, children: [el]})
            );
            expect(root().classList).toContain('xh-input--standard');
            expect(root().classList).not.toContain('xh-input--compact');
        });

        it('treats the deprecated compact flag as size compact', () => {
            renderBound('week', {options, compact: true});
            expect(root().classList).toContain('xh-input--compact');
        });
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

function renderBound(
    value: string,
    props: any,
    wrap: (el: ReactElement) => ReactElement = el => el
) {
    const model = new FormModel(value);
    onTestFinished(() => model.destroy());
    render(wrap(segmentedControl({model, bind: 'value', ...props})));
    return {model};
}
