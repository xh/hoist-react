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
import {render, screen} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/** The mobile SegmentedControl shows no tooltips, as touch has no hover, but names its options. */
describe('SegmentedControl (mobile)', () => {
    beforeAll(() => initTestAppAsync({isMobileApp: true}));

    it('names an icon-only option from its tooltip', () => {
        const model = new ValueModel();
        onTestFinished(() => model.destroy());
        render(
            segmentedControl({
                model,
                bind: 'value',
                options: [{value: 'asc', icon: Icon.arrowUp(), tooltip: 'Ascending'}]
            })
        );

        expect(screen.getByRole('button').getAttribute('aria-label')).toBe('Ascending');
    });
});

class ValueModel extends HoistModel {
    @bindable accessor value: string = null;
}
