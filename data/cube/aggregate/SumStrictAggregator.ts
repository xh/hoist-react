/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {Aggregator} from './Aggregator';

/** Sums numeric values, returning null if any value is null. */
export class SumStrictAggregator extends Aggregator {
    override aggregate(rows, fieldName) {
        let ret = null;
        for (const row of rows) {
            const val = row.data[fieldName];
            if (val == null) return null;
            ret += val;
        }
        return ret;
    }

    override replace(rows, currAgg, update, context) {
        const {oldValue, newValue} = update;
        if (newValue == null) return null;
        if (currAgg == null) return super.replace(rows, currAgg, update, context);

        const ret = currAgg - oldValue + newValue;
        return this.isRoundingRemainder(ret, oldValue, newValue)
            ? super.replace(rows, currAgg, update, context)
            : ret;
    }
}
