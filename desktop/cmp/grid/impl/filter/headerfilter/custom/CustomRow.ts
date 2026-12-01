/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {numberInput, textInput} from '@xh/hoist/cmp/input';
import {div, vbox} from '@xh/hoist/cmp/layout';
import {hoistCmp, uses} from '@xh/hoist/core';
import type {FieldFilterOperator} from '@xh/hoist/data';
import {button} from '@xh/hoist/cmp/button';
import {dateInput, select} from '@xh/hoist/desktop/cmp/input';
import {Icon} from '@xh/hoist/icon';
import {kebabCase} from 'lodash';

import {CustomRowModel, usesMultiValueInput} from './CustomRowModel';

/**
 * Row with operator and value combination for CustomTab.
 * @internal
 */
export const customRow = hoistCmp.factory({
    model: uses(CustomRowModel),

    render({model}) {
        const {options, op, hideInput} = model;
        return div({
            className: `xh-custom-filter-tab__row xh-custom-filter-tab__row--${kebabCase(op)}`,
            children: [
                vbox({
                    className: `xh-custom-filter-tab__row__body`,
                    children: [
                        div({
                            className: `xh-custom-filter-tab__row__top`,
                            children: select({
                                bind: 'op',
                                enableFilter: false,
                                hideSelectedOptionCheck: true,
                                width: '100%',
                                options,
                                optionRenderer: opt => operatorRenderer({opt})
                            })
                        }),
                        div({
                            omit: hideInput,
                            className: `xh-custom-filter-tab__row__bottom`,
                            children: inputField()
                        })
                    ]
                }),
                div({
                    className: `xh-custom-filter-tab__row__right`,
                    children: button({
                        icon: Icon.delete(),
                        intent: 'danger',
                        onClick: () => model.removeRow()
                    })
                })
            ]
        });
    }
});

//-------------------
// Implementation
//-------------------
const inputField = hoistCmp.factory<CustomRowModel>(({model}) => {
    const {fieldSpec, commitOnChange, op} = model,
        props = {
            bind: 'inputVal',
            enableClear: true,
            width: '100%',
            autoFocus: true,
            commitOnChange,
            ...fieldSpec.inputProps
        };

    if (usesMultiValueInput(fieldSpec, op as FieldFilterOperator)) {
        return select({
            ...props,
            options: fieldSpec.inputProps?.options ?? fieldSpec.values,
            enableCreate: !fieldSpec.forceSelection,
            enableMulti: true,
            hideDropdownIndicator: true,
            hideSelectedOptionCheck: true,
            enableClear: false
        });
    } else if (fieldSpec.isNumericFieldType) {
        return numberInput({
            ...props,
            enableShorthandUnits: true
        });
    } else if (fieldSpec.isDateBasedFieldType) {
        return dateInput({
            ...props,
            valueType: fieldSpec.fieldType as 'localDate' | 'date'
        });
    } else {
        return textInput(props);
    }
});

const operatorRenderer = hoistCmp.factory(({opt}) => {
    return div({
        className: 'xh-custom-filter-tab__operator-renderer',
        children: opt.label
    });
});
