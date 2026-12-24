/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {chip} from '@xh/hoist/cmp/chip';
import * as Col from '@xh/hoist/cmp/grid/columns';
import type {ColumnSpec} from '@xh/hoist/cmp/grid/columns';
import type {Intent} from '@xh/hoist/core';
import {Icon} from '@xh/hoist/icon';
import {truncate} from 'lodash';
import type {ReactElement} from 'react';

export const value: ColumnSpec = {
    field: {name: 'value', type: 'auto'},
    width: 200,
    autosizeMaxWidth: 400,
    textRenderer: truncateValue
};

export const defaultValue: ColumnSpec = {
    field: {name: 'defaultValue', type: 'auto'},
    width: 200,
    autosizeMaxWidth: 400,
    textRenderer: truncateIfJson,
    rendererIsComplex: true
};

export const userValue: ColumnSpec = {
    field: {name: 'userValue', type: 'auto'},
    flex: true,
    minWidth: 200,
    textRenderer: truncateIfJson,
    rendererIsComplex: true
};

export const valueType: ColumnSpec = {
    field: {
        name: 'valueType',
        type: 'string',
        displayName: 'Type'
    },
    width: 90,
    align: 'center',
    renderer: v => valueTypeRenderer(v)
};

/** Renders a config value type (json, string, int, bool, pwd...) as a colored chip with an icon. */
export function valueTypeRenderer(valueType: string): ReactElement {
    if (!valueType) return null;
    const {icon, intent} = VALUE_TYPE_CHIPS[valueType] ?? {};
    return chip({
        children: valueType,
        icon: icon?.(),
        intent,
        size: 'compact',
        className: 'xh-value-type-chip'
    });
}

const VALUE_TYPE_CHIPS: Record<string, {icon: () => ReactElement; intent?: Intent}> = {
    json: {icon: Icon.json, intent: 'primary'},
    bool: {icon: Icon.checkSquare, intent: 'success'},
    int: {icon: Icon.calculator, intent: 'warning'},
    long: {icon: Icon.calculator, intent: 'warning'},
    double: {icon: Icon.calculator, intent: 'warning'},
    pwd: {icon: Icon.lock, intent: 'danger'},
    string: {icon: Icon.list}
};

export const groupName: ColumnSpec = {
    field: {
        name: 'groupName',
        type: 'string',
        displayName: 'Group'
    },
    width: 100
};

export const clientVisible: ColumnSpec = {
    field: {name: 'clientVisible', type: 'bool'},
    ...Col.boolCheck,
    displayName: 'Client?',
    width: 75
};

function truncateIfJson(value, {record}) {
    return record.data.type === 'json' ? truncateValue(value) : value?.toString();
}

function truncateValue(value) {
    return truncate(value, {length: 500});
}
