/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {numberInput, textInput} from '@xh/hoist/cmp/input';
import type {BaseFieldModel} from '@xh/hoist/cmp/form';
import {hoistCmp, uses} from '@xh/hoist/core';
import {formField} from '@xh/hoist/desktop/cmp/form';
import {dateInput, jsonInput, select, switchInput} from '@xh/hoist/desktop/cmp/input';
import {assign, isFunction, isNil} from 'lodash';
import {RestFormModel} from './RestFormModel';

/**
 * @internal
 */
export const restFormField = hoistCmp.factory({
    displayName: 'RestFormField',
    model: uses(RestFormModel),

    render({model, editor, ...props}) {
        const {field} = editor,
            fieldModel = model.getFormFieldModel(field),
            fieldVal = fieldModel.value;

        // Unless otherwise specified, omit fields if they are a) empty and b) readonly when c)
        // adding a record. No point in showing as they are not populated (nor are they expected to
        // be), and they can't be edited - e.g. `dateCreated` and `lastUpdated`.
        const omit = editor.omit ?? (isNil(fieldVal) && fieldModel.readonly && model.isAdd);

        if (omit === true || (isFunction(omit) && omit(fieldVal, model))) return null;

        let config = assign({field, flex: 1}, editor.formField);

        // Also check the legacy `item` / `items` keys an app may still provide.
        if (isNil(config.children ?? config.item ?? config.items)) {
            config = {...config, children: renderDefaultInput(field, model)};
        }

        return formField(config);
    }
});

function renderDefaultInput(name: string, model: RestFormModel) {
    const type = model.types[name],
        storeField = model.store.getField(name),
        fieldModel = model.formModel.fields[name];

    if (storeField.lookup) {
        return select({
            options: [...storeField.lookup],
            enableClear: !fieldModel.isRequired,
            enableCreate: storeField.enableCreate
        });
    }

    switch (type) {
        case 'bool':
            return renderBoolean(fieldModel);
        case 'int':
            return numberInput({precision: 0});
        case 'number':
            return numberInput();
        case 'json':
            return jsonInput({autoFormat: true, enableSearch: true, height: 250});
        case 'date':
            return dateInput();
        case 'localDate':
            return dateInput({valueType: 'localDate'});
        case 'pwd':
            // Key to force re-creation of DOM elements so Chrome stops suggesting passwords
            return textInput({type: 'password', key: '_' + type});
        default:
            return textInput();
    }
}

// Favor switch, when we are not in a tri-state situation w/null.
// Otherwise, use a clearly nullable select.
function renderBoolean(fieldModel: BaseFieldModel) {
    const {isRequired, value, initialValue} = fieldModel,
        useSwitch = isRequired && value != null && initialValue != null;

    return useSwitch
        ? switchInput()
        : select({
              options: [true, false],
              enableClear: !isRequired,
              enableCreate: false
          });
}
