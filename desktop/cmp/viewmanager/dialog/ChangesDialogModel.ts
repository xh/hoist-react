/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {DialogModel} from '@xh/hoist/cmp/dialog';
import {JsonDiffModel} from '@xh/hoist/cmp/jsondiff';
import type {ViewManagerModel} from '@xh/hoist/cmp/viewmanager';
import {HoistModel, managed} from '@xh/hoist/core';
import {action, observable} from '@xh/hoist/mobx';

/**
 * Backing model for the ViewManager dialog that shows the unsaved changes to the current view.
 */
export class ChangesDialogModel extends HoistModel {
    readonly parent: ViewManagerModel;

    @managed readonly jsonDiffModel = new JsonDiffModel();

    /** Held here, not by the dialog, so the user's size and position last from one open to the next. */
    @managed
    readonly dialogModel = new DialogModel({
        resizable: true,
        draggable: true,
        maximizable: true,
        xhImpl: true
    });

    @observable accessor isOpen: boolean = false;

    constructor(parent: ViewManagerModel) {
        super();
        this.parent = parent;

        // Compare only while open. The value changes on every user action against the view.
        this.addReaction({
            track: () => (this.isOpen ? [parent.view.value, parent.getValue()] : null),
            run: values => {
                this.jsonDiffModel.sources = values
                    ? [
                          {label: 'Saved', value: values[0]},
                          {label: 'Unsaved', value: values[1]}
                      ]
                    : [];
            }
        });
    }

    @action
    open() {
        this.isOpen = true;
    }

    @action
    close() {
        this.isOpen = false;
    }
}
