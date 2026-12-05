/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {throwIf} from '@xh/hoist/utils/js';
import {isEmpty, isEqual, max, min, sum} from 'lodash';
import type {AggregateRow} from '../row/ParentRow';
import type {ViewRow} from '../ViewRow';
import type {AggregationContext} from './AggregationContext';
import {Aggregator} from './Aggregator';

/** How {@link KeyedUniqueAggregator} combines the values of a row's keys. */
export type CrossKeyAggregator = 'SUM' | 'MIN' | 'MAX';

/**
 * Rolls up a value that belongs to a coarser key than the leaves it sits on - such as a fund's NAV,
 * copied onto each of the fund's positions. Summing it would count each fund once per position.
 *
 * Each key takes the unique value of its leaves, or null if they disagree. Leaves with a null value
 * are skipped. Every group row, the root included, then follows one rule:
 * - A row grouped by every key field, or under such a row, shows its key's value. With
 *   `recognizeUniqueKey`, so does any row whose leaves share one key, however grouped or filtered.
 * - Any other row combines its keys' values with `crossKeyAggregator`, or shows null without one.
 *   A row with a null key value shows null.
 *
 * `recognizeUniqueKey` matters only without a `crossKeyAggregator`, which gives a single key's
 * value either way. Reads the key fields from each leaf's source record, so they need not be
 * queried. Takes parameters, so instantiate it per field:
 * `{name: 'nav', aggregator: new KeyedUniqueAggregator({keyFields: ['fund'], crossKeyAggregator: 'SUM'})}`.
 */
export class KeyedUniqueAggregator extends Aggregator {
    readonly keyFields: string[];
    readonly crossKeyAggregator: CrossKeyAggregator;
    readonly recognizeUniqueKey: boolean;

    constructor({
        keyFields,
        crossKeyAggregator = null,
        recognizeUniqueKey = false
    }: {
        /** Fields that identify the key the value belongs to, such as `['fund']`. */
        keyFields: string[];
        /** How a row combines the values of several keys. Default none - such a row is null. */
        crossKeyAggregator?: CrossKeyAggregator;
        /** True to show a key's value on any row whose leaves share that key. Default false. */
        recognizeUniqueKey?: boolean;
    }) {
        super();
        throwIf(isEmpty(keyFields), 'KeyedUniqueAggregator requires keyFields.');
        this.keyFields = keyFields;
        this.crossKeyAggregator = crossKeyAggregator;
        this.recognizeUniqueKey = recognizeUniqueKey;
    }

    override get dependsOn() {
        return this.keyFields;
    }

    override aggregate(rows, fieldName, context) {
        const values = this.valuesByKey(rows, fieldName);
        if (!values.length) return null;
        if (values.length === 1 && this.showsSingleKey(context)) return values[0];
        if (!this.crossKeyAggregator || values.includes(null)) return null;
        switch (this.crossKeyAggregator) {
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
    // The value of each key among the leaves - null for a key whose leaves disagree.
    private valuesByKey(rows: ViewRow[], fieldName: string): any[] {
        const ret = new Map<string, unknown>();
        this.forEachLeaf(rows, leaf => {
            const {data} = leaf.cubeRecord,
                value = data[fieldName];
            if (value == null) return;
            const key = JSON.stringify(this.keyFields.map(it => data[it]));
            if (!ret.has(key)) {
                ret.set(key, value);
            } else if (!isEqual(ret.get(key), value)) {
                ret.set(key, null);
            }
        });
        return [...ret.values()];
    }

    // True if the active row may show a lone key's value without combining it.
    private showsSingleKey(context: AggregationContext): boolean {
        if (this.recognizeUniqueKey) return true;
        const row = context.activeRow;
        if (!row?.isAggregate) return false;
        const {appliedDims} = row as AggregateRow;
        return this.keyFields.every(it => it in appliedDims);
    }
}
