/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject, Some} from '@xh/hoist/core';
import {throwIf} from '@xh/hoist/utils/js';
import {castArray, isArray, isFunction, isString} from 'lodash';
import type {AggregationContext} from '../AggregationContext';
import {Aggregator} from '../Aggregator';
import type {RowUpdate} from '../../row/RowUpdate';
import type {ViewLeafRow, ViewRow} from '../../ViewRow';

/**
 * What orders the leaves of a {@link MaxByAggregator} or {@link MinByAggregator}: the name of a
 * field, several names in priority order, or a function of a leaf's source record data returning
 * a sort value - or an array of them, compared in turn.
 */
export type ChooseBySpec = Some<string> | ((data: PlainObject) => unknown);

export interface ChooseByOptions {
    /**
     * True to return null when more than one leaf holds the winning sort value. By default one of
     * them is chosen, and which is unspecified.
     */
    nullOnTie?: boolean;

    /**
     * Names of the fields read by a `by` function, other than the aggregated field itself.
     * Required with a function, and ignored otherwise.
     */
    dependsOn?: string[];
}

/** The leaves a row chose among. Null on a row with no leaf to choose. */
interface ChooseByState {
    /** Value of the chosen leaf. */
    value: unknown;
    /** Winning sort value. */
    order: unknown;
    /** Number of leaves holding the winning sort value. */
    count: number;
}

/**
 * Base of {@link MaxByAggregator} and {@link MinByAggregator}: the value of one leaf, chosen by a
 * sort value read from its source record. Composes from direct children through each child's
 * choice, held as aggregator state.
 * @internal
 */
export abstract class ChooseByAggregator extends Aggregator {
    readonly by: ChooseBySpec;
    readonly nullOnTie: boolean;
    private readonly _dependsOn: string[];
    private readonly orderFn: (data: PlainObject) => unknown;

    /** 1 to choose the greatest sort value, -1 to choose the least. */
    protected abstract get direction(): number;

    constructor(by: ChooseBySpec, {nullOnTie = false, dependsOn}: ChooseByOptions = {}) {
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
        this.nullOnTie = nullOnTie;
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

        // 2) The leaf now ties the choice. With several leaves tied any may be chosen, so take
        //    this one if it could have been the choice before.
        if (cmp === 0) {
            if (!prevTied) return this.publish({...state, count: state.count + 1}, context);
            if (!Object.is(prev.value, state.value)) return currAgg;
            return this.publish({...state, value: next.value}, context);
        }

        // 3) The leaf no longer ties the choice. The choice stands if it was another leaf - else
        //    choose again.
        if (prevTied) {
            if (state.count === 1 || Object.is(prev.value, state.value)) {
                return super.replace(rows, currAgg, update, context);
            }
            return this.publish({...state, count: state.count - 1}, context);
        }

        // 4) The leaf was not the choice, and still is not.
        return currAgg;
    }

    //------------------
    // Implementation
    //------------------
    // A leaf's value and sort value - null if it has no value, or any part of its sort value is
    // null.
    private pickFrom(data: PlainObject, fieldName: string): ChooseByState {
        const value = data[fieldName];
        if (value == null) return null;
        const order = this.orderFn(data);
        if (order == null || (isArray(order) && order.some(it => it == null))) return null;
        return {value, order, count: 1};
    }

    private publish(state: ChooseByState, context: AggregationContext): unknown {
        context.setAggState(state);
        if (!state || (this.nullOnTie && state.count > 1)) return null;
        return state.value;
    }

    // Positive if sort value `a` is preferred to `b`, negative if `b` is, and 0 on a tie.
    private compare(a: unknown, b: unknown): number {
        return this.direction * compareOrders(a, b);
    }
}

function compareOrders(a: any, b: any): number {
    if (isArray(a) && isArray(b)) {
        for (let i = 0; i < a.length; i++) {
            const cmp = compareOrders(a[i], b[i]);
            if (cmp) return cmp;
        }
        return 0;
    }
    return a > b ? 1 : a < b ? -1 : 0;
}
