/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {isEmpty, map} from 'lodash';

import {button} from '@xh/hoist/cmp/button';
import {callout} from '@xh/hoist/cmp/callout';
import {dialog} from '@xh/hoist/cmp/dialog';
import {grid} from '@xh/hoist/cmp/grid';
import {filler, vbox} from '@xh/hoist/cmp/layout';
import {hoistCmp, uses} from '@xh/hoist/core';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import {Icon} from '@xh/hoist/icon';
import {pluralize} from '@xh/hoist/utils/js';

import {DifferReviewModel} from './DifferReviewModel';

/**
 * Dialog listing the changes staged in the differ, for the user to check before applying them.
 *
 * @internal
 */
export const differReview = hoistCmp.factory({
    displayName: 'DifferReview',
    model: uses(DifferReviewModel),

    render({model}) {
        const {parent, applyTask} = model,
            count = parent.operations.length;

        return dialog({
            title: 'Review Changes',
            icon: Icon.stack(),
            className: 'xh-differ-review',
            isOpen: model.isOpen,
            width: 1100,
            height: 600,
            canOutsideClickClose: false,
            onClose: () => model.close(),
            children: panel({
                mask: applyTask,
                children: [warnings(), grid({flex: 1})],
                bbar: [
                    filler(),
                    button({text: 'Cancel', onClick: () => model.close()}),
                    button({
                        text: `Apply ${pluralize('Change', count, true)}`,
                        icon: Icon.check(),
                        intent: 'primary',
                        outlined: true,
                        disabled: !count || parent.loadObserver.isPending,
                        onClick: () => model.applyAsync()
                    })
                ]
            })
        });
    }
});

const warnings = hoistCmp.factory<DifferReviewModel>(({model}) => {
    const {deleteCount, targetEnvs} = model,
        prodNames = map(
            targetEnvs.filter(it => it.isProduction),
            'name'
        );
    if (!deleteCount && isEmpty(prodNames)) return null;

    return vbox({
        className: 'xh-differ-review__warnings',
        children: [
            callout({
                omit: isEmpty(prodNames),
                intent: 'warning',
                size: 'compact',
                title: 'Production',
                children: `These changes write to ${prodNames.join(', ')}. Running apps pick up config changes right away.`
            }),
            callout({
                omit: !deleteCount,
                intent: 'danger',
                size: 'compact',
                title: 'Deletes',
                children: `${pluralize('record', deleteCount, true)} will be deleted from the target, because the source does not hold ${deleteCount === 1 ? 'it' : 'them'}.`
            })
        ]
    });
});
