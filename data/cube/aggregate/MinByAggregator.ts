/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {ChooseByAggregator} from './impl/ChooseByAggregator';

/**
 * The value of the leaf with the least value of a second field - such as the earliest price of each
 * symbol by date. Not to be confused with `'MIN'`, which gives the least value of the field
 * itself.
 *
 * Order the leaves by one field, by several in priority order, or by a function of a leaf's source
 * record data that returns a sort value or an array of them:
 *
 * - `new MinByAggregator('date')`
 * - `new MinByAggregator(['date', 'time'])`
 * - `new MinByAggregator(data => RANKS[data.status], {dependsOn: ['status']})`
 *
 * Sort values are compared with `<` and `>`, and read from each leaf's source record, so the
 * query need not include their fields. A function must name the fields it reads in `dependsOn`,
 * for a change to one of them to update the choice.
 *
 * Skips a leaf with a null value, or a null first part of its sort value. A null in a later part,
 * such as a missing tie-breaker, keeps the leaf but loses any tie that part decides. Where several
 * leaves tie for the least sort value, gives their value if they all hold the same one, and null
 * if they disagree - as for a sector of symbols all priced on the same date. Add fields to `by` to
 * break such ties.
 *
 * Not supported where the query groups by the aggregated field itself - rows above that dimension
 * are null.
 *
 * Takes parameters, so is not a singleton like the token-aliased aggregators. Instantiate it per
 * field: `{name: 'price', aggregator: new MinByAggregator('date')}`.
 */
export class MinByAggregator extends ChooseByAggregator {
    protected override get direction() {
        return -1;
    }
}
