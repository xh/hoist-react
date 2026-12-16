/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {AppModel} from '@xh/hoist/admin/AppModel';
import {exportFilenameWithDate} from '@xh/hoist/admin/AdminUtils';
import {SelectionRouteModel} from '@xh/hoist/admin/routing/SelectionRouteModel';
import {BaseAdminTabModel} from '@xh/hoist/admin/tabs/BaseAdminTabModel';
import {GridModel, tagsRenderer} from '@xh/hoist/cmp/grid';
import * as Col from '@xh/hoist/cmp/grid/columns';
import {GroupingChooserModel} from '@xh/hoist/cmp/grouping';
import type {LoadSpec} from '@xh/hoist/core';
import {managed, XH} from '@xh/hoist/core';
import type {RecordActionSpec} from '@xh/hoist/data';
import type {CellClickedEvent} from '@xh/hoist/kit/ag-grid';
import {numberRenderer} from '@xh/hoist/format';
import {Icon} from '@xh/hoist/icon';
import {bindable, computed, runInAction, observableRef} from '@xh/hoist/mobx';
import {Timer} from '@xh/hoist/utils/async';
import {SECONDS} from '@xh/hoist/utils/datetime';
import {groupBy} from 'lodash';

type SourceFilter = 'all' | 'hoist' | 'app';

export class MetricsModel extends BaseAdminTabModel {
    override telemetryPrefix = 'xh.client.admin.metrics';

    override persistWith = {localStorageKey: 'xhAdminMetricsState'};

    @managed gridModel: GridModel;
    @managed groupingChooserModel: GroupingChooserModel;
    @managed detailGridModel: GridModel;
    @managed private selectionRouteModel: SelectionRouteModel;
    @managed private timer: Timer;

    @bindable accessor sourceFilter: SourceFilter = 'all';

    @observableRef accessor allMetrics: any[] = [];

    get selectedMetricNames(): string[] {
        return this.gridModel.selectedRecords.map(r => r.data.name);
    }

    @computed
    get detailPanelTitle(): string {
        const count = this.selectedMetricNames.length;
        if (!count) return 'Variants';
        if (count === 1) return `Variants - ${this.selectedMetricNames[0]}`;
        return `Variants - ${count} metrics selected`;
    }

    constructor() {
        super();

        this.gridModel = new GridModel({
            autosizeOptions: {mode: 'managed', includeCollapsedChildren: true},
            colChooserModel: true,
            enableExport: true,
            exportOptions: {filename: exportFilenameWithDate('metrics'), columns: 'ALL'},
            persistWith: {...this.persistWith, path: 'mainGrid'},
            selModel: 'multiple',
            sortBy: 'name',
            store: {
                idSpec: 'name',
                fields: [
                    {name: 'name', type: 'string'},
                    {name: 'description', type: 'string'},
                    {name: 'baseUnit', type: 'string', displayName: 'Unit'},
                    {name: 'type', type: 'string', isDimension: true},
                    {name: 'source', type: 'string', isDimension: true},
                    {name: 'count', type: 'number'},
                    {name: 'published', type: 'bool'}
                ]
            },
            columns: [
                {
                    field: 'published',
                    headerName: 'Publish',
                    ...Col.boolCheck,
                    width: 70,
                    onCellClicked: (e: CellClickedEvent) => this.togglePublishAsync(e)
                },
                {field: 'name'},
                {field: 'source', width: 100},
                {field: 'type', width: 120},
                {field: 'baseUnit', width: 80, hidden: true},
                {field: 'count', width: 50},
                {field: 'description', flex: true, minWidth: 200}
            ],
            contextMenu: [
                this.publishAction,
                this.unpublishAction,
                '-',
                ...GridModel.defaults.contextMenu
            ]
        });

        this.groupingChooserModel = new GroupingChooserModel({
            bind: this.gridModel,
            allowEmpty: true,
            persistWith: {
                ...this.persistWith,
                path: 'groupingChooser',
                persistFavorites: false
            }
        });

        this.detailGridModel = new GridModel({
            persistWith: {...this.persistWith, path: 'detailGrid'},
            enableExport: true,
            store: {
                fields: [
                    {name: 'name', type: 'string', displayName: 'Metric'},
                    {name: 'tags', type: 'json'},
                    {name: 'instance', type: 'string'},
                    {name: 'value', type: 'number'},
                    {name: 'baseUnit', type: 'string', displayName: 'Unit'},
                    {name: 'count', type: 'number'},
                    {name: 'max', type: 'number'}
                ]
            },
            columns: [
                {field: 'name', hidden: true, width: 200},
                {field: 'instance', width: 140},
                {field: 'value', width: 120, align: 'right', renderer: numberRenderer({})},
                {field: 'baseUnit', width: 100},
                {
                    field: 'count',
                    width: 100,
                    hidden: true,
                    renderer: numberRenderer({precision: 0})
                },
                {
                    field: 'max',
                    width: 120,
                    align: 'right',
                    hidden: true,
                    renderer: numberRenderer({})
                },
                {field: 'tags', flex: true, renderer: tagsRenderer}
            ]
        });

        this.timer = Timer.create({
            runFn: async () => {
                if (this.isVisible) {
                    await this.autoRefreshAsync();
                }
            },
            interval: 15 * SECONDS,
            delay: true
        });

        this.addReaction(
            {
                track: () => this.sourceFilter,
                run: () => {
                    this.loadMasterGrid(this.allMetrics);
                    this.gridModel.ensureSelectionVisibleAsync();
                }
            },
            {
                track: () => this.gridModel.selectedRecords,
                run: () => this.loadDetailGrid()
            }
        );

        this.selectionRouteModel = new SelectionRouteModel({
            gridModel: this.gridModel,
            route: 'default.general.metrics',
            param: 'name',
            unit: 'Metric',
            getKey: it => it.data.name
        });
    }

    override async doLoadAsync(loadSpec: LoadSpec) {
        return this.runner({loadSpec})
            .span('load')
            .run(async ctx => {
                const data = await XH.fetchJson({url: 'metricsAdmin/listMetrics'}, ctx);

                if (loadSpec.isStale) return;

                const enriched = data.map(it => {
                    const instance = it.tags.find(t => t.key === 'xh.instance')?.value,
                        source = it.tags.find(t => t.key === 'xh.source')?.value,
                        tags = sortTags(it.tags).map(t => `${t.key}: ${t.value}`);
                    return {...it, instance, source, tags};
                });

                runInAction(() => (this.allMetrics = enriched));
                this.loadMasterGrid(enriched);
                this.loadDetailGrid();
            })
            .catch(e => {
                if (!loadSpec.isAutoRefresh && !loadSpec.isStale) {
                    XH.handleException(e, {alertType: 'toast'});
                }
            });
    }

    //------------------
    // Publish actions
    //------------------
    publishAction: RecordActionSpec = {
        text: 'Publish',
        icon: Icon.checkCircle(),
        intent: 'success',
        recordsRequired: true,
        actionFn: ({selectedRecords}) =>
            this.setPublishedAsync(
                selectedRecords.map(r => r.data.name),
                true
            ),
        displayFn: ({selectedRecords}) => ({
            hidden: AppModel.readonly,
            disabled: !selectedRecords?.some(r => !r.data.published)
        })
    };

    unpublishAction: RecordActionSpec = {
        text: 'Unpublish',
        icon: Icon.disabled(),
        intent: 'danger',
        recordsRequired: true,
        actionFn: ({selectedRecords}) =>
            this.setPublishedAsync(
                selectedRecords.map(r => r.data.name),
                false
            ),
        displayFn: ({selectedRecords}) => ({
            hidden: AppModel.readonly,
            disabled: !selectedRecords?.some(r => r.data.published)
        })
    };

    private async setPublishedAsync(names: string[], published: boolean) {
        await this.runner()
            .span('setPublished')
            .track({
                category: 'Audit',
                message: 'Edited Metric Publishing',
                data: {published, names}
            })
            .postJson({
                url: 'metricsAdmin/setPublished',
                body: {names, published}
            });

        await this.refreshAsync();
    }

    private async togglePublishAsync(e: CellClickedEvent) {
        const {gridModel} = this,
            clickedRecord = e.data,
            selectedNames = gridModel.selectedRecords.map(r => r.data.name),
            names = selectedNames.includes(clickedRecord.name)
                ? selectedNames
                : [clickedRecord.name];
        await this.setPublishedAsync(names, !clickedRecord.published);
    }

    //------------------
    // Implementation
    //------------------
    private loadMasterGrid(enriched: any[]) {
        const {sourceFilter, gridModel} = this,
            filtered =
                sourceFilter === 'all'
                    ? enriched
                    : enriched.filter(it => it.source === sourceFilter);
        const masterData = Object.entries(groupBy(filtered, 'name')).map(([name, items]) => {
            const {description, baseUnit, type, source, published} = items[0];
            return {name, description, baseUnit, type, source, count: items.length, published};
        });
        gridModel.loadData(masterData);
    }

    private loadDetailGrid() {
        const {detailGridModel, allMetrics, selectedMetricNames} = this;
        if (!selectedMetricNames.length) {
            detailGridModel.clear();
            return;
        }
        const nameSet = new Set(selectedMetricNames),
            details = allMetrics.filter(it => nameSet.has(it.name)),
            isTimer = details.some(it => it.type === 'TIMER');

        detailGridModel.setColumnVisible('name', selectedMetricNames.length > 1);
        detailGridModel.setColumnVisible('count', isTimer);
        detailGridModel.setColumnVisible('max', isTimer);
        detailGridModel.loadData(details);
    }
}

const PRIORITY_KEYS = ['xh.application', 'xh.source', 'xh.instance'];

function sortTags(tags: {key: string; value: string}[]) {
    return [...tags].sort((a, b) => {
        const ai = PRIORITY_KEYS.indexOf(a.key),
            bi = PRIORITY_KEYS.indexOf(b.key);
        if (ai !== bi) return bi === -1 ? -1 : ai === -1 ? 1 : ai - bi;
        return 0;
    });
}
