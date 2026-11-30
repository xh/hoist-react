/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {HoistModel} from '@xh/hoist/core';
import {iconPicker, picker} from '@xh/hoist/desktop/cmp/input';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {render} from '@testing-library/react';
import type {ReactElement} from 'react';
import {createRef} from 'react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * Picker and IconPicker draw their trigger as an input and size it with `size`. Picker's
 * deprecated `compact` flag still works, as `size: 'compact'`, until it is removed.
 */
describe.each<[string, (props: object) => ReactElement]>([
    ['Picker', picker],
    ['IconPicker', iconPicker]
])('%s trigger', (_, factory) => {
    beforeAll(() => initTestAppAsync());

    function renderTrigger(props: object = {}): DOMTokenList {
        const model = new ValueModel();
        onTestFinished(() => model.destroy());
        const {container} = render(
            factory({model, bind: 'value', options: ['Red', 'Green'], ...props})
        );
        return container.querySelector('.xh-button').classList;
    }

    it('is drawn as an input by default', () => {
        expect(renderTrigger()).toContain('xh-button--as-input');
    });

    it('is a plain button when styleButtonAsInput is false', () => {
        expect(renderTrigger({styleButtonAsInput: false})).not.toContain('xh-button--as-input');
    });

    it('takes its size from the size prop', () => {
        expect(renderTrigger({size: 'compact'})).toContain('xh-button--compact');
        expect(renderTrigger()).not.toContain('xh-button--compact');
    });
});

describe('Picker deprecated compact flag', () => {
    beforeAll(() => initTestAppAsync());

    function renderTrigger(props: object): DOMTokenList {
        const model = new ValueModel();
        onTestFinished(() => model.destroy());
        const {container} = render(
            picker({model, bind: 'value', options: ['Red', 'Green'], ...props})
        );
        return container.querySelector('.xh-button').classList;
    }

    it('is treated as size compact', () => {
        expect(renderTrigger({compact: true})).toContain('xh-button--compact');
    });

    it('gives way to an explicit size', () => {
        expect(renderTrigger({compact: true, size: 'standard'})).not.toContain(
            'xh-button--compact'
        );
    });
});

describe('IconPicker popover', () => {
    beforeAll(() => initTestAppAsync());

    function cellSize(props: object): number {
        const model = new ValueModel(),
            ref = createRef<{cellSize: number}>();
        onTestFinished(() => model.destroy());
        render(iconPicker({model, bind: 'value', ref, ...props}));
        return ref.current.cellSize;
    }

    it('uses smaller cells at size compact', () => {
        expect(cellSize({size: 'compact'})).toBeLessThan(cellSize({}));
    });
});

class ValueModel extends HoistModel {
    @bindable accessor value: string = null;
}
