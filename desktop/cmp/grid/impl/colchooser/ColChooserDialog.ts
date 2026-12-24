/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {hoistCmp, uses} from '@xh/hoist/core';
import {Icon} from '@xh/hoist/icon';
import {dialog} from '@xh/hoist/cmp/dialog';
import {ModalColChooserModel} from './ModalColChooserModel';
import {colChooser} from './ColChooser';

/** Least width of the bucket grids in the dialog, in px. */
const MIN_BUCKET_WIDTH = 200;

/**
 * @internal
 */
export const colChooserDialog = hoistCmp.factory({
    model: uses(ModalColChooserModel),
    className: 'xh-col-chooser-dialog',

    render({model, className}) {
        if (!model.isOpen) return null;

        return dialog({
            model: model.dialogModel,
            icon: Icon.gridPanel(),
            title: 'Choose Columns',
            isOpen: true,
            onClose: () => model.close(),
            children: colChooser({model}),
            className,
            // Hug the chooser's content - it sizes itself to the buckets plus the library when shown.
            width: 'fit-content',
            // Keep the buckets usable beside the fixed-width library, however narrow the user goes.
            minWidth: MIN_BUCKET_WIDTH + (model.isLibraryShown ? model.libraryWidth : 0),
            maxWidth: '90vw'
        });
    }
});
