/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {checkbox, searchInput, textInput} from '@xh/hoist/cmp/input';
import {div} from '@xh/hoist/cmp/layout';
import {popover} from '@xh/hoist/cmp/popover';
import {HoistModel} from '@xh/hoist/core';
import {dialog} from '@xh/hoist/desktop/cmp/dialog';
import {dateInput, picker, select} from '@xh/hoist/desktop/cmp/input';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import {toolbar} from '@xh/hoist/desktop/cmp/toolbar';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {render, screen} from '@testing-library/react';
import type {ReactElement, ReactNode} from 'react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * An input's size is one class on its root, which sets its size tokens. The size comes from the
 * input's `size` prop, else from a compact toolbar or panel header that holds it. Apps rely on an
 * explicit size winning, and on popovers and dialogs opened from a compact bar keeping their own
 * inputs standard.
 */
describe('Input size', () => {
    beforeAll(() => initTestAppAsync());

    const model = () => {
        const ret = new ValueModel();
        onTestFinished(() => ret.destroy());
        return ret;
    };

    const input = (props: object = {}) =>
        textInput({model: model(), bind: 'value', testId: 'input', ...props});

    function renderRoot(el: ReactElement, selector = '.xh-text-input'): HTMLElement {
        const {container} = render(el);
        return container.querySelector<HTMLElement>(selector);
    }

    const compactBar = (...children: ReactNode[]) => toolbar({compact: true, children});

    describe('from the size prop', () => {
        it.each([
            ['compact', 'xh-input--compact'],
            ['large', 'xh-input--large']
        ])('puts the %s class on the root', (size, cls) => {
            expect(renderRoot(input({size})).classList).toContain(cls);
        });

        it('adds no size class for a standard input', () => {
            const cls = [...renderRoot(input({size: 'standard'})).classList];
            expect(cls.filter(it => it.startsWith('xh-input--'))).toEqual([]);
        });

        it('sizes Select and Checkbox roots too', () => {
            const sel = renderRoot(
                    select({model: model(), bind: 'value', size: 'compact'}),
                    '.xh-select'
                ),
                cb = renderRoot(
                    checkbox({model: model(), bind: 'value', size: 'large'}),
                    '.xh-check-box'
                );
            expect(sel.classList).toContain('xh-input--compact');
            expect(cb.classList).toContain('xh-input--large');
        });
    });

    describe('from a row', () => {
        it('makes an input in a compact toolbar compact', () => {
            expect(renderRoot(compactBar(input())).classList).toContain('xh-input--compact');
        });

        it('leaves an input in a standard toolbar unsized', () => {
            expect(renderRoot(toolbar(input())).className).not.toMatch(/xh-input--/);
        });

        it('makes an input in a compact panel header compact, but not one in the body', () => {
            const {container} = render(
                panel({
                    title: 'Orders',
                    compactHeader: true,
                    headerItems: [input({testId: 'header'})],
                    children: input({testId: 'body'})
                })
            );
            const header = container.querySelector('.xh-panel-header .xh-text-input'),
                body = container.querySelector('.xh-panel-header ~ * .xh-text-input');
            expect(header.classList).toContain('xh-input--compact');
            expect(body.className).not.toMatch(/xh-input--/);
        });

        it('passes its size to a Picker, which sizes its popover from it', () => {
            const root = renderRoot(
                compactBar(picker({model: model(), bind: 'value', options: ['a']})),
                '.xh-picker'
            );
            expect(root.classList).toContain('xh-input--compact');
            expect(root.classList).toContain('xh-picker--compact');
        });
    });

    describe('explicit size', () => {
        it('wins over a compact row', () => {
            expect(renderRoot(compactBar(input({size: 'large'}))).classList).toContain(
                'xh-input--large'
            );
        });

        it('takes the standard class in a compact row, to reset the row font', () => {
            const cls = renderRoot(compactBar(input({size: 'standard'}))).classList;
            expect(cls).toContain('xh-input--standard');
            expect(cls).not.toContain('xh-input--compact');
        });
    });

    describe('popover and dialog content', () => {
        it('keeps an input in a popover opened from a compact toolbar standard', async () => {
            render(
                compactBar(
                    popover({
                        isOpen: true,
                        content: input(),
                        children: div('Open')
                    })
                )
            );
            const root = (await screen.findByTestId('input')).closest('.xh-text-input');
            expect(root.className).not.toMatch(/xh-input--/);
        });

        it('keeps an input in a dialog declared in a compact toolbar standard', async () => {
            render(compactBar(dialog({isOpen: true, title: 'Save', children: input()})));
            const root = (await screen.findByTestId('input')).closest('.xh-text-input');
            expect(root.className).not.toMatch(/xh-input--/);
        });
    });

    describe('nested inputs', () => {
        const dateRoots = (el: ReactElement) => {
            const {container} = render(el);
            return {
                wrapper: container.querySelector('.xh-date-input__wrapper'),
                inner: container.querySelector('.xh-text-input')
            };
        };

        it('puts DateInput size on its wrapper and its TextInput', () => {
            const {wrapper, inner} = dateRoots(
                compactBar(dateInput({model: model(), bind: 'value'}))
            );
            expect(wrapper.classList).toContain('xh-input--compact');
            expect(inner.classList).toContain('xh-input--compact');
        });

        it("gives a DateInput's TextInput the DateInput's explicit size, not the row's", () => {
            const {wrapper, inner} = dateRoots(
                compactBar(dateInput({model: model(), bind: 'value', size: 'standard'}))
            );
            expect(wrapper.classList).toContain('xh-input--standard');
            expect(inner.classList).toContain('xh-input--standard');
            expect(inner.classList).not.toContain('xh-input--compact');
        });

        it("gives a SearchInput's TextInput the SearchInput's explicit size", () => {
            const root = renderRoot(
                compactBar(searchInput({model: model(), bind: 'value', size: 'large'}))
            );
            expect(root.classList).toContain('xh-input--large');
            expect(root.classList).not.toContain('xh-input--compact');
        });
    });
});

class ValueModel extends HoistModel {
    @bindable accessor value: any = null;
}
