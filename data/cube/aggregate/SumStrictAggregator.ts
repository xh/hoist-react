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
        return currAgg - oldValue + newValue;
    }
}
