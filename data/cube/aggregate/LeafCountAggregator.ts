import {Aggregator} from './Aggregator';

/** Returns the count of all leaf (non-aggregate) descendant rows. */
export class LeafCountAggregator extends Aggregator {
    override aggregate(rows, fieldName) {
        let count = 0;
        for (const row of rows) {
            count += row.isLeaf ? 1 : row.data[fieldName];
        }
        return count;
    }

    override replace(rows, currAgg, update, context) {
        return currAgg;
    }
}
