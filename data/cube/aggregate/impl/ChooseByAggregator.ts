/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject, Some} from '@xh/hoist/core';
import {throwIf} from '@xh/hoist/utils/js';
import {castArray, isArray, isEqual, isFunction, isString} from 'lodash';
import type {AggregationContext} from '../AggregationContext';
import {Aggregator} from '../Aggregator';
import type {RowUpdate} from '../../row/RowUpdate';
import type {ViewLeafRow, ViewRow} from '../../ViewRow';

/**
 * What orders the leaves of a {@link MaxByAggregator} or {@link MinByAggregator}: the name of a
 * field, several names in priority order, or a function of a leaf's source record data returning
 * a sort value - or an array of them, compared in turn. A null sort value skips the leaf.
 */
export type ChooseBySpec = Some<string> | ((data: PlainObject) => unknown);

export interface ChooseByOptions {
    /**
     * Names of the fields read by a `by` function, other than the aggregated field itself.
     * Required with a function, and ignored otherwise.
     */
    dependsOn?: string[];
}

/** The leaves a row chose among. Null on a row with no leaf to choose. */
interface ChooseByState {
    /** Value of one leaf holding the winning sort value - the row's value if `agree`. */
    value: unknown;
    /** Winning sort value. */
    order: unknown;
    /** Number of leaves holding the winning sort value. */
    count: number;
    /** True if every leaf holding the winning sort value has the same value. */
    agree: boolean;
}

/**
 * Base of {@link MaxByAggregator} and {@link MinByAggregator}: the value of the leaf chosen by a
 * sort value read from its source record, or null if leaves tied for that sort value disagree on
 * the value. Composes from direct children through each child's choice, held as aggregator state.
 * @internal
 */
export abstract class ChooseByAggregator extends Aggregator {
    readonly by: ChooseBySpec;
    private readonly _dependsOn: string[];
    private readonly orderFn: (data: PlainObject) => unknown;

    /** 1 to choose the greatest sort value, -1 to choose the least. */
    protected abstract get direction(): number;

    constructor(by: ChooseBySpec, {dependsOn}: ChooseByOptions = {}) {
        super();
        const name = this.constructor.name;
        if (isFunction(by)) {
            throwIf(!dependsOn, `${name} requires 'dependsOn' when 'by' is a function.`);
            this.orderFn = by;
            this._dependsOn = dependsOn;
        } else {
            const fields = castArray(by);
            throwIf(
                !fields.length || !fields.every(it => it && isString(it)),
                `${name} requires 'by' - a field name, an array of them, or a function.`
            );
            this.orderFn =
                fields.length === 1 ? data => data[fields[0]] : data => fields.map(f => data[f]);
            this._dependsOn = fields;
        }
        this.by = by;
    }

    override get dependsOn() {
        return this._dependsOn;
    }

    override aggregate(rows: ViewRow[], fieldName: string, context: AggregationContext) {
        let best: ChooseByState = null;
        for (const row of rows) {
            const pick = row.isLeaf
                ? this.pickFrom((row as ViewLeafRow).cubeRecord.data, fieldName)
                : context.getAggState<ChooseByState>(row);
            if (!pick) continue;

            const cmp = best ? this.compare(pick.order, best.order) : 1;
            if (cmp > 0) {
                best = row.isLeaf ? pick : {...pick};
            } else if (cmp === 0) {
                best.count += pick.count;
                best.agree &&= pick.agree && isEqual(pick.value, best.value);
            }
        }
        return this.publish(best, context);
    }

    override replace(
        rows: ViewRow[],
        currAgg: any,
        update: RowUpdate,
        context: AggregationContext
    ) {
        const state = context.getAggState<ChooseByState>(),
            {leafOldData, leafNewData, field} = update,
            prev = this.pickFrom(leafOldData, field.name),
            next = this.pickFrom(leafNewData, field.name),
            prevTied = prev && state && this.compare(prev.order, state.order) === 0,
            cmp = !next ? -1 : state ? this.compare(next.order, state.order) : 1;

        // 1) The leaf now beats every other - it is the choice.
        if (cmp > 0) return this.publish(next, context);

        // 2) The leaf now ties the winning sort value.
        if (cmp === 0) {
            if (!prevTied) {
                const agree = state.agree && isEqual(next.value, state.value);
                return this.publish({...state, count: state.count + 1, agree}, context);
            }
            if (isEqual(prev.value, next.value)) return currAgg;
            if (state.count === 1) return this.publish(next, context);
            // Leaves that agreed now disagree. Leaves that disagreed might now agree - rescan.
            if (state.agree) return this.publish({...state, agree: false}, context);
            return super.replace(rows, currAgg, update, context);
        }

        // 3) The leaf no longer ties the winning sort value. Rescan if it was the only one, or if
        //    the leaves left might now agree.
        if (prevTied) {
            if (state.count === 1 || !state.agree) {
                return super.replace(rows, currAgg, update, context);
            }
            return this.publish({...state, count: state.count - 1}, context);
        }

        // 4) The leaf did not tie the winning sort value, and still does not.
        return currAgg;
    }

    //------------------
    // Implementation
    //------------------
    // A leaf's value and sort value - null if it has no value, or no sort value. A sort value
    // that is an array needs its first part - a null in a later part only loses ties.
    private pickFrom(data: PlainObject, fieldName: string): ChooseByState {
        const value = data[fieldName];
        if (value == null) return null;
        const order = this.orderFn(data);
        if (order == null || (isArray(order) && order[0] == null)) return null;
        return {value, order, count: 1, agree: true};
    }

    private publish(state: ChooseByState, context: AggregationContext): unknown {
        context.setAggState(state);
        return state?.agree ? state.value : null;
    }

    // Positive if sort value `a` is preferred to `b`, negative if `b` is, and 0 on a tie. Parts of
    // an array are compared in turn, and a null part loses to any other in either direction.
    private compare(a: unknown, b: unknown): number {
        if (!isArray(a) || !isArray(b)) return this.direction * compareValues(a, b);
        for (let i = 0; i < a.length; i++) {
            const x = a[i],
                y = b[i];
            if (x == null || y == null) {
                if (x == null && y == null) continue;
                return x == null ? -1 : 1;
            }
            const cmp = compareValues(x, y);
            if (cmp) return this.direction * cmp;
        }
        return 0;
    }
}

function compareValues(a: any, b: any): number {
    return a > b ? 1 : a < b ? -1 : 0;
}
