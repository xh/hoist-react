/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {
    compact,
    countBy,
    groupBy,
    includes,
    intersection,
    isEmpty,
    isEqual,
    isString,
    keyBy,
    map,
    reject,
    uniq,
    without,
    xor
} from 'lodash';

import type {ColumnSpec} from '@xh/hoist/cmp/grid';
import {GridModel} from '@xh/hoist/cmp/grid';
import type {LoadSpec, PlainObject} from '@xh/hoist/core';
import {HoistModel, managed, XH} from '@xh/hoist/core';
import type {FilterTestFn, RecordActionSpec, StoreRecord} from '@xh/hoist/data';
import {FileChooserModel} from '@xh/hoist/desktop/cmp/filechooser';
import {actionCol, calcActionColWidth} from '@xh/hoist/desktop/cmp/grid';
import {Icon} from '@xh/hoist/icon';
import {action, bindable, bindableRef, computed, observableRef} from '@xh/hoist/mobx';
import {pluralize} from '@xh/hoist/utils/js';

import {createEnvColumn, formatCellValue, STATUS_LABELS, STATUS_ORDER} from './DifferColumns';
import {DifferDetailModel} from './DifferDetailModel';
import {DifferEnvModel} from './DifferEnvModel';
import {DifferReviewModel} from './DifferReviewModel';
import type {DifferFieldSpec} from './DifferUtils';
import {
    buildDifferRows,
    parseDifferInstances,
    parseDifferSnapshot,
    resolveDifferOperation
} from './DifferUtils';
import type {
    DifferChange,
    DifferCopy,
    DifferConfig,
    DifferInstance,
    DifferOperation,
    DifferRow,
    DifferSoftConfig,
    DifferStatus
} from './Types';

/** Config that holds the differ's own state, such as the records marked environment-specific. */
const SOFT_CONFIG = 'xhDifferConfig';

/**
 * Model for the Admin Console's cross-environment comparison of configs, preference definitions
 * and JSON blobs.
 *
 * Loads the records of one entity from this environment and from each other environment listed
 * in the `xhAppInstances` config, and matches them into rows. An admin stages changes that copy
 * a record from one environment to others, reviews them, then applies them as a batch.
 *
 * @internal
 */
export class DifferModel extends HoistModel {
    override telemetryPrefix = 'xh.client.admin.differ';
    declare config: DifferConfig;

    readonly parentModel: DifferConfig['parentModel'];
    readonly entityName: string;
    readonly displayName: string;
    readonly columnFields: Array<string | Partial<ColumnSpec>>;
    readonly spec: DifferFieldSpec;

    @managed readonly gridModel: GridModel;
    @managed readonly detailModel: DifferDetailModel;
    @managed readonly reviewModel: DifferReviewModel;

    /** Takes a snapshot file to add as a read-only environment. */
    @managed readonly snapshotChooserModel: FileChooserModel;

    /** Environments compared, in display order. The local environment is always first. */
    @managed @observableRef accessor envs: DifferEnvModel[] = [];

    /** Id of the environment that staged changes copy from. */
    @bindable accessor sourceId: string = null;

    /** Ids of the environments that staged changes write to. Null when the user clears them. */
    @bindableRef accessor targetIds: string[] = [];

    /** Statuses of the rows to show. */
    @bindableRef accessor shownStatuses: DifferStatus[] = DIFFERENCE_STATUSES;

    /** Test for the rows that match the user's search text. */
    @bindableRef accessor textFilter: FilterTestFn = null;

    @bindable accessor isSnapshotChooserOpen: boolean = false;

    /** Changes staged, but not yet applied. */
    @observableRef accessor changes: DifferChange[] = [];

    /** Ids of the rows marked as specific to each environment. */
    @observableRef accessor envSpecificIds: string[] = [];

    /** False if this app's server does not support marking records as environment-specific. */
    @observableRef accessor supportsEnvSpecific: boolean = false;

    get localEnv(): DifferEnvModel {
        return this.envs[0];
    }

    /** Environments that loaded, and so take part in the comparison. */
    @computed
    get readyEnvs(): DifferEnvModel[] {
        return this.envs.filter(it => it.isReady);
    }

    get sourceEnv(): DifferEnvModel {
        return this.getEnv(this.sourceId);
    }

    get targetEnvs(): DifferEnvModel[] {
        return compact(map(this.targetIds, id => this.getEnv(id)));
    }

    /**
     * Records matched across the ready environments. Leaves out the differ's own config, as a copy
     * of it from one environment would replace the markings that admins made in another.
     */
    @computed
    get rows(): DifferRow[] {
        const isOwnConfig = (it: PlainObject) =>
            this.entityName === 'config' && it.name === SOFT_CONFIG;
        return buildDifferRows(
            this.readyEnvs.map(env => ({
                envId: env.id,
                records: reject(env.records, isOwnConfig)
            })),
            this.spec,
            this.envSpecificIds
        );
    }

    @computed
    get rowsById(): Record<string, DifferRow> {
        return keyBy(this.rows, 'id');
    }

    /**
     * Staged changes resolved against current data. Omits any that no longer change anything, or
     * that would now be a different kind of write than the user staged.
     */
    @computed
    get operations(): DifferOperation[] {
        return compact(
            this.changes.map(change => {
                const op = resolveDifferOperation(change, this.rowsById[change.rowId], this.spec);
                return op?.type === change.type ? op : null;
            })
        );
    }

    /**
     * Count of staged changes that cannot apply now, because their source or target is not
     * connected. They apply again once it is.
     */
    get heldCount(): number {
        return this.changes.length - this.operations.length;
    }

    /** Count of rows by status. */
    @computed
    get statusCounts(): Partial<Record<DifferStatus, number>> {
        return countBy(this.rows, 'status');
    }

    /** Why the grid shows no rows. */
    @computed
    get emptyText(): string {
        const {rows, readyEnvs, statusCounts, displayName} = this,
            records = pluralize(displayName, rows.length, true);

        if (readyEnvs.length < 2) return 'Add another environment to compare.';
        return DIFFERENCE_STATUSES.some(it => statusCounts[it])
            ? 'No records match the filters.'
            : `No differences found in ${records}.`;
    }

    /** True if the user can mark records as specific to each environment. */
    get canMarkEnvSpecific(): boolean {
        return this.supportsEnvSpecific && this.localEnv.canWrite;
    }

    constructor(config: DifferConfig) {
        super();
        const {
            parentModel,
            entityName,
            displayName = entityName,
            matchFields = ['name'],
            columnFields = ['name'],
            valueField = 'value',
            valueTypeField = null,
            jsonFields = [],
            ignoreFields = []
        } = config;

        this.parentModel = parentModel;
        this.entityName = entityName;
        this.displayName = displayName;
        this.columnFields = columnFields;
        this.spec = {matchFields, valueField, valueTypeField, jsonFields, ignoreFields};

        this.envs = [
            new DifferEnvModel({kind: 'local', entityName}),
            ...this.configuredInstances.map(
                instance => new DifferEnvModel({kind: 'remote', entityName, instance})
            )
        ];

        this.gridModel = this.createGridModel();
        this.detailModel = new DifferDetailModel(this);
        this.reviewModel = new DifferReviewModel(this);
        this.snapshotChooserModel = new FileChooserModel({
            accept: '.json',
            maxFiles: 1,
            onFileAccepted: ([file]) => this.addSnapshotFromFileAsync(file)
        });

        this.addReaction(
            {
                track: () => this.readyEnvs.map(it => [it.id, it.name]),
                run: () => this.gridModel.setColumns(this.createColumns()),
                equals: 'structural'
            },
            {
                // Wait for every environment to answer, so the default does not depend on which
                // answers first.
                track: () => [this.readyEnvs, this.envs.every(it => it.status != null)] as const,
                run: ([, allAnswered]) => {
                    if (allAnswered) this.syncDirection();
                }
            },
            {
                // An environment is never both the source and a target.
                track: () => this.sourceId,
                run: sourceId => {
                    if (includes(this.targetIds, sourceId)) {
                        this.targetIds = without(this.targetIds, sourceId);
                    }
                }
            },
            {
                // The direction decides which rows can be staged, shown by each row's button.
                track: () => [this.rows, this.operations, this.sourceId, this.targetIds],
                run: () => this.loadGrid()
            },
            {
                // Each time data arrives, including the reload of one environment.
                track: () => this.rows,
                run: () => this.pruneChanges()
            },
            {
                track: () => this.emptyText,
                run: emptyText => (this.gridModel.emptyText = emptyText),
                fireImmediately: true
            },
            {
                track: () => [this.shownStatuses, this.textFilter] as const,
                run: ([statuses, textFilter]) =>
                    this.gridModel.store.setFilter(
                        compact([{field: 'status', op: '=', value: statuses ?? []}, textFilter])
                    ),
                fireImmediately: true
            }
        );

        // Created by the admin tab that opens it, not by a component, so not loaded on mount.
        this.loadAsync();
    }

    override async doLoadAsync(loadSpec: LoadSpec) {
        if (loadSpec.isAutoRefresh) return;
        await Promise.all([
            ...this.envs.map(it => it.loadAsync(loadSpec)),
            this.loadSoftConfigAsync()
        ]);
    }

    getEnv(id: string): DifferEnvModel {
        return this.envs.find(it => it.id === id);
    }

    //------------------------
    // Environments
    //------------------------
    /** Add another running environment by its root URL, and load it. */
    @action
    addRemoteEnv(instance: DifferInstance) {
        const env = new DifferEnvModel({kind: 'remote', entityName: this.entityName, instance});
        if (this.getEnv(env.id)) {
            XH.safeDestroy(env);
            XH.toast({message: 'That environment is already listed.', intent: 'warning'});
            return;
        }
        this.envs = [...this.envs, env];
        env.loadAsync();
    }

    /** Add a read-only environment from records exported earlier, or from another environment. */
    @action
    addSnapshotEnv(text: string) {
        const {entityName} = this,
            snapshot = parseDifferSnapshot(text, entityName, XH.appCode);
        this.envs = [...this.envs, new DifferEnvModel({kind: 'snapshot', entityName, snapshot})];
    }

    async addSnapshotFromClipboardAsync() {
        await this.addSnapshotFromAsync(() => window.navigator.clipboard.readText());
    }

    async addSnapshotFromFileAsync(file: File) {
        const added = await this.addSnapshotFromAsync(() => file.text());
        if (added) this.isSnapshotChooserOpen = false;
        this.snapshotChooserModel.clear();
    }

    @action
    removeEnv(env: DifferEnvModel) {
        this.envs = without(this.envs, env);
        this.changes = reject(this.changes, it => it.sourceId === env.id || it.targetId === env.id);
        XH.safeDestroy(env);
    }

    //------------------------
    // Filtering
    //------------------------
    /** Show or hide the rows of a status. */
    @action
    toggleShownStatus(status: DifferStatus) {
        this.shownStatuses = xor(this.shownStatuses, [status]);
    }

    //------------------------
    // Staging
    //------------------------
    /**
     * Stage changes that copy the given rows from one environment to others. Replaces any change
     * already staged for the same row and target.
     *
     * @param includeDeletes - true to stage a delete where the source lacks a record that a target
     *      holds. Pass false for a bulk action, where the user did not choose each row.
     * @returns the number of changes staged.
     */
    @action
    stage(
        rowIds: string[],
        {
            sourceId = this.sourceId,
            includeDeletes = true
        }: {sourceId?: string; includeDeletes?: boolean} = {}
    ): number {
        const staged: DifferChange[] = [];

        rowIds.forEach(rowId => {
            without(this.targetIds, sourceId).forEach(targetId => {
                const copy = {rowId, sourceId, targetId},
                    op = resolveDifferOperation(copy, this.rowsById[rowId], this.spec);
                if (op && (includeDeletes || op.type !== 'delete')) {
                    staged.push({...copy, type: op.type});
                }
            });
        });

        const isReplaced = (it: DifferChange) =>
            staged.some(s => s.rowId === it.rowId && s.targetId === it.targetId);
        this.changes = [...reject(this.changes, isReplaced), ...staged];
        return staged.length;
    }

    /** True if staging the row would change any of the current targets. */
    canStageRow(rowId: string): boolean {
        const {sourceId, spec} = this,
            row = this.rowsById[rowId];
        return without(this.targetIds, sourceId).some(
            targetId => !!resolveDifferOperation({rowId, sourceId, targetId}, row, spec)
        );
    }

    /** Stage the given rows from the current source to the current targets, and report on it. */
    stageRows(rowIds: string[], opts: {sourceId?: string; includeDeletes?: boolean} = {}) {
        // Staged cells and the staged count show a success. Explain a click that did nothing.
        if (!this.stage(rowIds, opts)) {
            XH.toast({
                message:
                    'Nothing to stage - the targets already match, or the records are protected.',
                intent: 'warning',
                icon: Icon.stack()
            });
        }
    }

    /** Stage every shown row that differs. Never stages a delete. */
    stageAllDifferences() {
        const rowIds = this.gridModel.store.records
            .filter(it => DIFFERENCE_STATUSES.includes(it.data.status as DifferStatus))
            .map(it => it.id as string);
        this.stageRows(rowIds, {includeDeletes: false});
    }

    @action
    unstage(rowIds: string[]) {
        this.changes = reject(this.changes, it => rowIds.includes(it.rowId));
    }

    @action
    removeChange({rowId, targetId}: DifferCopy) {
        this.changes = reject(this.changes, {rowId, targetId});
    }

    @action
    clearChanges() {
        this.changes = [];
    }

    //------------------------
    // Environment-specific records
    //------------------------
    /** Mark or unmark rows as holding values that are meant to differ in each environment. */
    async setEnvSpecificAsync(rowIds: string[], isEnvSpecific: boolean) {
        const {entityName} = this;
        try {
            await this.runner()
                .linkTo(this.loadObserver)
                .span('setEnvSpecific')
                .run(async ctx => {
                    const record = await this.fetchSoftConfigRecordAsync(),
                        conf: DifferSoftConfig = JSON.parse(record.value),
                        current = conf.envSpecific?.[entityName] ?? [],
                        ids = isEnvSpecific
                            ? uniq([...current, ...rowIds])
                            : without(current, ...rowIds);

                    conf.envSpecific = {...conf.envSpecific, [entityName]: ids.sort()};
                    await XH.putJson(
                        {
                            url: 'rest/configAdmin',
                            body: {data: {id: record.id, value: JSON.stringify(conf, null, 2)}}
                        },
                        ctx
                    );
                    this.setEnvSpecificIds(ids);
                });
        } catch (e) {
            XH.handleException(e, {message: 'Failed to update environment-specific records.'});
        }
    }

    //------------------------
    // Implementation
    //------------------------
    /** Returns true if the text was a snapshot, and was added. */
    private async addSnapshotFromAsync(readTextAsync: () => Promise<string>): Promise<boolean> {
        try {
            this.addSnapshotEnv(await readTextAsync());
            return true;
        } catch (e) {
            XH.handleException(e, {title: 'Unable to read snapshot', logOnServer: false});
            return false;
        }
    }

    private get stageLabel(): string {
        const {sourceEnv} = this;
        return sourceEnv ? `Stage from ${sourceEnv.name}` : 'Stage';
    }

    /** Other environments of this app, as listed in the `xhAppInstances` config. */
    private get configuredInstances(): DifferInstance[] {
        return parseDifferInstances(XH.getConf('xhAppInstances', [])).filter(
            it => new URL(it.url).origin !== window.location.origin
        );
    }

    private createGridModel(): GridModel {
        return new GridModel({
            selModel: 'multiple',
            groupBy: 'status',
            groupSortFn: (a: DifferStatus, b: DifferStatus) =>
                STATUS_ORDER.indexOf(a) - STATUS_ORDER.indexOf(b),
            groupRowRenderer: ({value}) => STATUS_LABELS[value],
            sortBy: this.spec.matchFields[0],
            showHover: true,
            enableExport: true,
            store: {
                fields: [
                    {name: 'status', type: 'string'},
                    {name: 'isEnvSpecific', type: 'bool'},
                    {name: 'cells', type: 'auto'},
                    {name: 'variants', type: 'auto'},
                    {name: 'staged', type: 'auto'},
                    {name: 'canStage', type: 'bool'},
                    {name: 'searchText', type: 'string'}
                ]
            },
            columns: this.createColumns(),
            contextMenu: () => [
                this.stageAction,
                this.stageFromAction,
                this.unstageAction,
                '-',
                this.markEnvSpecificAction,
                this.unmarkEnvSpecificAction,
                '-',
                ...GridModel.defaults.contextMenu
            ]
        });
    }

    private createColumns(): ColumnSpec[] {
        return [
            {field: 'status', hidden: true, excludeFromExport: true},
            ...this.columnFields.map(it => ({
                ...(isString(it) ? {field: it} : it),
                autosizeMaxWidth: 300
            })),
            {
                ...actionCol,
                width: calcActionColWidth(1),
                actions: [this.stageRowAction, this.unstageRowAction]
            },
            ...this.readyEnvs.map(env => createEnvColumn(env, this))
        ];
    }

    private loadGrid() {
        const opsByRowId = groupBy(this.operations, 'rowId');
        this.gridModel.loadData(
            this.rows.map(row => ({
                ...row,
                staged: keyBy(opsByRowId[row.id], 'targetId'),
                canStage: this.canStageRow(row.id),
                // Lets the user search on the values held in any environment.
                searchText: Object.values(row.cells)
                    .map(cell => formatCellValue(cell, this.spec))
                    .join(' ')
            }))
        );
    }

    /**
     * Drop staged changes that no longer change anything, such as those just applied. Keeps a
     * change whose source or target did not load, as nothing is known about it until it does.
     */
    @action
    private pruneChanges() {
        const live = this.operations,
            isReady = (id: string) => !!this.getEnv(id)?.isReady;
        this.changes = this.changes.filter(
            it =>
                !isReady(it.sourceId) ||
                !isReady(it.targetId) ||
                live.some(op => op.rowId === it.rowId && op.targetId === it.targetId)
        );
    }

    /** Keep the source and targets pointed at environments that can fill those roles. */
    @action
    private syncDirection() {
        const {readyEnvs, localEnv} = this,
            readyIds = readyEnvs.map(it => it.id),
            writableIds = readyEnvs.filter(it => it.canWrite).map(it => it.id);

        // Default to pulling from the first other environment into this one.
        if (!readyIds.includes(this.sourceId)) {
            this.sourceId = readyEnvs.find(it => it !== localEnv)?.id ?? null;
        }

        const targetIds = intersection(this.targetIds, writableIds);
        if (isEmpty(targetIds) && localEnv.canWrite && this.sourceId !== localEnv.id) {
            targetIds.push(localEnv.id);
        }
        if (!isEmpty(xor(targetIds, this.targetIds))) this.targetIds = targetIds;
    }

    private async loadSoftConfigAsync() {
        try {
            const record = await this.fetchSoftConfigRecordAsync(),
                conf: DifferSoftConfig = record ? JSON.parse(record.value) : null;
            this.setEnvSpecificIds(conf?.envSpecific?.[this.entityName] ?? [], !!record);
        } catch (e) {
            this.logWarn(`Failed to load ${SOFT_CONFIG}`, e);
        }
    }

    /** The stored `xhDifferConfig` record, or null from a server too old to define it. */
    private async fetchSoftConfigRecordAsync(): Promise<PlainObject> {
        const {data} = await XH.fetchJson({url: 'configDiffAdmin/configs'});
        return data.find(it => it.name === SOFT_CONFIG) ?? null;
    }

    @action
    private setEnvSpecificIds(ids: string[], supportsEnvSpecific: boolean = true) {
        if (!isEqual(ids, this.envSpecificIds)) this.envSpecificIds = ids;
        this.supportsEnvSpecific = supportsEnvSpecific;
    }

    //------------------------
    // Actions
    //------------------------
    private stageAction: RecordActionSpec = {
        icon: Icon.stack(),
        recordsRequired: true,
        displayFn: () => ({
            text: this.stageLabel,
            disabled: !this.sourceEnv || isEmpty(this.targetEnvs)
        }),
        actionFn: ({selectedRecords}) => this.stageRows(toRowIds(selectedRecords))
    };

    // The button on each row: stage it, or unstage it once staged.
    private stageRowAction: RecordActionSpec = {
        icon: Icon.stack(),
        displayFn: ({record}) => ({
            tooltip: this.stageLabel,
            hidden: !isEmpty(record.data.staged),
            disabled: !record.data.canStage
        }),
        actionFn: ({record}) => this.stageRows([record.id as string])
    };

    private unstageRowAction: RecordActionSpec = {
        icon: Icon.undo(),
        intent: 'primary',
        tooltip: 'Unstage',
        displayFn: ({record}) => ({hidden: isEmpty(record.data.staged)}),
        actionFn: ({record}) => this.unstage([record.id as string])
    };

    private stageFromAction: RecordActionSpec = {
        text: 'Stage from',
        icon: Icon.arrowRight(),
        recordsRequired: true,
        displayFn: ({selectedRecords}) => ({
            disabled: isEmpty(this.targetEnvs),
            items: this.readyEnvs.map(env => ({
                text: env.name,
                actionFn: () => this.stageRows(toRowIds(selectedRecords), {sourceId: env.id})
            }))
        })
    };

    private unstageAction: RecordActionSpec = {
        text: 'Unstage',
        icon: Icon.undo(),
        recordsRequired: true,
        displayFn: ({selectedRecords}) => ({
            disabled: !selectedRecords?.some(it => !isEmpty(it.data.staged))
        }),
        actionFn: ({selectedRecords}) => this.unstage(toRowIds(selectedRecords))
    };

    private markEnvSpecificAction = this.createEnvSpecificAction(true);
    private unmarkEnvSpecificAction = this.createEnvSpecificAction(false);

    /** Action that marks, or unmarks, the selected rows as specific to each environment. */
    private createEnvSpecificAction(isEnvSpecific: boolean): RecordActionSpec {
        return {
            text: `${isEnvSpecific ? 'Mark' : 'Unmark'} as environment-specific`,
            icon: Icon.pin({prefix: isEnvSpecific ? 'far' : 'fal'}),
            recordsRequired: true,
            displayFn: ({selectedRecords}) => ({
                hidden: !this.canMarkEnvSpecific,
                disabled: !selectedRecords?.some(it => it.data.isEnvSpecific !== isEnvSpecific)
            }),
            actionFn: ({selectedRecords}) =>
                this.setEnvSpecificAsync(toRowIds(selectedRecords), isEnvSpecific)
        };
    }
}

//------------------------
// Implementation
//------------------------
/** Statuses that call for action, vs. rows that match or differ as expected. */
const DIFFERENCE_STATUSES: DifferStatus[] = ['missing', 'value', 'details'];

function toRowIds(records: StoreRecord[]): string[] {
    return records.map(it => it.id as string);
}
