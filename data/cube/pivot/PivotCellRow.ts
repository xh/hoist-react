/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

import type {PlainObject} from '@xh/hoist/core';
import {isEmpty} from 'lodash';
import type {CubeField} from '../CubeField';
import type {PivotPath} from './PivotPath';
import type {View} from '../View';
import type {BaseRow} from '../row/BaseRow';
import {ParentRow} from '../row/ParentRow';

/**
 * Row for one `(group node, pivot path)` cell of a pivoted {@link View} - see `PivotCells`.
 *
 * A real row in the aggregation network, so aggregators and incremental updates work unmodified,
 * but never part of the visible tree or a Store - its values are copied onto its owner row. Not an
 * {@link AggregateRow}, so `omitFn` / `lockFn` never see it. Internal.
 */
export class PivotCellRow extends ParentRow {
    // Rebound on every reuse from `_rowCache` - the id pins what they name, not which object. Any
    // state added here must be in the id, derived from `children`, or reassigned by `bindTo`.
    /** Group row this cell's value is projected onto. */
    ownerRow: BaseRow;
    path: PivotPath;

    /** Cell field names last projected onto `ownerRow`, nulled by a generation that drops them. */
    projectedCellNames: string[] = null;

    get dimOrBucketName(): string {
        return this.path.dimension?.name;
    }

    get dimOrBucketVal(): any {
        return this.path.value;
    }

    // A cell is grouped by its owner row's dimensions and the pivot dimensions along its path.
    override get appliedDimNames(): Set<string> {
        const ret = new Set((this.ownerRow as ParentRow).appliedDimNames),
            {dimensions} = this.view.query.pivot;
        for (let i = 0; i < this.path.depth; i++) ret.add(dimensions[i].name);
        return ret;
    }

    // The owner's values plus each pivot value down the path - null for an empty segment.
    override get appliedDims(): PlainObject {
        const ret = (this.ownerRow as ParentRow).appliedDims;
        for (let p = this.path; !p.isRoot; p = p.parent) ret[p.dimension.name] = p.value;
        return ret;
    }

    // Cells aggregate the measures alone.
    protected override get aggFields(): CubeField[] {
        return this.view._pivot.cellAggFields;
    }
    protected override get aggFieldNames(): Set<string> {
        return this.view._pivot.cellAggFieldNames;
    }
    protected override get canAggregateFnFields(): CubeField[] {
        return this.view._pivot.cellCanAggregateFnFields;
    }
    protected override get complexAggFields(): CubeField[] {
        return this.view._pivot.cellComplexAggFields;
    }
    protected override get derivedFields(): CubeField[] {
        return this.view._pivot.cellDerivedFields;
    }

    // A cell is grouped on both axes, so `canAggregateFn` must also pass for its owner row's
    // dimension - given the cell's applied dimensions on both axes.
    protected override evalCanAggregate(field: CubeField, dims: PlainObject): boolean {
        const owner = this.ownerRow as ParentRow;
        return (
            field.canAggregateFn(
                owner.dimOrBucketName,
                owner.dimOrBucketVal,
                dims,
                this.view._aggContext
            ) && super.evalCanAggregate(field, dims)
        );
    }

    // Parent links are assigned by PivotCells - children do not uniformly treat a cell as their
    // group-axis parent.
    protected override adoptChildren(children: BaseRow[]) {
        this.children = children;
    }

    /** Attach to this generation's owner and path, setting any dimension values its measures read. */
    bindTo(ownerRow: BaseRow, path: PivotPath) {
        this.ownerRow = ownerRow;
        this.path = path;

        const {cellDimNames} = this.view._pivot;
        if (isEmpty(cellDimNames)) return;
        const {data} = this,
            dims = this.appliedDims;
        let changed = false;
        cellDimNames.forEach(name => {
            const val = dims[name] ?? null;
            if (data[name] !== val) {
                data[name] = val;
                changed = true;
            }
        });
        // A reused cell can take new dimension values with unchanged aggregates.
        if (changed) this.recomputeDerived();
    }

    constructor(view: View, id: string, children: BaseRow[], ownerRow: BaseRow, path: PivotPath) {
        super(view, id);

        this.data = view._pivot.newCellRowData();
        this.bindTo(ownerRow, path);

        this.adoptChildren(children);
        this.initData(EMPTY_DIMS, null);
    }
}

/** Cells apply no dimension of their own; shared so each cell row does not allocate one. */
const EMPTY_DIMS: PlainObject = Object.freeze({});
