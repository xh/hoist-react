/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import classNames from 'classnames';

import {chip} from '@xh/hoist/cmp/chip';
import {grid} from '@xh/hoist/cmp/grid';
import {switchInput} from '@xh/hoist/cmp/input';
import {JsonDiffModel} from '@xh/hoist/cmp/jsondiff';
import {filler} from '@xh/hoist/cmp/layout';
import type {HoistProps, LayoutProps, TestSupportProps} from '@xh/hoist/core';
import {hoistCmp, uses} from '@xh/hoist/core';
import {segmentedControl} from '@xh/hoist/desktop/cmp/input';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import '@xh/hoist/desktop/register';
import {toolbar} from '@xh/hoist/desktop/cmp/toolbar';
import {Icon} from '@xh/hoist/icon';
import {pluralize} from '@xh/hoist/utils/js';

import {jsonDiffText} from './impl/JsonDiffText';
import './JsonDiff.scss';

export interface JsonDiffProps extends HoistProps<JsonDiffModel>, LayoutProps, TestSupportProps {
    /**
     * True (default) to show a toolbar with the display mode, the "changes only" switch and a
     * count of the differences. Set false to bind your own controls to the model.
     */
    showToolbar?: boolean;
}

/**
 * Compares two or more JSON values and shows where they differ. In its `tree` mode it shows a tree
 * grid with a row per property and a column per value. In its `text` mode it shows two values side
 * by side as formatted JSON, with the changed lines highlighted.
 *
 * Set the values to compare via `JsonDiffModel.sources`.
 */
export const [JsonDiff, jsonDiff] = hoistCmp.withFactory<JsonDiffProps>({
    displayName: 'JsonDiff',
    model: uses(JsonDiffModel),
    className: 'xh-json-diff',

    render({model, className, showToolbar = true, ...rest}, ref) {
        return panel({
            ref,
            className: classNames(className, model.isTwoWay ? 'xh-json-diff--two-way' : null),
            tbar: showToolbar ? tbar() : null,
            children: model.mode === 'tree' ? grid({model: model.gridModel}) : jsonDiffText(),
            ...rest
        });
    }
});

const tbar = hoistCmp.factory<JsonDiffModel>(({model}) => {
    const changeCount = model.changes.length;
    return toolbar({
        compact: true,
        children: [
            segmentedControl({
                bind: 'mode',
                options: [
                    {value: 'tree', label: 'Tree', icon: Icon.treeList()},
                    {value: 'text', label: 'Text', icon: Icon.json()}
                ]
            }),
            switchInput({bind: 'changesOnly', label: 'Changes only'}),
            filler(),
            chip({
                minimal: true,
                intent: changeCount ? 'warning' : 'success',
                icon: changeCount ? Icon.diff() : Icon.check(),
                children: changeCount
                    ? pluralize('difference', changeCount, true)
                    : 'No differences'
            })
        ]
    });
});
