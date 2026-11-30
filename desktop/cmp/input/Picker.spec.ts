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

    it('is drawn as an input by default', () => {
        expect(renderTrigger()).toContain('xh-button--as-input');
    });

    it('is a plain button when styleButtonAsInput is false', () => {
        expect(renderTrigger({styleButtonAsInput: false})).not.toContain('xh-button--as-input');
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

    it('is a compact button in a compact toolbar when drawn as a button', () => {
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

    it('takes a button size when drawn as a button', () => {
        expect(renderTrigger({size: 'compact', styleButtonAsInput: false})).toContain(
            'xh-button--compact'
        );
    });
});

describe.each<[string, string, (props: object) => ReactElement]>([
    ['Picker', 'xh-picker', picker],
    ['IconPicker', 'xh-icon-picker', iconPicker]
])('%s root', (_, cls, factory) => {
    beforeAll(() => initTestAppAsync());

    function renderRoot(props: object = {}): {root: HTMLElement; trigger: HTMLElement} {
        const model = new ValueModel();
        onTestFinished(() => model.destroy());
        const {container} = render(
            factory({model, bind: 'value', options: ['Red', 'Green'], ...props})
        );
        return {
            root: container.querySelector<HTMLElement>(`.${cls}`),
            trigger: container.querySelector<HTMLElement>('.xh-button')
        };
    }

    it('takes the layout props and style, and leaves the trigger to fill it', () => {
        const {root, trigger} = renderRoot({flex: 1, minWidth: 120, style: {marginTop: 4}});
        expect(root.style.flexGrow).toBe('1');
        expect(root.style.minWidth).toBe('120px');
        expect(root.style.marginTop).toBe('4px');
        expect(trigger.style.width).toBe('');
        expect(trigger.style.flexGrow).toBe('');
    });

    it('takes its default width from CSS', () => {
        expect(renderRoot().root.style.width).toBe('');
    });

    it('takes the size class from the size prop', () => {
        expect(renderRoot({size: 'compact'}).root.classList).toContain('xh-input--compact');
        expect(renderRoot().root.className).not.toMatch(/xh-input--/);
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

    it('uses smaller cells at size compact', async () => {
        expect(
            await cellSizeAsync(model => iconPicker({model, bind: 'value', size: 'compact'}))
        ).toBe('24px');
        expect(await cellSizeAsync(model => iconPicker({model, bind: 'value'}))).toBe('30px');
    });

    it('uses smaller cells in a compact toolbar', async () => {
        expect(
            await cellSizeAsync(model =>
                toolbar({compact: true, children: [iconPicker({model, bind: 'value'})]})
            )
        ).toBe('24px');
    });
});

class ValueModel extends HoistModel {
    @bindable accessor value: string = null;
}
