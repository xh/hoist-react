/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {chip} from '@xh/hoist/cmp/chip';
import {placeholder} from '@xh/hoist/cmp/layout';
import {hoistCmp, uses} from '@xh/hoist/core';
import {jsonDiff} from '@xh/hoist/desktop/cmp/jsondiff';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import {Icon} from '@xh/hoist/icon';

import {STATUS_LABELS} from './DifferColumns';
import {DifferDetailModel} from './DifferDetailModel';

/**
 * Detail of the record selected in the differ, comparing each of its fields across environments.
 *
 * @internal
 */
export const differDetail = hoistCmp.factory({
    displayName: 'DifferDetail',
    model: uses(DifferDetailModel),

    render({model}) {
        const {row, jsonDiffModel} = model;
        return panel({
            title: row?.id ?? 'Detail',
            icon: Icon.detail(),
            compactHeader: true,
            headerItems: row
                ? [chip({children: STATUS_LABELS[row.status], minimal: true, size: 'compact'})]
                : [],
            modelConfig: {side: 'bottom', defaultSize: 300},
            children: row
                ? jsonDiff({model: jsonDiffModel})
                : placeholder(Icon.detail(), 'Select a record to compare it across environments.')
        });
    }
});
