/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import {isDate, isEqual, isObject, max, mean, min, sum} from 'lodash';
import type {RowUpdate} from '../row/RowUpdate';
import type {ViewLeafRow, ViewRow} from '../ViewRow';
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
        const state: KeyedState = {tallies: new Map(), isComplete: true},
            addLeaf = (leaf: ViewLeafRow) => {
                const {data} = leaf.cubeRecord;
                this.countLeaf(state, data, data[fieldName], 1);
            };

        for (const row of rows) {
            if (row.isLeaf) {
                addLeaf(row as ViewLeafRow);
                continue;
            }
            const childState = context.getAggState<KeyedState>(row);
            if (childState) {
                mergeState(state, childState);
            } else {
                // A row that did not aggregate this field does not pass its leaves' updates up.
                state.isComplete = false;
                this.forEachLeaf([row], addLeaf);
            }
        }

        // Keep an equal state's identity, so an unchanged row does not ripple upward.
        const prevState = context.getAggState<KeyedState>();
        context.setAggState(isSameState(prevState, state) ? prevState : state);
        return this.combineKeys(state, context);
    }

    // Adjusts the counts for the changed leaf alone, and combines the keys again only if one of
    // them gained or lost a distinct value. When many leaves of a key take a new value together,
    // the key is null while old and new are mixed, and agrees again after the last leaf.
    override replace(
        rows: ViewRow[],
        currVal: any,
        update: RowUpdate,
        context: AggregationContext
    ) {
        const state = context.getAggState<KeyedState>();
        if (!state?.isComplete) return super.replace(rows, currVal, update, context);

        const {leafOldData, leafNewData, leafOldValue, leafNewValue} = update,
            removed = this.countLeaf(state, leafOldData, leafOldValue, -1),
            added = this.countLeaf(state, leafNewData, leafNewValue, 1);
        return removed || added ? this.combineKeys(state, context) : currVal;
    }

    //------------------
    // Implementation
    //------------------
    private combineKeys({tallies}: KeyedState, context: AggregationContext) {
        if (!tallies.size) return null;
        if (tallies.size === 1 && this.showsSingleKey(context)) {
            const [tally] = tallies.values();
            return uniqueValue(tally);
        }
        if (!this.acrossKeys) return null;

        const values = [];
        for (const tally of tallies.values()) {
            const value = uniqueValue(tally);
            if (value == null) return null;
            values.push(value);
        }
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

    // Add or remove a leaf, returning true if its key gained or lost a distinct value.
    private countLeaf(state: KeyedState, data: PlainObject, value: unknown, delta: 1 | -1) {
        return value != null && addCount(state.tallies, this.keyOf(data), value, delta);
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

// The distinct values among a key's leaves, each with its number of leaves. One entry if they agree.
type Tally = Map<unknown, {value: unknown; count: number}>;

interface KeyedState {
    /** Tallies by key. Holds no empty tallies. */
    tallies: Map<string, Tally>;
    /** False if some leaves below can change without an update reaching this row. */
    isComplete: boolean;
}

function addCount(
    tallies: Map<string, Tally>,
    key: string,
    value: unknown,
    delta: number
): boolean {
    let tally = tallies.get(key);
    if (!tally) tallies.set(key, (tally = new Map()));

    const tallyKey = tallyKeyOf(tally, value),
        entry = tally.get(tallyKey);
    if (!entry) {
        tally.set(tallyKey, {value, count: delta});
        return true;
    }

    entry.count += delta;
    if (entry.count) return false;
    tally.delete(tallyKey);
    if (!tally.size) tallies.delete(key);
    return true;
}

// A Map matches objects by identity, so give equal ones the same key. Dates get a key of their own,
// as comparing each to every other would be slow for leaves that all disagree.
function tallyKeyOf(tally: Tally, value: unknown): unknown {
    if (!isObject(value)) return value;
    if (isDate(value)) return `Date:${value.getTime()}`;
    if (!tally.has(value)) {
        for (const it of tally.keys()) {
            if (isEqual(it, value)) return it;
        }
    }
    return value;
}

function uniqueValue(tally: Tally): any {
    if (tally.size > 1) return null;
    const [{value}] = tally.values();
    return value;
}

function mergeState(state: KeyedState, childState: KeyedState) {
    childState.tallies.forEach((tally, key) =>
        tally.forEach(({value, count}) => addCount(state.tallies, key, value, count))
    );
    if (!childState.isComplete) state.isComplete = false;
}

function isSameState(a: KeyedState, b: KeyedState): boolean {
    if (a?.isComplete !== b.isComplete || a.tallies.size !== b.tallies.size) return false;
    for (const [key, tally] of a.tallies) {
        const other = b.tallies.get(key);
        if (other?.size !== tally.size) return false;
        for (const [tallyKey, {count}] of tally) {
            if (other.get(tallyKey)?.count !== count) return false;
        }
    }
    return true;
}
