/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {ChooseByAggregator} from './ChooseByAggregator';

/**
 * The value of the leaf with the greatest value of a second field - such as the latest price of
 * each symbol by date. Not to be confused with `'MAX'`, the greatest value of the field itself.
 *
 * Order the leaves by one field, or by several in priority order: `new MaxByAggregator('date')`
 * or `new MaxByAggregator(['date', 'time'])`. Sort fields are read from each leaf's source record,
 * so the query need not include them, and compared with `<` and `>`. A leaf with a null value or a
 * null first sort field is skipped. A null later sort field, such as a missing time, loses ties.
 *
 * Leaves tied for the greatest sort value give their value if they agree, and null if they
 * disagree. Not supported where the query groups by the aggregated field itself.
 *
 * Create one per field: `{name: 'price', aggregator: new MaxByAggregator('date')}`.
 */
export class MaxByAggregator extends ChooseByAggregator {
    protected override get direction() {
        return 1;
    }
}
