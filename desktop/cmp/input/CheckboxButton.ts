/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import '@xh/hoist/desktop/register';
import type {HoistInputProps} from '@xh/hoist/cmp/input';
import {HoistInputModel, useHoistInputModel} from '@xh/hoist/cmp/input';
import type {HoistModel} from '@xh/hoist/core';
import {hoistCmp} from '@xh/hoist/core';
import {Icon} from '@xh/hoist/icon';
import type {ButtonProps} from '@xh/hoist/cmp/button';
import {button} from '@xh/hoist/cmp/button';
import {withDefault} from '@xh/hoist/utils/js';
import type {ReactElement} from 'react';

export interface CheckboxButtonProps
    extends Omit<ButtonProps<HoistModel>, 'onChange'>, HoistInputProps {
    value?: boolean;

    /** Icon to display when checked. Defaults to a solid check-square icon with primary intent. */
    checkedIcon?: ReactElement;

    /** Icon to display when unchecked. Defaults to a light outlined square icon. */
    uncheckedIcon?: ReactElement;

    /** Side of the button on which to render the checkbox icon. Default 'left'. */
    iconSide?: 'left' | 'right';
}

/**
 * A button-based input to represent and toggle a boolean value.
 * Renders with a solid "checked" checkbox icon when true and an empty checkbox square when false.
 * If rendered within a FormField, will use its bound field's displayName for its text by default.
 */
export const [CheckboxButton, checkboxButton] = hoistCmp.withFactory<CheckboxButtonProps>({
    displayName: 'CheckboxButton',
    className: 'xh-checkbox-button',
    render(props, ref) {
        return useHoistInputModel(cmp, props, ref, CheckboxButtonInputModel);
    }
});

class CheckboxButtonInputModel extends HoistInputModel {
    override xhImpl = true;
}

//----------------------------------
// Implementation
//----------------------------------
const cmp = hoistCmp.factory<CheckboxButtonInputModel>(
    (
        {
            // HoistInput props - not passed to the button
            bind,
            value,
            commitOnChange,
            onChange,
            onCommit,
            // Consumed by this component
            model,
            text,
            icon,
            rightIcon,
            checkedIcon,
            uncheckedIcon,
            iconSide,
            // Remainder passed to the Hoist button
            ...props
        },
        ref
    ) => {
        const checked = !!model.renderValue,
            toggleIcon = checked
                ? withDefault(checkedIcon, Icon.checkSquare({prefix: 'fas', intent: 'primary'}))
                : withDefault(uncheckedIcon, Icon.square({prefix: 'fal'})),
            onRight = iconSide === 'right';

        return button({
            text: withDefault(text, model.getField()?.displayName),
            icon: onRight ? icon : toggleIcon,
            rightIcon: onRight ? toggleIcon : rightIcon,
            outlined: true,
            onClick: () => model.noteValueChange(!checked),
            ...props,
            ref
        });
    }
);
