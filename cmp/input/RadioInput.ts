/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {div} from '@xh/hoist/cmp/layout';
import type {ComponentSize, HoistProps, HSide} from '@xh/hoist/core';
import {hoistCmp} from '@xh/hoist/core';
import {computed} from '@xh/hoist/mobx';
import {getTestId, TEST_ID, withDefault} from '@xh/hoist/utils/js';
import {filter, find, isObject} from 'lodash';
import {useId} from 'react';
import {HoistInputModel, useHoistInputModel} from './HoistInputModel';
import type {HoistInputProps} from './HoistInputProps';
import {control} from './impl/Control';
import {useInputSize} from './impl/InputSize';

export interface RadioInputProps extends HoistProps, HoistInputProps {
    /** True to display each radio button inline with each other. */
    inline?: boolean;

    /** Placement of each option's label relative its radio button, default 'right'. */
    labelSide?: HSide;

    /** Array of available options */
    options: (RadioOption | any)[];

    /**
     * Size of the input. Defaults to the size of a compact toolbar or panel header that holds it,
     * else `standard`. Desktop only: mobile inputs have one size.
     */
    size?: ComponentSize;
}

export interface RadioOption {
    value: any;
    label?: string;
    disabled?: boolean;
}
/**
 * An input for managing Radio Buttons. Shared by desktop and mobile.
 */
export const [RadioInput, radioInput] = hoistCmp.withFactory<RadioInputProps>({
    displayName: 'RadioInput',
    className: 'xh-radio-input',
    render(props, ref) {
        return useHoistInputModel(cmp, props, ref, RadioInputModel, useInputSize(props.size));
    }
});

//-----------------------
// Implementation
//-----------------------
class RadioInputModel extends HoistInputModel {
    override xhImpl = true;

    get enabledInputs(): HTMLInputElement[] {
        const btns = this.domEl?.querySelectorAll('input') ?? [];
        return filter(btns, {disabled: false});
    }

    @computed
    get normalizedOptions(): RadioOption[] {
        const options = this.componentProps.options ?? [];
        return options.map(o => {
            if (isObject(o)) {
                const {label, value, disabled} = o as RadioOption;
                return {value: this.toInternal(value), label, disabled};
            } else {
                return {value: this.toInternal(o), label: o.toString()};
            }
        });
    }

    //-------------------------
    // Options / value handling
    //-------------------------
    // The DOM holds each value as a string - map it back to its option's own value and type.
    onChange = e => {
        const {value} = e.target,
            opt = find(this.normalizedOptions, it => String(it.value) === value);
        this.noteValueChange(opt ? opt.value : value);
    };

    //-----------------
    // Overrides
    //-----------------
    override blur() {
        this.enabledInputs.forEach(it => it.blur());
    }

    // Focus the checked option, as a Tab into the group would, or else the first enabled one.
    override focus() {
        const inputs = this.enabledInputs;
        (find(inputs, 'checked') ?? inputs[0])?.focus();
    }
}

const cmp = hoistCmp.factory<RadioInputModel>(({model, className, ...props}, ref) => {
    const {normalizedOptions, renderValue} = model,
        labelSide = withDefault(props.labelSide, 'right'),
        alignIndicator = labelSide === 'left' ? 'right' : 'left',
        name = useId();

    return div({
        ref,
        role: 'radiogroup',
        [TEST_ID]: props.testId,
        ...props.domAttrs,
        className,
        children: normalizedOptions.map(opt =>
            control({
                kind: 'radio',
                alignIndicator,
                inline: props.inline,
                label: opt.label,
                className: 'xh-radio-input-option',
                inputProps: {
                    name,
                    value: opt.value,
                    checked: opt.value === renderValue,
                    disabled: opt.disabled || props.disabled,
                    [TEST_ID]: getTestId(props.testId, `${opt.value}`),
                    onChange: model.onChange,
                    onFocus: model.onFocus,
                    onBlur: model.onBlur
                }
            })
        )
    });
});
