/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {ComponentSize, HoistProps, HSide, StyleProps} from '@xh/hoist/core';
import {hoistCmp} from '@xh/hoist/core';
import {TEST_ID, withDefault} from '@xh/hoist/utils/js';
import type {ReactNode} from 'react';
import {HoistInputModel, useHoistInputModel} from './HoistInputModel';
import type {HoistInputProps} from './HoistInputProps';
import {control} from './impl/Control';
import {useInputSize} from './impl/InputSize';

export interface SwitchInputProps extends HoistProps, HoistInputProps, StyleProps {
    value?: boolean;

    /**
     * Size of the input. Defaults to the size of a compact toolbar or panel header that holds it,
     * else `standard`. Desktop only: mobile inputs have one size.
     */
    size?: ComponentSize;

    /** True if the control should appear as an inline element (defaults to true). */
    inline?: boolean;

    /**
     * Label displayed adjacent to the control itself.
     * Can be used with or without an additional overall label as provided by FormField.
     */
    label?: ReactNode;

    /** Placement of the inline label relative to the control itself, default 'right'. */
    labelSide?: HSide;
}

/**
 * Switch (toggle) control for non-nullable boolean values.
 *
 * Shared by desktop and mobile. Mobile apps draw a larger switch.
 */
export const [SwitchInput, switchInput] = hoistCmp.withFactory<SwitchInputProps>({
    displayName: 'SwitchInput',
    className: 'xh-switch-input',
    render(props, ref) {
        return useHoistInputModel(cmp, props, ref, SwitchInputModel, useInputSize(props.size));
    }
});

//-----------------------
// Implementation
//-----------------------
class SwitchInputModel extends HoistInputModel {
    override xhImpl = true;
}

const cmp = hoistCmp.factory<SwitchInputModel>(({model, className, ...props}, ref) => {
    const labelSide = withDefault(props.labelSide, 'right');

    const alignIndicator = labelSide === 'left' ? 'right' : 'left',
        inline = withDefault(props.inline, true),
        inputProps = {
            checked: !!model.renderValue,
            disabled: props.disabled,
            tabIndex: props.tabIndex,
            id: props.id,
            [TEST_ID]: props.testId,
            ...props.domAttrs,
            onBlur: model.onBlur,
            onFocus: model.onFocus,
            onChange: e => model.noteValueChange(e.target.checked)
        };

    return control({
        kind: 'switch',
        alignIndicator,
        inline,
        label: props.label,
        className,
        style: props.style,
        ref,
        inputRef: model.inputRef as any,
        inputProps
    });
});
