/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {checkbox, textInput} from '@xh/hoist/cmp/input';
import {HoistModel} from '@xh/hoist/core';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {render} from '@testing-library/react';
import type {ReactElement} from 'react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * Mobile inputs have one size. The shared inputs ignore `size` there, so a mobile app gets no size
 * class from code shared with desktop. InputSize.spec.ts covers the desktop app.
 */
describe('Input size (mobile)', () => {
    beforeAll(() => initTestAppAsync({isMobileApp: true}));

    it.each<[string, (props: object) => ReactElement, string]>([
        ['TextInput', textInput, '.xh-text-input'],
        ['Checkbox', checkbox, '.xh-check-box']
    ])('%s adds no size class for any size', (_, factory, selector) => {
        for (const size of ['compact', 'standard', 'large']) {
            const model = new ValueModel();
            onTestFinished(() => model.destroy());
            const {container, unmount} = render(factory({model, bind: 'value', size}));
            expect(container.querySelector(selector).className).not.toMatch(/xh-input--/);
            unmount();
        }
    });
});

class ValueModel extends HoistModel {
    @bindable accessor value: any = null;
}
