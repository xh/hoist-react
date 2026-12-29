/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {GroupingChooserModel} from '@xh/hoist/cmp/grouping';
import {Icon} from '@xh/hoist/icon';
import {GroupingChooser, groupingChooser} from '@xh/hoist/mobile/cmp/grouping';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {render, screen} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

describe('GroupingChooser (mobile)', () => {
    beforeAll(() => initTestAppAsync({isMobileApp: true}));

    it('labels its button with the current grouping', () => {
        const model = new GroupingChooserModel({
            dimensions: ['region', 'sector'],
            initialValue: ['region', 'sector']
        });
        render(groupingChooser({model, testId: 'gc'}));
        expect(screen.getByTestId('gc').textContent).toBe(model.getValueLabel(model.value));
    });

    it('labels its button with emptyText when ungrouped', () => {
        const model = new GroupingChooserModel({
            dimensions: ['region'],
            initialValue: [],
            allowEmpty: true
        });
        render(groupingChooser({model, emptyText: 'No grouping', testId: 'gc'}));
        expect(screen.getByTestId('gc').textContent).toBe('No grouping');
    });

    it('applies app-wide defaults, which an instance can override', () => {
        const original = {...GroupingChooser.defaults};
        onTestFinished(() => {
            Object.assign(GroupingChooser.defaults, original);
        });
        Object.assign(GroupingChooser.defaults, {icon: Icon.stack(), emptyText: 'App empty'});

        const model = new GroupingChooserModel({
            dimensions: ['region'],
            initialValue: [],
            allowEmpty: true
        });
        render(groupingChooser({model, testId: 'a'}));
        render(groupingChooser({model, testId: 'b', icon: null, emptyText: 'No grouping'}));

        expect(screen.getByTestId('a').querySelector('.fa-layer-group')).not.toBeNull();
        expect(screen.getByTestId('a').textContent).toBe('App empty');
        expect(screen.getByTestId('b').querySelector('svg')).toBeNull();
        expect(screen.getByTestId('b').textContent).toBe('No grouping');
    });
});
