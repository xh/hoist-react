/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {HoistModel} from '@xh/hoist/core';
import {iconPicker, picker} from '@xh/hoist/desktop/cmp/input';
import {toolbar} from '@xh/hoist/desktop/cmp/toolbar';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, waitFor} from '@testing-library/react';
import type {ReactElement} from 'react';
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

    it('is drawn as an input by default, and as a plain button when styleButtonAsInput is false', () => {
        expect(renderTrigger()).toContain('xh-button--as-input');
        expect(renderTrigger({styleButtonAsInput: false})).not.toContain('xh-button--as-input');
    });

    it('marks its root as a button only when drawn as one, so it sizes to its content', () => {
        const isButtonRoot = (props: object) => {
            const model = new ValueModel();
            onTestFinished(() => model.destroy());
            const {container} = render(factory({model, bind: 'value', options: ['Red'], ...props}));
            return container.querySelector('[class*="picker--as-button"]') != null;
        };
        expect(isButtonRoot({})).toBe(false);
        expect(isButtonRoot({styleButtonAsInput: false})).toBe(true);
    });

    it('puts its size class on the root, and passes its size to the trigger', () => {
        const model = new ValueModel();
        onTestFinished(() => model.destroy());
        const {container} = render(
            factory({model, bind: 'value', options: ['Red'], size: 'compact'})
        );
        const trigger = container.querySelector('.xh-button');
        expect(trigger.closest('.xh-input--compact')).not.toBeNull();
        expect(trigger.classList).toContain('xh-button--compact');
    });

    it('takes a button size from its size prop or a compact toolbar when drawn as a button', () => {
        expect(renderTrigger({size: 'compact', styleButtonAsInput: false})).toContain(
            'xh-button--compact'
        );

        const model = new ValueModel();
        onTestFinished(() => model.destroy());
        const {container} = render(
            toolbar({
                compact: true,
                children: [
                    factory({model, bind: 'value', options: ['Red'], styleButtonAsInput: false})
                ]
            })
        );
        expect(container.querySelector('.xh-button').classList).toContain('xh-button--compact');
    });
});

describe('Picker deprecated compact flag', () => {
    beforeAll(() => initTestAppAsync());

    function renderRoot(props: object): DOMTokenList {
        const model = new ValueModel();
        onTestFinished(() => model.destroy());
        const {container} = render(
            picker({model, bind: 'value', options: ['Red', 'Green'], ...props})
        );
        return container.querySelector('.xh-picker').classList;
    }

    it('is treated as size compact', () => {
        expect(renderRoot({compact: true})).toContain('xh-input--compact');
    });

    it('gives way to an explicit size', () => {
        expect(renderRoot({compact: true, size: 'standard'})).not.toContain('xh-input--compact');
    });
});

describe('IconPicker popover', () => {
    beforeAll(() => initTestAppAsync());

    async function cellSizeAsync(el: (model: ValueModel) => ReactElement): Promise<string> {
        const model = new ValueModel();
        onTestFinished(() => model.destroy());
        const {container, unmount} = render(el(model));
        fireEvent.click(container.querySelector('.xh-icon-picker__trigger'));
        const list = await waitFor(() => {
            const ret = document.querySelector<HTMLElement>('.xh-icon-picker__grid-list');
            expect(ret).not.toBeNull();
            return ret;
        });
        const ret = list.style.getPropertyValue('--xh-icon-picker-cell-size');
        unmount();
        return ret;
    }

    it('uses smaller cells at size compact or in a compact toolbar', async () => {
        const standard = await cellSizeAsync(model => iconPicker({model, bind: 'value'})),
            compact = await cellSizeAsync(model =>
                iconPicker({model, bind: 'value', size: 'compact'})
            ),
            inBar = await cellSizeAsync(model =>
                toolbar({compact: true, children: [iconPicker({model, bind: 'value'})]})
            );
        expect(parseFloat(compact)).toBeLessThan(parseFloat(standard));
        expect(inBar).toBe(compact);
    });
});

class ValueModel extends HoistModel {
    @bindable accessor value: string = null;
}
