/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {groupBy, isEmpty, map, reject, startCase} from 'lodash';

import {chip} from '@xh/hoist/cmp/chip';
import {GridModel} from '@xh/hoist/cmp/grid';
import {fragment} from '@xh/hoist/cmp/layout';
import type {CallContext, Intent} from '@xh/hoist/core';
import {HoistModel, managed, TaskObserver, XH} from '@xh/hoist/core';
import {actionCol, calcActionColWidth} from '@xh/hoist/desktop/cmp/grid';
import {Icon} from '@xh/hoist/icon';
import {action, bindable, computed} from '@xh/hoist/mobx';
import {pluralize} from '@xh/hoist/utils/js';

import {formatCellValue} from './DifferColumns';
import type {DifferEnvModel} from './DifferEnvModel';
import type {DifferModel} from './DifferModel';
import {getDifferRowLabel, hasDifferTargetChanged} from './DifferUtils';
import type {DifferCell, DifferOperation, DifferRow} from './Types';

/**
 * Review of the changes staged in the differ, and their application to the target environments.
 *
 * @internal
 */
export class DifferReviewModel extends HoistModel {
    override xhImpl = true;

    readonly parent: DifferModel;

    @managed
    readonly gridModel: GridModel;

    @managed
    readonly applyTask = TaskObserver.trackLast({message: 'Applying changes...'});

    @bindable accessor isOpen: boolean = false;

    /** Environments that the staged changes write to. */
    @computed
    get targetEnvs(): DifferEnvModel[] {
        const {parent} = this,
            targetIds = new Set(parent.operations.map(it => it.targetId));
        return parent.envs.filter(it => targetIds.has(it.id));
    }

    get deleteCount(): number {
        return this.parent.operations.filter(it => it.type === 'delete').length;
    }

    constructor(parent: DifferModel) {
        super();
        this.parent = parent;
        this.gridModel = this.createGridModel();

        this.addReaction({
            track: () => parent.operations,
            run: () => this.loadGrid(),
            fireImmediately: true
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

    /**
     * Apply the staged changes to their target environments, one environment at a time. Each
     * environment applies its changes in one transaction. Stops before writing anything if a
     * target record has changed since it was loaded.
     */
    async applyAsync() {
        const {parent, applyTask} = this,
            // Resolve once, so what is verified and written is what the user reviewed - even if
            // a reload lands while they confirm.
            {operations, rowsById} = parent;
        if (applyTask.isPending || parent.loadObserver.isPending || isEmpty(operations)) return;
        if (!(await this.confirmProductionAsync())) return;

        try {
            const failures = await this.runner()
                .linkTo(applyTask)
                .span('apply')
                .run(async ctx => {
                    await this.verifyTargetsAsync(operations, rowsById, ctx);
                    return this.applyToTargetsAsync(operations, ctx);
                });

            const failedIds = failures.map(it => it.env.id),
                applied = reject(operations, it => failedIds.includes(it.targetId));
            this.trackApplied(applied, rowsById);
            await this.reloadAsync(applied);

            if (isEmpty(failures)) {
                this.close();
                XH.successToast(`Applied ${pluralize('change', applied.length, true)}.`);
            } else {
                // One dialog for all failures - a second would replace the first.
                XH.handleException(failures[0].error, {
                    message: `Failed to apply changes to ${map(failures, 'env.name').join(', ')}. Those changes are still staged. Check the latest data before you apply them again.`
                });
            }
        } catch (e) {
            XH.handleException(e);
            await parent.loadAsync();
        }
    }

    //------------------------
    // Implementation
    //------------------------
    private createGridModel(): GridModel {
        const {parent} = this;
        return new GridModel({
            // By id - two environments can share a name.
            groupBy: 'targetId',
            sortBy: 'record',
            selModel: 'disabled',
            showHover: true,
            emptyText: 'No changes staged.',
            store: {
                fields: [
                    {name: 'operation', type: 'auto'},
                    {name: 'isProduction', type: 'bool'}
                ]
            },
            groupRowRenderer: ({node}) => {
                const {target, isProduction} = node.allLeafChildren[0]?.data?.data ?? {};
                return isProduction
                    ? fragment(target, chip({children: 'Production', intent: 'danger'}))
                    : target;
            },
            columns: [
                {
                    ...actionCol,
                    width: calcActionColWidth(1),
                    actions: [
                        {
                            icon: Icon.undo(),
                            tooltip: 'Unstage this change',
                            actionFn: ({record}) => parent.removeChange(record.data.operation)
                        }
                    ]
                },
                {field: {name: 'targetId', type: 'string'}, hidden: true},
                {field: {name: 'target', type: 'string'}, hidden: true},
                {
                    field: {name: 'record', type: 'string'},
                    headerName: startCase(parent.displayName)
                },
                {
                    field: {name: 'type', type: 'string'},
                    headerName: 'Change',
                    width: 90,
                    renderer: type =>
                        chip({children: startCase(type), minimal: true, intent: TYPE_INTENTS[type]})
                },
                {field: {name: 'source', type: 'string'}, headerName: 'From', width: 130},
                {field: {name: 'fields', type: 'string'}, width: 170},
                {field: {name: 'currentValue', type: 'string'}, headerName: 'Current', flex: 1},
                {field: {name: 'newValue', type: 'string'}, headerName: 'New', flex: 1}
            ]
        });
    }

    private loadGrid() {
        const {parent} = this,
            {rowsById} = parent;

        this.gridModel.loadData(
            parent.operations.map(operation => {
                const {rowId, type, sourceId, targetId, fields} = operation,
                    {cells} = rowsById[rowId],
                    target = parent.getEnv(targetId);
                return {
                    id: `${rowId}|${targetId}`,
                    operation,
                    targetId,
                    target: target.name,
                    isProduction: target.isProduction,
                    record: getDifferRowLabel(rowsById[rowId], parent.spec),
                    type,
                    source: parent.getEnv(sourceId).name,
                    fields: type === 'update' ? fields.join(', ') : 'All',
                    currentValue: this.describeCell(cells[targetId], operation),
                    newValue: type === 'delete' ? '' : this.describeCell(cells[sourceId], operation)
                };
            })
        );
    }

    /**
     * Text for one side of an operation - the primary value when that changes, else the fields
     * that do, such as a note.
     */
    private describeCell(cell: DifferCell, {type, fields}: DifferOperation): string {
        const {spec} = this.parent;
        if (!cell) return '';
        if (type !== 'update' || fields.includes(spec.valueField)) {
            return formatCellValue(cell, spec);
        }
        return fields.map(it => `${it}: ${cell.data[it] ?? ''}`).join(' | ');
    }

    /** Require the user to type the environment name before a write to production. */
    private async confirmProductionAsync(): Promise<boolean> {
        const prodEnvs = this.targetEnvs.filter(it => it.isProduction);
        if (isEmpty(prodEnvs)) return true;

        const count = this.parent.operations.filter(it =>
            prodEnvs.some(env => env.id === it.targetId)
        ).length;
        return XH.confirm({
            title: 'Apply changes to Production?',
            icon: Icon.warning(),
            message: `${pluralize('change', count, true)} will be written to a production environment. Running apps pick up config changes right away.`,
            extraConfirmText: 'Production',
            confirmProps: {text: 'Apply', intent: 'danger'}
        });
    }

    /** Throw if any target record has changed since it was loaded. */
    private async verifyTargetsAsync(
        operations: DifferOperation[],
        rowsById: Record<string, DifferRow>,
        ctx: CallContext
    ) {
        const {parent} = this,
            {spec} = parent,
            opsByTargetId = groupBy(operations, 'targetId');

        const stale = await Promise.all(
            map(opsByTargetId, async (ops, targetId) => {
                const env = parent.getEnv(targetId),
                    current = await env.fetchRecordsAsync(ctx);
                return ops
                    .filter(op => hasDifferTargetChanged(op, rowsById[op.rowId], current, spec))
                    .map(op => `${getDifferRowLabel(rowsById[op.rowId], spec)} (${env.name})`);
            })
        );

        const staleLabels = stale.flat();
        if (!isEmpty(staleLabels)) {
            throw XH.exception({
                name: 'Records Changed',
                message: `These records changed after they were loaded: ${staleLabels.join(', ')}. No changes were applied. The latest data has been loaded for you to review.`,
                isRoutine: true
            });
        }
    }

    /** Returns the environments that failed, each with its error. */
    private async applyToTargetsAsync(
        operations: DifferOperation[],
        ctx: CallContext
    ): Promise<Array<{env: DifferEnvModel; error: unknown}>> {
        const failures = [];
        for (const [targetId, ops] of Object.entries(groupBy(operations, 'targetId'))) {
            const env = this.parent.getEnv(targetId);
            try {
                await env.applyAsync(ops, ctx);
            } catch (error) {
                failures.push({env, error});
            }
        }
        return failures;
    }

    /** Record the changes that were written, for audit. */
    private trackApplied(applied: DifferOperation[], rowsById: Record<string, DifferRow>) {
        if (isEmpty(applied)) return;

        const {parent} = this,
            {spec, displayName} = parent;
        XH.track({
            category: 'Audit',
            message: `Synced ${pluralize(displayName, applied.length, true)} across environments`,
            data: {
                operations: applied.map(({rowId, type, sourceId, targetId}) => ({
                    record: getDifferRowLabel(rowsById[rowId], spec),
                    type,
                    from: parent.getEnv(sourceId).name,
                    to: parent.getEnv(targetId).name
                }))
            }
        });
    }

    /** Reload after a write, including the admin tab that opened the differ. */
    private async reloadAsync(applied: DifferOperation[]) {
        const {parent} = this,
            wroteLocal = applied.some(it => it.targetId === parent.localEnv.id);
        await parent.loadAsync();
        if (wroteLocal) parent.parentModel.gridModel.loadAsync();
    }
}

const TYPE_INTENTS: Record<DifferOperation['type'], Intent> = {
    create: 'success',
    update: 'primary',
    delete: 'danger'
};
