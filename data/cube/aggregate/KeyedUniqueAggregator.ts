/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PlainObject} from '@xh/hoist/core';
import {throwIf} from '@xh/hoist/utils/js';
import {forOwn, isEmpty, isEqual, max, min, sum} from 'lodash';
import type {ViewLeafRow, ViewRow} from '../ViewRow';
import type {AggregationContext} from './AggregationContext';
import {Aggregator} from './Aggregator';

/** How {@link KeyedUniqueAggregator} combines the values of a row's keys. */
export type AcrossKeysToken = 'SUM' | 'MIN' | 'MAX';

const ACROSS_KEYS_TOKENS: AcrossKeysToken[] = ['SUM', 'MIN', 'MAX'];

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
        throwIf(isEmpty(keyFields), 'KeyedUniqueAggregator requires keyFields.');
        throwIf(
            acrossKeys && !ACROSS_KEYS_TOKENS.includes(acrossKeys),
            `Unknown acrossKeys '${acrossKeys}' - use one of ${ACROSS_KEYS_TOKENS.join(', ')}.`
        );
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
        const state: KeyValues = {};
        for (const row of rows) {
            const childState = row.isLeaf ? null : context.getAggState<KeyValues>(row);
            if (childState) {
                forOwn(childState, (value, key) => mergeValue(state, key, value));
            } else {
                this.forEachLeaf([row], leaf => this.mergeLeaf(state, leaf, fieldName));
            }
        }
        context.setAggState(state);

        const values = Object.values(state);
        if (!values.length) return null;
        if (values.length === 1 && this.showsSingleKey(context)) return values[0];
        if (!this.acrossKeys || values.includes(null)) return null;
        switch (this.acrossKeys) {
            case 'SUM':
                return sum(values);
            case 'MIN':
                return min(values);
            case 'MAX':
                return max(values);
        }
    }

    //------------------
    // Implementation
    //------------------
    private mergeLeaf(state: KeyValues, leaf: ViewLeafRow, fieldName: string) {
        const {data} = leaf.cubeRecord,
            value = data[fieldName];
        if (value != null) mergeValue(state, this.keyOf(data), value);
    }

    private keyOf(data: PlainObject): string {
        return JSON.stringify(this.keyFields.map(it => data[it]));
    }

    // True if the row may show a lone key's value without combining it - each key field must be
    // grouped at the row or pinned by the View's filter.
    private showsSingleKey({activeRow, view}: AggregationContext): boolean {
        if (this.useNonStructuralKey) return true;
        const {appliedDimNames} = activeRow,
            pinnedNames = view._filterPinnedNames;
        return this.keyFields.every(it => appliedDimNames.has(it) || pinnedNames.has(it));
    }
}

// The value of each key among a row's leaves - null for a key whose leaves disagree. A plain
// object, so an unchanged state compares equal and stops an update from rippling upward.
type KeyValues = Record<string, unknown>;

function mergeValue(state: KeyValues, key: string, value: unknown) {
    if (!(key in state)) {
        state[key] = value;
    } else if (!isEqual(state[key], value)) {
        state[key] = null;
    }
}
