/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {button} from '@xh/hoist/cmp/button';
import {DateRangePickerModel} from '@xh/hoist/cmp/daterange';
import {GridModel} from '@xh/hoist/cmp/grid';
import {GroupingChooserModel} from '@xh/hoist/cmp/grouping';
import {checkbox, searchInput, select, textInput} from '@xh/hoist/cmp/input';
import {div} from '@xh/hoist/cmp/layout';
import {popover} from '@xh/hoist/cmp/popover';
import type {ComponentSize} from '@xh/hoist/core';
import {HoistModel} from '@xh/hoist/core';
import {dialog} from '@xh/hoist/cmp/dialog';
import {dateRangePicker} from '@xh/hoist/desktop/cmp/daterange';
import {gridFindField} from '@xh/hoist/desktop/cmp/grid';
import {groupingChooser} from '@xh/hoist/desktop/cmp/grouping';
import {
    dateInput,
    iconPicker,
    intentInput,
    picker,
    segmentedControl
} from '@xh/hoist/desktop/cmp/input';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import {toolbar} from '@xh/hoist/desktop/cmp/toolbar';
import {bindable} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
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

    const owned = <T extends {destroy(): void}>(ret: T): T => {
        onTestFinished(() => ret.destroy());
        return ret;
    };

    const model = () => owned(new ValueModel());

    // GridFindField takes its grid from context, or as both its model and its `gridModel`.
    const gridFinderProps = () => {
        const gridModel = owned(new GridModel({columns: [{field: 'name'}]}));
        return {model: gridModel, gridModel};
    };

    const input = (props: object = {}) =>
        textInput({model: model(), bind: 'value', testId: 'input', ...props});

    function renderRoot(el: ReactElement, selector = '.xh-text-input'): HTMLElement {
        const {container} = render(el);
        return container.querySelector<HTMLElement>(selector);
    }

    const compactBar = (...children: ReactNode[]) => toolbar({compact: true, children});

    describe('from the size prop', () => {
        it.each<[ComponentSize, string, string, (props: object) => ReactElement]>([
            ['compact', 'TextInput', '.xh-text-input', textInput],
            ['large', 'TextInput', '.xh-text-input', textInput],
            ['compact', 'Select', '.xh-select', select],
            ['large', 'Checkbox', '.xh-check-box', checkbox],
            [
                'large',
                'SegmentedControl',
                '.xh-segmented-control',
                p => segmentedControl({options: ['a'], ...p})
            ],
            ['large', 'IntentInput', '.xh-intent-input', intentInput]
        ])('puts the %s class on a %s root', (size, _, selector, factory) => {
            const root = renderRoot(factory({model: model(), bind: 'value', size}), selector);
            expect(root.classList).toContain(`xh-input--${size}`);
        });

        it('adds no size class for a standard input', () => {
            const cls = [...renderRoot(input({size: 'standard'})).classList];
            expect(cls.filter(it => it.startsWith('xh-input--'))).toEqual([]);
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

        it('passes its size to a Picker, which sizes its popover from it', async () => {
            const root = renderRoot(
                compactBar(picker({model: model(), bind: 'value', options: ['a']})),
                '.xh-picker'
            );
            expect(root.classList).toContain('xh-input--compact');

            fireEvent.click(root.querySelector('.xh-picker__trigger'));
            await waitFor(() =>
                expect(document.querySelector('.xh-picker__popover--compact')).not.toBeNull()
            );
        });

        it.each<[string, string, () => ReactElement]>([
            ['IconPicker', '.xh-icon-picker', () => iconPicker({model: model(), bind: 'value'})],
            [
                'DateRangePicker',
                '.xh-date-range-picker',
                () => dateRangePicker({model: owned(new DateRangePickerModel())})
            ],
            [
                'GroupingChooser',
                '.xh-grouping-chooser',
                () =>
                    groupingChooser({
                        model: owned(
                            new GroupingChooserModel({
                                dimensions: ['region', 'sector'],
                                initialValue: ['region']
                            })
                        )
                    })
            ],
            ['GridFindField', '.xh-grid-find-field', () => gridFindField(gridFinderProps())],
            [
                'SegmentedControl',
                '.xh-segmented-control',
                () => segmentedControl({model: model(), bind: 'value', options: ['a']})
            ],
            ['IntentInput', '.xh-intent-input', () => intentInput({model: model(), bind: 'value'})]
        ])('makes a %s in a compact toolbar compact', (_, selector, el) => {
            expect(renderRoot(compactBar(el()), selector).classList).toContain('xh-input--compact');
        });

        it('passes the row size to the TextInput of a GridFindField', () => {
            const root = renderRoot(compactBar(gridFindField(gridFinderProps())), '.xh-text-input');
            expect(root.classList).toContain('xh-input--compact');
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
        it('keeps an input and a button in a popover opened from a compact toolbar standard', async () => {
            render(
                compactBar(
                    popover({
                        isOpen: true,
                        content: div(input(), button({text: 'Inside', testId: 'inside'})),
                        children: div('Open')
                    })
                )
            );
            const root = (await screen.findByTestId('input')).closest('.xh-text-input');
            expect(root.className).not.toMatch(/xh-input--/);
            expect(screen.getByTestId('inside').className).not.toMatch(
                /xh-button--(compact|large)/
            );
        });

        it('keeps an input and the close button in a dialog declared in a compact toolbar standard', async () => {
            render(
                compactBar(
                    dialog({isOpen: true, title: 'Save', onClose: () => {}, children: input()})
                )
            );
            const root = (await screen.findByTestId('input')).closest('.xh-text-input');
            expect(root.className).not.toMatch(/xh-input--/);
            const close = document.querySelector('.xh-dialog__close-button');
            expect(close.classList).not.toContain('xh-button--compact');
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
            expect(inner.classList).not.toContain('xh-input--compact');
        });

        it.each<[string, (size: ComponentSize) => ReactElement]>([
            [
                'TextInput',
                size => {
                    const m = model();
                    m.value = 'x';
                    return textInput({model: m, bind: 'value', size, enableClear: true});
                }
            ],
            ['DateInput', size => dateInput({model: model(), bind: 'value', size})]
        ])("sizes a %s's edge buttons from the input, not the row", (_, el) => {
            const {container} = render(compactBar(el('large')));
            const btn = container.querySelector('.xh-input-group .xh-button');
            expect(btn.classList).toContain('xh-button--large');
            expect(btn.classList).not.toContain('xh-button--compact');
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
