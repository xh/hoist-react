/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {isEmpty, startCase} from 'lodash';

import {badge} from '@xh/hoist/cmp/badge';
import {button} from '@xh/hoist/cmp/button';
import {chip} from '@xh/hoist/cmp/chip';
import {dialog} from '@xh/hoist/cmp/dialog';
import {grid} from '@xh/hoist/cmp/grid';
import {select} from '@xh/hoist/cmp/input';
import {filler, fragment, span} from '@xh/hoist/cmp/layout';
import {storeFilterField} from '@xh/hoist/cmp/store';
import {hoistCmp, uses} from '@xh/hoist/core';
import {fileChooser} from '@xh/hoist/desktop/cmp/filechooser';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import {toolbar, toolbarSep} from '@xh/hoist/desktop/cmp/toolbar';
import {Icon} from '@xh/hoist/icon';
import {pluralize} from '@xh/hoist/utils/js';

import {STATUS_ORDER} from './DifferColumns';
import {differDetail} from './DifferDetail';
import {differEnvBar} from './DifferEnvBar';
import {DifferModel} from './DifferModel';
import {differReview} from './DifferReview';
import type {DifferStatus} from './Types';
import './Differ.scss';

/**
 * Dialog that compares the configs, preference definitions or JSON blobs of this environment with
 * those of other environments, and copies records between them.
 *
 * @internal
 */
export const differ = hoistCmp.factory({
    displayName: 'Differ',
    model: uses(DifferModel),

    render({model}) {
        return fragment(
            dialog({
                title: `Compare ${startCase(pluralize(model.displayName))} Across Environments`,
                icon: Icon.diff(),
                className: 'xh-differ',
                isOpen: true,
                width: '94vw',
                height: '92vh',
                canOutsideClickClose: false,
                onClose: () => model.parentModel.closeDiffer(),
                children: panel({
                    children: [differEnvBar(), comparisonPanel(), differDetail()],
                    bbar: bbar()
                })
            }),
            differReview(),
            snapshotChooser()
        );
    }
});

const comparisonPanel = hoistCmp.factory<DifferModel>(() =>
    panel({
        flex: 1,
        tbar: tbar(),
        loadingIndicator: 'onLoad',
        children: grid()
    })
);

// Direction that staged changes copy in, and the actions that stage them.
const tbar = hoistCmp.factory<DifferModel>(({model}) => {
    const {readyEnvs, sourceEnv, targetEnvs, gridModel} = model,
        canStage = !!sourceEnv && !isEmpty(targetEnvs);

    return toolbar(
        span('Copy from'),
        select({
            bind: 'sourceId',
            options: readyEnvs.map(it => ({value: it.id, label: it.name})),
            placeholder: 'Source...',
            enableFilter: false,
            width: 180
        }),
        span('to'),
        select({
            bind: 'targetIds',
            options: readyEnvs
                .filter(it => it.canWrite && it !== sourceEnv)
                .map(it => ({value: it.id, label: it.name})),
            placeholder: 'Targets...',
            enableMulti: true,
            enableFilter: false,
            width: 300
        }),
        toolbarSep(),
        button({
            text: 'Stage Selected',
            icon: Icon.stack(),
            disabled: !canStage || gridModel.selModel.isEmpty,
            onClick: () => model.stageRows(gridModel.selectedIds as string[])
        }),
        button({
            text: 'Stage All Differences',
            icon: Icon.stack({prefix: 'fas'}),
            tooltip: 'Stage every row shown that differs. Never stages a delete.',
            disabled: !canStage,
            onClick: () => model.stageAllDifferences()
        }),
        filler(),
        button({
            icon: Icon.refresh(),
            tooltip: 'Reload all environments',
            onClick: () => model.refreshAsync()
        })
    );
});

const bbar = hoistCmp.factory<DifferModel>(({model}) => {
    const {operations, reviewModel, gridModel, statusCounts} = model,
        stagedCount = operations.length;

    return toolbar(
        storeFilterField({
            store: gridModel.store,
            autoApply: false,
            includeFields: [...model.spec.matchFields, 'searchText'],
            onFilterChange: f => (model.textFilter = f)
        }),
        toolbarSep(),
        span('Show'),
        ...STATUS_ORDER.map(status =>
            chip({
                key: status,
                outlined: true,
                round: true,
                active: model.shownStatuses.includes(status),
                onClick: () => model.toggleShownStatus(status),
                children: [`${STATUS_CHIP_LABELS[status]} `, badge(statusCounts[status] ?? 0)]
            })
        ),
        filler(),
        // A status, not a command - its remove button clears the staged changes.
        chip({
            omit: !stagedCount,
            intent: 'primary',
            minimal: true,
            icon: Icon.stack(),
            title: 'Remove to clear all staged changes',
            onRemove: () => model.clearChanges(),
            children: `${pluralize('change', stagedCount, true)} staged`
        }),
        toolbarSep({omit: !stagedCount}),
        button({
            text: 'Close',
            onClick: () => model.parentModel.closeDiffer()
        }),
        button({
            text: 'Review and Apply',
            icon: Icon.check(),
            intent: 'primary',
            outlined: true,
            disabled: !stagedCount,
            onClick: () => reviewModel.open()
        })
    );
});

// Takes a snapshot file exported from an environment, to add it as a read-only environment.
const snapshotChooser = hoistCmp.factory<DifferModel>(({model}) =>
    dialog({
        title: 'Add Snapshot',
        icon: Icon.camera(),
        isOpen: model.isSnapshotChooserOpen,
        width: 450,
        onClose: () => (model.isSnapshotChooserOpen = false),
        children: panel({
            contentBoxProps: {padding: true},
            children: fileChooser({model: model.snapshotChooserModel, height: 180})
        })
    })
);

const STATUS_CHIP_LABELS: Record<DifferStatus, string> = {
    missing: 'Missing',
    value: 'Values',
    details: 'Details',
    expected: 'Environment-specific',
    identical: 'In sync'
};
