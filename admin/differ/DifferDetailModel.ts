/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {compact} from 'lodash';

import {JsonDiffModel} from '@xh/hoist/cmp/jsondiff';
import {HoistModel, managed} from '@xh/hoist/core';
import {computed} from '@xh/hoist/mobx';

import type {DifferModel} from './DifferModel';
import type {DifferRow} from './Types';

/**
 * Detail of the record selected in the differ - every compared field of that record in each
 * environment, with JSON values compared property by property.
 *
 * @internal
 */
export class DifferDetailModel extends HoistModel {
    override xhImpl = true;

    readonly parent: DifferModel;

    @managed
    readonly jsonDiffModel = new JsonDiffModel();

    /** The single selected row, or null if none or several are selected. */
    @computed
    get row(): DifferRow {
        const {gridModel, rows} = this.parent,
            {selectedRecord} = gridModel;
        return selectedRecord ? rows.find(it => it.id === selectedRecord.id) : null;
    }

    /** The values that identify the selected record, e.g. the name of a config. */
    get title(): string {
        const {row, parent} = this;
        return row ? compact(parent.spec.matchFields.map(it => row[it])).join(' | ') : null;
    }

    constructor(parent: DifferModel) {
        super();
        this.parent = parent;

        this.addReaction({
            track: () => [this.row, parent.readyEnvs] as const,
            run: ([row, envs]) => {
                this.jsonDiffModel.sources = row
                    ? envs.map(env => ({label: env.name, value: row.cells[env.id]?.data}))
                    : [];
            }
        });
    }
}
