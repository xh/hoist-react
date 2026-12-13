/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {HoistModel} from '@xh/hoist/core';
import {Icon} from '@xh/hoist/icon';
import {segmentedControl} from '@xh/hoist/mobile/cmp/input';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * How the mobile SegmentedControl names and selects its options.
 */
describe('SegmentedControl (mobile)', () => {
    beforeAll(() => initTestAppAsync({isMobileApp: true}));

    it('names an icon-only option from its tooltip text, and shows no tooltip', async () => {
        const {model} = renderBound(null, {
            options: [
                {value: 'a', icon: Icon.add(), tooltip: 'Add', testId: 'a'},
                {value: 'b', label: 'Copy', tooltip: 'Copy it', testId: 'b'}
            ]
        });
        const a = screen.getByTestId('a');
        expect(a.getAttribute('aria-label')).toBe('Add');
        expect(screen.getByTestId('b').hasAttribute('aria-label')).toBe(false);

        fireEvent.focus(a);
        await new Promise(resolve => setTimeout(resolve, 600));
        expect(screen.queryByRole('tooltip')).toBeNull();

        fireEvent.click(a);
        expect(model.value).toBe('a');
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
