/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {DialogModel} from '@xh/hoist/cmp/dialog';
import type {ColChooserMode} from '@xh/hoist/cmp/grid';
import {managed} from '@xh/hoist/core';
import {action, observable} from '@xh/hoist/mobx';
import {ColChooserModel} from './ColChooserModel';

/**
 * Column chooser model for the modal presentation - a dialog (opened via {@link open}) and a
 * popover (opened via {@link openPopover}). The two are mutually exclusive overlays.
 * @internal
 */
export class ModalColChooserModel extends ColChooserModel {
    override readonly mode: ColChooserMode = 'modal';

    @observable override accessor isOpen = false; // dialog
    @observable accessor isPopoverOpen = false;

    /**
     * Size and position of the dialog, as set by the user. Built on first open, then kept while the
     * grid lives, so the dialog reopens as the user left it.
     */
    @managed
    dialogModel: DialogModel = null;

    override get isShown(): boolean {
        return this.isOpen || this.isPopoverOpen;
    }

    @action
    override open() {
        this.prepareToShow();
        this.dialogModel ??= new DialogModel({resizable: true, draggable: true, xhImpl: true});
        this.isPopoverOpen = false;
        this.isOpen = true;
    }

    @action
    openPopover() {
        this.prepareToShow();
        this.isOpen = false;
        this.isPopoverOpen = true;
    }

    @action
    protected override hide() {
        this.isOpen = false;
        this.isPopoverOpen = false;
    }
}
