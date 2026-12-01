/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {button} from '@xh/hoist/cmp/button';
import type {ComponentSize} from '@xh/hoist/core';
import {HoistModel} from '@xh/hoist/core';
import {buttonGroupInput, checkboxButton} from '@xh/hoist/desktop/cmp/input';
import {toolbar} from '@xh/hoist/desktop/cmp/toolbar';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {render} from '@testing-library/react';
import type {ReactElement} from 'react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * ButtonGroupInput and CheckboxButton draw Buttons, so they take their size from their `size`
 * prop, else from a compact toolbar or panel header that holds them, as a Button does.
 */
describe.each<[string, (props: object) => ReactElement]>([
    [
        'ButtonGroupInput',
        p =>
            buttonGroupInput({
                ...p,
                children: [button({text: 'A', value: 'a'}), button({text: 'B', value: 'b'})]
            })
    ],
    ['CheckboxButton', p => checkboxButton({text: 'On', ...p})]
])('%s size', (_, factory) => {
    beforeAll(() => initTestAppAsync());

    function buttonSizes(props: object, wrap = (el: ReactElement) => el): string[] {
        const model = new ValueModel();
        onTestFinished(() => model.destroy());
        const {container} = render(wrap(factory({model, bind: 'value', ...props})));
        return [...container.querySelectorAll('.xh-button')].map(
            it => it.className.match(/xh-button--(compact|large)\b/)?.[1] ?? 'standard'
        );
    }

    const inCompactBar = (el: ReactElement) => toolbar({compact: true, children: [el]});

    it.each<ComponentSize>(['compact', 'standard', 'large'])('draws %s buttons', size => {
        const sizes = buttonSizes({size});
        expect(sizes.length).toBeGreaterThan(0);
        sizes.forEach(it => expect(it).toBe(size));
    });

    it('draws compact buttons in a compact toolbar', () => {
        buttonSizes({}, inCompactBar).forEach(it => expect(it).toBe('compact'));
    });

    it('keeps an explicit size in a compact toolbar', () => {
        buttonSizes({size: 'large'}, inCompactBar).forEach(it => expect(it).toBe('large'));
    });
});

class ValueModel extends HoistModel {
    @bindable accessor value: any = null;
}
