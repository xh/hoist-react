/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import {forOwn, isEmpty, isEqual, max, mean, min, sum} from 'lodash';
import type {RowUpdate} from '../row/RowUpdate';
import type {ViewRow} from '../ViewRow';
import type {AggregationContext} from './AggregationContext';
import {Aggregator} from './Aggregator';

/** How {@link KeyedUniqueAggregator} combines the values of a row's keys. */
export type AcrossKeysToken = 'SUM' | 'AVG' | 'MIN' | 'MAX';

export interface KeyedUniqueAggregatorConfig {
    /** Fields that identify the key the value belongs to, such as `['fund']`. */
    keyFields: string[];
    /** How a row combines the values of several keys. Default none - such a row is null. */
    acrossKeys?: AcrossKeysToken;
    /**
     * True to also show a key's value on a row whose single key is not structural - its leaves
     * happen to share one key, though no grouping or filter fixes it. Default false.
     */
    useNonStructuralKey?: boolean;
}

/**
 * Rolls up a value that belongs to a coarser key than the leaves it sits on - such as a fund's NAV,
 * copied onto each of the fund's positions. Summing it would count each fund once per position.
 *
 * Each key takes the unique value of its leaves, or null if they disagree. Leaves with a null value
 * are skipped. Every group row, the root included, then follows one rule:
 * - A row shows its key's value if the key is structural: every key field is grouped at the row or
 *   above it, or pinned by the View's filter with an `=` clause on a single value. With
 *   `useNonStructuralKey`, so does any row whose leaves happen to share one key.
 * - Any other row combines its keys' values with `acrossKeys`, or shows null without it.
 *   A row with a null key value shows null.
 *
 * `useNonStructuralKey` matters only without `acrossKeys`, which gives a single key's
 * value either way. Key fields are read from each leaf's source record, so the query need not
 * include them. Create one per field: `new KeyedUniqueAggregator({keyFields: ['fund']})`.
 */
export class KeyedUniqueAggregator extends Aggregator {
    readonly keyFields: string[];
    readonly acrossKeys: AcrossKeysToken;
    readonly useNonStructuralKey: boolean;

    constructor({
        keyFields,
        acrossKeys = null,
        useNonStructuralKey = false
    }: KeyedUniqueAggregatorConfig) {
        super();
        this.keyFields = keyFields;
        this.acrossKeys = acrossKeys;
        this.useNonStructuralKey = useNonStructuralKey;
    }

    override get dependsOn() {
        return this.keyFields;
    }

    override get dependsOnFilter() {
        return true;
    }

    override aggregate(rows: ViewRow[], fieldName: string, context: AggregationContext) {
        const state: KeyTallies = {};
        let hasAllUpdates = true;
        for (const row of rows) {
            const childState = row.isLeaf ? null : context.getAggState<KeyTallies>(row);
            if (childState) {
                forOwn(childState, (tally, key) =>
                    forOwn(tally, ({value, count}) => {
                        addCount(state, key, value, count);
                    })
                );
            } else {
                if (!row.isLeaf) hasAllUpdates = false;
                this.forEachLeaf([row], leaf => {
                    this.countLeaf(state, leaf.cubeRecord.data, fieldName, 1);
                });
            }
        }

        // A child row without state may not pass its leaves' updates up, so counts here could go
        // stale. Hold no state in that case, so that `replace` re-aggregates in full.
        // Otherwise keep an equal state's identity, so an unchanged row does not ripple upward.
        const prevState = context.getAggState<KeyTallies>();
        context.setAggState(!hasAllUpdates ? null : isEqual(prevState, state) ? prevState : state);
        return this.combineKeys(state, context);
    }

    // Adjusts the counts for the changed leaf alone. When many leaves of a key take a new value
    // together, the key is null while old and new are mixed, and agrees again after the last leaf.
    override replace(
        rows: ViewRow[],
        currVal: any,
        update: RowUpdate,
        context: AggregationContext
    ) {
        const state = context.getAggState<KeyTallies>();
        if (!state) return super.replace(rows, currVal, update, context);

        const {leafOldData, leafNewData, field} = update,
            removed = this.countLeaf(state, leafOldData, field.name, -1),
            added = this.countLeaf(state, leafNewData, field.name, 1);
        return removed || added ? this.combineKeys(state, context) : currVal;
    }

    //------------------
    // Implementation
    //------------------
    private combineKeys(state: KeyTallies, context: AggregationContext) {
        const values = Object.values(state).map(uniqueValue);
        if (!values.length) return null;
        if (values.length === 1 && this.showsSingleKey(context)) return values[0];
        if (!this.acrossKeys || values.includes(null)) return null;
        switch (this.acrossKeys) {
            case 'SUM':
                return sum(values);
            case 'AVG':
                return mean(values);
            case 'MIN':
                return min(values);
            case 'MAX':
                return max(values);
        }
    }

    // Add (delta 1) or remove (delta -1) a leaf, returning true if its key's distinct values changed.
    private countLeaf(state: KeyTallies, data: PlainObject, fieldName: string, delta: number) {
        const value = data[fieldName];
        return value != null && addCount(state, this.keyOf(data), value, delta);
    }

    private keyOf(data: PlainObject): string {
        return JSON.stringify(this.keyFields.map(it => data[it]));
    }

    // True if the row may show a lone key's value without combining it - each key field must be
    // grouped at the row or pinned by the View's filter.
    private showsSingleKey({activeRow, view}: AggregationContext): boolean {
        if (this.useNonStructuralKey) return true;
        const {appliedDimNames} = activeRow,
            pinned = view._filterPins.values;
        return this.keyFields.every(it => appliedDimNames.has(it) || Object.hasOwn(pinned, it));
    }
}

// The distinct values among a key's leaves, each with its number of leaves. Entries are keyed by
// JSON, so that equal Dates match.
type Tally = Record<string, {value: any; count: number}>;

// Tallies by key, none empty. Plain objects, which `isEqual` compares in linear time.
type KeyTallies = Record<string, Tally>;

// Adjust the count of a key's value, returning true if the key gained or lost a distinct value.
function addCount(state: KeyTallies, key: string, value: unknown, delta: number): boolean {
    const tally = (state[key] ??= {}),
        valueKey = JSON.stringify(value),
        entry = tally[valueKey];
    if (!entry) {
        tally[valueKey] = {value, count: delta};
        return true;
    }

    entry.count += delta;
    if (entry.count) return false;
    delete tally[valueKey];
    if (isEmpty(tally)) delete state[key];
    return true;
}

function uniqueValue(tally: Tally): any {
    const entries = Object.values(tally);
    return entries.length === 1 ? entries[0].value : null;
}
