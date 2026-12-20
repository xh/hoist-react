/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {textArea} from '@xh/hoist/cmp/input';
import {exportFilenameWithDate} from '@xh/hoist/admin/AdminUtils';
import {AppModel} from '@xh/hoist/admin/AppModel';
import * as Col from '@xh/hoist/admin/columns';
import {br, fragment} from '@xh/hoist/cmp/layout';
import type {LoadSpec} from '@xh/hoist/core';
import {HoistModel, managed, XH} from '@xh/hoist/core';
import type {FieldSpec} from '@xh/hoist/data';
import {addAction, deleteAction, editAction, RestGridModel} from '@xh/hoist/desktop/cmp/rest';
import {action, observableRef} from '@xh/hoist/mobx';
import {pluralize} from '@xh/hoist/utils/js';
import {DifferModel} from '../../../../differ/DifferModel';
import {RegroupDialogModel} from '../../../../regroup/RegroupDialogModel';

export class PrefEditorModel extends HoistModel {
    override persistWith = {localStorageKey: 'xhAdminPreferenceState'};

    @managed
    regroupDialogModel = new RegroupDialogModel(this);

    @managed
    gridModel: RestGridModel;

    @managed
    @observableRef
    accessor differModel: DifferModel;

    constructor() {
        super();

        const {regroupAction} = this.regroupDialogModel,
            required = true,
            enableCreate = true,
            hidden = true;

        this.gridModel = new RestGridModel({
            // Core config
            autosizeOptions: {mode: 'managed', includeCollapsedChildren: true},
            colChooserModel: true,
            enableExport: true,
            exportOptions: {filename: exportFilenameWithDate('prefs')},
            filterFields: ['name', 'groupName'],
            groupBy: 'groupName',
            persistWith: this.persistWith,
            readonly: AppModel.readonly,
            selModel: 'multiple',
            showRefreshButton: true,
            sortBy: 'name',
            unit: 'preference',
            // Store + fields
            store: {
                url: 'rest/preferenceAdmin',
                reloadLookupsOnLoad: true,
                fieldDefaults: {enableXssProtection: false},
                fields: [
                    {...(Col.name.field as FieldSpec), required},
                    {
                        ...(Col.groupName.field as FieldSpec),
                        lookupName: 'groupNames',
                        required,
                        enableCreate
                    },
                    {
                        ...(Col.type.field as FieldSpec),
                        lookupName: 'types',
                        editable: 'onAdd',
                        required
                    },
                    {...(Col.defaultValue.field as FieldSpec), typeField: 'type', required},
                    Col.notes.field,
                    {...(Col.lastUpdated.field as FieldSpec), editable: false},
                    {...(Col.lastUpdatedBy.field as FieldSpec), editable: false}
                ]
            },
            // Cols + Editors
            columns: [
                {...Col.name},
                {...Col.type},
                {...Col.defaultValue},
                {...Col.groupName, hidden},
                {...Col.notes},
                {...Col.lastUpdatedBy, hidden},
                {...Col.lastUpdated, hidden}
            ],
            editors: [
                {field: 'name'},
                {field: 'groupName'},
                {field: 'type'},
                {field: 'defaultValue'},
                {field: 'notes', formField: {children: textArea({height: 100})}},
                {field: 'lastUpdated'},
                {field: 'lastUpdatedBy'}
            ],
            // Actions
            actionWarning: {
                del: records =>
                    fragment(
                        `Are you sure you want to delete ${pluralize('selected preference', records.length, true)}?`,
                        br(),
                        br(),
                        `Deleting preference definitions can break running apps.`
                    )
            },
            menuActions: [addAction, editAction, deleteAction, '-', regroupAction]
        });
    }

    override async doLoadAsync(loadSpec: LoadSpec) {
        return this.gridModel.loadAsync(loadSpec).catchDefault();
    }

    @action
    openDiffer() {
        this.differModel = new DifferModel({
            parentModel: this,
            entityName: 'preference',
            matchFields: ['name'],
            columnFields: [
                {field: 'name', width: 240},
                {field: 'type', width: 80},
                {field: 'groupName', headerName: 'Group', hidden: true}
            ],
            valueField: 'defaultValue',
            valueTypeField: 'type',
            jsonFields: ['defaultValue']
        });
    }

    @action
    closeDiffer() {
        const {differModel} = this;
        this.differModel = null;
        XH.safeDestroy(differModel);
    }
}
