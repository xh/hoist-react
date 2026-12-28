/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {form, FormModel} from '@xh/hoist/cmp/form';
import {HoistModel, XH} from '@xh/hoist/core';
import type {Some} from '@xh/hoist/core';
import {formField} from '@xh/hoist/desktop/cmp/form';
import {slider} from '@xh/hoist/desktop/cmp/input';
import type {SliderProps} from '@xh/hoist/desktop/cmp/input';
import {bindableRef} from '@xh/hoist/mobx';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {act, fireEvent, render, screen} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * A slider handle is the element with the `slider` role, so it is what assistive technology
 * reads out. These guard that each handle takes a name: from an `aria-label` set through
 * `domAttrs`, or from the label of the FormField the slider sits in.
 */
describe('Slider', () => {
    beforeAll(() => initTestAppAsync());

    describe('accessible name', () => {
        it('puts a domAttrs aria-label on its handle and not on the wrapper', () => {
            renderSlider(5, {domAttrs: {'aria-label': 'Risk level'}});

            expect(screen.getByRole('slider', {name: 'Risk level'})).not.toBeNull();
            expect(wrapper().hasAttribute('aria-label')).toBe(false);
        });

        it('puts a domAttrs aria-label on both handles of a range', () => {
            renderSlider([2, 8], {domAttrs: {'aria-label': 'Price'}});

            expect(handleNames()).toEqual(['Price', 'Price']);
        });

        it('puts a domAttrs aria-labelledby on its handle and not on the wrapper', () => {
            renderSlider(5, {domAttrs: {'aria-labelledby': 'risk-heading'}});

            expect(screen.getByRole('slider').getAttribute('aria-labelledby')).toBe('risk-heading');
            expect(wrapper().hasAttribute('aria-labelledby')).toBe(false);
        });

        it('passes other domAttrs to the wrapper', () => {
            renderSlider(5, {domAttrs: {'aria-label': 'Risk level', 'data-kind': 'risk'}});

            expect(wrapper().getAttribute('data-kind')).toBe('risk');
            expect(screen.getByRole('slider').hasAttribute('data-kind')).toBe(false);
        });

        it('sets no name on a slider with no aria-label and no id', () => {
            renderSlider(5);
            const handle = screen.getByRole('slider');

            expect(handle.hasAttribute('aria-label')).toBe(false);
            expect(handle.hasAttribute('aria-labelledby')).toBe(false);
        });

        it('takes the label of its FormField', () => {
            renderInField(5);

            expect(screen.getByRole('slider', {name: 'Risk level'})).not.toBeNull();
        });

        it('gives both handles of a range the label of its FormField', () => {
            renderInField([2, 8]);

            expect(screen.getAllByRole('slider', {name: 'Risk level'})).toHaveLength(2);
        });

        it('prefers a domAttrs aria-label to the label of its FormField', () => {
            renderInField(5, {domAttrs: {'aria-label': 'Risk, from 0 to 10'}});

            expect(screen.getByRole('slider', {name: 'Risk, from 0 to 10'})).not.toBeNull();
        });
    });

    // A scale can come from data, so the slider must draw something for a step too small for a
    // number, a step of zero, and a label step too small for the range.
    describe('track fill', () => {
        it('fills the track with the primary intent by default', () => {
            renderSlider(5);
            expect(trackFillIntents()).toEqual(['xh-slider__progress--intent-primary']);
        });

        it('fills the track with the given intent', () => {
            renderSlider(5, {intent: 'danger'});
            expect(trackFillIntents()).toEqual(['xh-slider__progress--intent-danger']);
        });

        it('fills the track between the handles of a range with the given intent', () => {
            renderSlider([2, 8], {intent: 'success'});
            expect(trackFillIntents()).toEqual(['xh-slider__progress--intent-success']);
        });

        it.each([
            ['up from zero to a positive value', 20, {from: 50, to: 70}],
            ['down from zero to a negative value', -20, {from: 30, to: 50}],
            ['from zero to a value at max', 50, {from: 50, to: 100}],
            ['from zero to a value at min', -50, {from: 0, to: 50}],
            ['nothing at zero', 0, {from: 50, to: 50}]
        ])('fills %s on a scale that spans zero', (_, value, expected) => {
            renderSlider(value, {min: -50, max: 50});
            expect(trackFill()).toEqual(expected);
        });

        it('fills from the end nearest zero on a scale without zero', () => {
            const {unmount} = renderSlider(30, {min: 10, max: 50});
            expect(trackFill()).toEqual({from: 0, to: 50});
            unmount();
            renderSlider(-30, {min: -50, max: -10});
            expect(trackFill()).toEqual({from: 50, to: 100});
        });

        it('rests at zero with no fill for no value', () => {
            renderSlider(null, {min: -50, max: 50});
            expect(screen.getByRole('slider').getAttribute('aria-valuenow')).toBe('0');
            expect(trackFill()).toEqual({from: 50, to: 50});
        });

        it('fills from zero on a vertical slider', () => {
            renderSlider(-20, {min: -50, max: 50, vertical: true});
            expect(trackFill()).toEqual({from: 30, to: 50});
        });

        it('fills between the handles of a range on a scale that spans zero', () => {
            renderSlider([10, 30], {min: -50, max: 50});
            expect(trackFill()).toEqual({from: 60, to: 80});
        });

        it('fills nothing with showTrackFill off', () => {
            renderSlider(20, {min: -50, max: 50, showTrackFill: false});
            expect(trackFillIntents()).toEqual([]);
        });
    });

    describe('padding', () => {
        // The end handles and labels run past the ends of the track, and the wrapper clips.
        it('pads a horizontal slider at its left and right ends', () => {
            renderSlider(5);
            expect(wrapper().style.paddingLeft).toBe('20px');
            expect(wrapper().style.paddingRight).toBe('20px');
            expect(wrapper().style.paddingTop).toBe('');
        });

        it('pads a vertical slider at its top and bottom ends too', () => {
            renderSlider(5, {vertical: true});
            expect(wrapper().style.paddingTop).toBe('12px');
            expect(wrapper().style.paddingBottom).toBe('12px');
            expect(wrapper().style.paddingLeft).toBe('20px');
        });
    });

    describe('size', () => {
        // The track fills the wrapper along its length, so these set the length of the track.
        it('takes the default width of a horizontal slider from CSS, and its height from content', () => {
            renderSlider(5);
            expect(wrapper().style.width).toBe('');
            expect(wrapper().style.height).toBe('');
        });

        it('defaults the height of a vertical slider, and takes a given height', () => {
            const {unmount} = renderSlider(5, {vertical: true});
            expect(wrapper().style.height).toBe('200px');
            unmount();

            renderSlider(5, {vertical: true, height: 160});
            expect(wrapper().style.height).toBe('160px');
        });
    });

    describe('labels', () => {
        const scale = {min: 0, max: 100, labelStepSize: 25};

        it('hides each axis label that the value label covers', () => {
            stubLabelLayout();
            renderSlider(30, scale);

            expect(visibleAxisLabels()).toEqual(['0', '50', '75', '100']);
        });

        it('shows an axis label again once the value label moves off it', () => {
            stubLabelLayout();
            const {model} = renderSlider(30, scale);
            act(() => (model.value = 62));

            expect(visibleAxisLabels()).toEqual(['0', '25', '50', '75', '100']);
        });

        it('hides the axis labels under each value label of a range', () => {
            stubLabelLayout();
            renderSlider([30, 70], scale);

            expect(visibleAxisLabels()).toEqual(['0', '50', '100']);
        });

        it('hides each axis label that the value label covers on a vertical slider', () => {
            stubLabelLayout();
            renderSlider(30, {...scale, vertical: true});

            expect(visibleAxisLabels()).toEqual(['0', '50', '75', '100']);
        });
    });

    describe('scale', () => {
        it('draws an ordinary scale as given', () => {
            const warn = spyOnWarn();
            renderSlider(50, {min: 0, max: 100, stepSize: 5, labelStepSize: 25});
            const handle = screen.getByRole('slider');

            expect(axisLabels()).toEqual(['0', '25', '50', '75', '100']);
            expect(handle.getAttribute('aria-valuemin')).toBe('0');
            expect(handle.getAttribute('aria-valuemax')).toBe('100');
            expect(handle.getAttribute('aria-disabled')).toBe('false');
            expect(warn).not.toHaveBeenCalled();
        });

        it('shows default labels to the decimal places of the step', () => {
            renderSlider(0.5, {min: 0, max: 1, stepSize: 0.25, labelStepSize: 0.5});

            expect(axisLabels()).toEqual(['0.00', '0.50', '1.00']);
        });

        it.each([
            ['a step far below the range', {min: 0, max: 10, stepSize: 1e-150}],
            ['steps of zero', {min: 0, max: 10, stepSize: 0, labelStepSize: 0}],
            ['a range too wide for a label at each step', {min: 0, max: 5000}]
        ])(
            'draws a working slider for %s',
            (_, props) => {
                renderSlider(props.min, props);

                expect(screen.getByRole('slider').getAttribute('aria-disabled')).toBe('false');
                expect(axisLabels().length).toBeLessThanOrEqual(11);
            },
            SCALE_TIMEOUT
        );

        it('draws no labels, however many the label step gives, when labels are off', () => {
            renderSlider(0, {min: 0, max: 5000, labelRenderer: false});

            expect(axisLabels()).toHaveLength(0);
        });

        it('renders disabled for a max not above min', () => {
            renderSlider(0, {min: 10, max: 0});

            expect(screen.getByRole('slider').getAttribute('aria-disabled')).toBe('true');
        });

        it('warns once in development mode when it changes a scale', () => {
            const warn = spyOnWarn(),
                {rerender, model} = renderSlider(5, {min: 0, max: 10, stepSize: 0});

            rerender(slider({model, bind: 'value', min: 0, max: 10, stepSize: 0, disabled: true}));

            expect(warn).toHaveBeenCalledTimes(XH.isDevelopmentMode ? 1 : 0);
        });
    });

    describe('keyboard', () => {
        it('steps with the arrow keys, and jumps with Page keys, Home and End', () => {
            const {model} = renderSlider(50, {min: 0, max: 100, stepSize: 5, labelStepSize: 25});
            const handle = screen.getByRole('slider');

            fireEvent.keyDown(handle, {key: 'ArrowRight'});
            expect(model.value).toBe(55);
            fireEvent.keyDown(handle, {key: 'ArrowDown'});
            expect(model.value).toBe(50);
            fireEvent.keyDown(handle, {key: 'PageUp'});
            expect(model.value).toBe(75);
            fireEvent.keyDown(handle, {key: 'End'});
            expect(model.value).toBe(100);
            fireEvent.keyDown(handle, {key: 'Home'});
            expect(model.value).toBe(0);
        });

        it('stops a range handle at the other handle', () => {
            const {model} = renderSlider([40, 50], {min: 0, max: 100, stepSize: 10});
            const [start] = screen.getAllByRole('slider');

            fireEvent.keyDown(start, {key: 'ArrowRight'});
            expect(model.value).toEqual([50, 50]);
            fireEvent.keyDown(start, {key: 'ArrowRight'});
            expect(model.value).toEqual([50, 50]);
            expect(start.getAttribute('aria-valuemax')).toBe('50');
        });

        it('ignores keys while disabled', () => {
            const {model} = renderSlider(5, {min: 0, max: 10, disabled: true});
            fireEvent.keyDown(screen.getByRole('slider'), {key: 'ArrowRight'});
            expect(model.value).toBe(5);
        });
    });

    // With no value, the handle rests at zero or the end of the scale nearest it. A user who picks
    // that spot chose the value shown there.
    describe('no value', () => {
        it('saves the value shown by a press on the handle', () => {
            const {model} = renderSlider(null, {min: -50, max: 50});
            press(screen.getByRole('slider'));
            expect(model.value).toBe(0);
        });

        it('saves the value shown by a press on the track under the handle', () => {
            stubTrackLayout();
            const {model} = renderSlider(null, {min: -50, max: 50});
            press(sliderBody(), 50);
            expect(model.value).toBe(0);
        });

        it('saves the value shown by a key that moves to it', () => {
            const {model} = renderSlider(null, {min: 0, max: 100});
            fireEvent.keyDown(screen.getByRole('slider'), {key: 'Home'});
            expect(model.value).toBe(0);
        });

        it.each([
            ['skip zero', {min: -25, max: 25, stepSize: 10}, 5],
            ['skip the end nearest zero', {min: -55, max: -2, stepSize: 10}, -5]
        ])(
            'rests at a step, with no fill, and saves it on a scale whose steps %s',
            (_, props, expected) => {
                const {model} = renderSlider(null, props),
                    handle = screen.getByRole('slider'),
                    {from, to} = trackFill();
                expect(handle.getAttribute('aria-valuenow')).toBe(String(expected));
                expect(to - from).toBeCloseTo(0);

                press(handle);
                expect(model.value).toBe(expected);
            }
        );

        it('stays empty on focus, and on a press while disabled', () => {
            const {model, unmount} = renderSlider(null, {min: -50, max: 50});
            act(() => screen.getByRole('slider').focus());
            expect(model.value).toBeNull();
            unmount();

            const {model: disabledModel} = renderSlider(null, {min: -50, max: 50, disabled: true});
            press(screen.getByRole('slider'));
            expect(disabledModel.value).toBeNull();
        });
    });

    it('keeps its value on a press on the handle', () => {
        const {model} = renderSlider(20, {min: -50, max: 50});
        press(screen.getByRole('slider'));
        expect(model.value).toBe(20);
    });
});

//------------------
// Helpers
//------------------
class ValueModel extends HoistModel {
    @bindableRef accessor value: Some<number>;

    constructor(value: Some<number>) {
        super();
        this.value = value;
    }
}

/**
 * Lay labels out along a 200px slider at 2px per unit, 16px square and centered on their value, as
 * a browser would for a 0-100 scale. A vertical slider runs bottom to top. jsdom has no layout of
 * its own.
 */
function stubLabelLayout() {
    const rect = (left: number, top: number, size: number) =>
            ({
                left,
                top,
                right: left + size,
                bottom: top + size,
                width: size,
                height: size
            }) as DOMRect,
        spy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (
            this: HTMLElement
        ) {
            if (this.classList.contains('xh-slider')) return rect(0, 0, 200);
            if (!this.classList.contains('xh-slider__label')) return rect(0, 0, 0);
            const offset = parseFloat(this.textContent) * 2,
                shift = parseFloat(this.style.translate) || 0;
            return this.closest('.xh-slider__body--vertical')
                ? rect(0, 200 - offset - 8, 16)
                : rect(offset - 8 + shift, 0, 16);
        });
    onTestFinished(() => spy.mockRestore());
}

/** Lay the track out 100px wide from the left edge. */
function stubTrackLayout() {
    const spy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
        left: 0,
        right: 100,
        width: 100,
        top: 0,
        bottom: 0,
        height: 0
    } as DOMRect);
    onTestFinished(() => spy.mockRestore());
}

/** Press and release the main button on an element. jsdom has no pointer capture of its own. */
function press(el: HTMLElement, clientX: number = 0) {
    Object.assign(sliderBody(), {setPointerCapture: vi.fn(), releasePointerCapture: vi.fn()});
    fireEvent.pointerDown(el, {button: 0, pointerId: 1, clientX});
    fireEvent.pointerUp(el, {button: 0, pointerId: 1, clientX});
}

function sliderBody(): HTMLElement {
    return document.querySelector('.xh-slider__body');
}

/** Text of the axis labels left visible. */
function visibleAxisLabels(): string[] {
    const labels = document.querySelectorAll<HTMLElement>('.xh-slider__axis .xh-slider__label');
    return Array.from(labels)
        .filter(it => it.style.visibility !== 'hidden')
        .map(it => it.textContent);
}

function renderSlider(value: Some<number>, props: SliderProps = {}) {
    const model = new ValueModel(value);
    onTestFinished(() => model.destroy());
    return {model, ...render(slider({model, bind: 'value', ...props}))};
}

/** A render that does not end fails here, not at the default timeout. */
const SCALE_TIMEOUT = 2000;

/** Text of the labels along the axis, without the label on each handle. */
function axisLabels(): string[] {
    const labels = document.querySelectorAll('.xh-slider__axis .xh-slider__label');
    return Array.from(labels).map(it => it.textContent);
}

function spyOnWarn() {
    const spy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    onTestFinished(() => spy.mockRestore());
    return spy;
}

/** The element that takes the slider's `domAttrs`, around the inner slider. */
function wrapper(): HTMLElement {
    return document.querySelector('.xh-slider');
}

/** Intent classes on the filled parts of the track. */
function trackFillIntents(): string[] {
    const fills = document.querySelectorAll(
        '.xh-slider__progress[class*="xh-slider__progress--intent-"]'
    );
    return Array.from(fills).flatMap(it =>
        Array.from(it.classList).filter(cls => cls.startsWith('xh-slider__progress--intent-'))
    );
}

/** Where the filled part of the track starts and ends, as percentages of its length from `min`. */
function trackFill(): {from: number; to: number} {
    const {left, right, bottom, top} = document.querySelector<HTMLElement>(
        '.xh-slider__progress[class*="xh-slider__progress--intent-"]'
    ).style;
    return {from: parseFloat(left) || parseFloat(bottom) || 0, to: 100 - parseFloat(right || top)};
}

function handleNames(): string[] {
    return screen.getAllByRole('slider').map(it => it.getAttribute('aria-label'));
}

function renderInField(initialValue: Some<number>, props: SliderProps = {}) {
    const model = new FormModel({
        fields: [{name: 'risk', displayName: 'Risk level', initialValue}]
    });
    onTestFinished(() => model.destroy());
    return render(form({model, children: formField({field: 'risk', children: slider(props)})}));
}
