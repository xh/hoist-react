/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {numberInput, textArea, textInput} from '@xh/hoist/cmp/input';
import {HoistModel} from '@xh/hoist/core';
import {
    codeInput,
    dateInput,
    iconPicker,
    picker,
    select,
    slider
} from '@xh/hoist/desktop/cmp/input';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {render} from '@testing-library/react';
import type {ReactElement} from 'react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * Every sized input has one root that takes its `style` and layout props, with the layout props
 * winning, and no inline default width, so CSS sets it. Nothing inside the root, such as a
 * Picker's trigger or a DateInput's TextInput, takes them too.
 */
describe.each<[string, string, (props: object) => ReactElement]>([
    ['TextInput', '.xh-text-input', textInput],
    ['NumberInput', '.xh-numeric-input', numberInput],
    ['TextArea', '.xh-text-area', textArea],
    ['Select', '.xh-select', p => select({options: ['a', 'b'], ...p})],
    ['Picker', '.xh-picker', p => picker({options: ['a', 'b'], ...p})],
    ['IconPicker', '.xh-icon-picker', iconPicker],
    ['DateInput', '.xh-date-input__wrapper', dateInput],
    ['Slider', '.xh-slider', slider],
    ['CodeInput', '.xh-code-input__outer-wrapper', codeInput]
])('%s root', (_, rootSelector, factory) => {
    beforeAll(() => initTestAppAsync());

    function renderRoot(props: object = {}): HTMLElement {
        const model = new ValueModel();
        onTestFinished(() => model.destroy());
        const {container, unmount} = render(factory({model, bind: 'value', ...props}));
        onTestFinished(unmount);
        return container.querySelector<HTMLElement>(rootSelector);
    }

    it('has no inline width by default', () => {
        expect(renderRoot().style.width).toBe('');
    });

    it('takes style and the layout props, which win over it, and passes them to nothing inside', () => {
        const root = renderRoot({style: {width: 300, marginTop: 4}, width: 120, minWidth: 100});
        expect(root.style.width).toBe('120px');
        expect(root.style.minWidth).toBe('100px');
        expect(root.style.marginTop).toBe('4px');

        const inner = [...root.querySelectorAll<HTMLElement>('[style]')].filter(
            ({style}) =>
                style.marginTop === '4px' || style.minWidth === '100px' || style.width === '120px'
        );
        expect(inner).toEqual([]);
    });
});

class ValueModel extends HoistModel {
    @bindable accessor value: any = null;
}
