/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {AppOptionSpec} from '@xh/hoist/core';
import {SizingMode, XH} from '@xh/hoist/core';
import type {SegmentedControlProps} from '@xh/hoist/mobile/cmp/input';
import {segmentedControl} from '@xh/hoist/mobile/cmp/input';
import {startCase, values} from 'lodash';
import type {FormFieldProps} from '../form/FormField';
import '@xh/hoist/mobile/register';

interface SizingModeAppOptionSpec {
    /** Supported SizingModes */
    modes?: SizingMode[];
    /** Props for nested FormField. */
    formFieldProps?: Partial<FormFieldProps>;
    /** Props for nested SegmentedControl. */
    inputProps?: Partial<SegmentedControlProps>;
}

/**
 * Convenience configuration for the `sizingMode` AppOption.
 */
export const sizingModeAppOption = ({
    modes,
    formFieldProps,
    inputProps
}: SizingModeAppOptionSpec = {}): AppOptionSpec => {
    if (!modes) modes = values(SizingMode);
    return {
        name: 'sizingMode',
        formField: {
            label: 'Grid sizing',
            children: segmentedControl({
                options: modes.map(mode => ({value: mode, label: startCase(mode)})),
                // Size segments to their labels, so "Standard" fits on a phone-width dialog.
                equalSegmentWidths: false,
                ...inputProps
            }),
            ...formFieldProps
        },
        valueGetter: () => XH.sizingMode,
        valueSetter: v => XH.setSizingMode(v)
    };
};
