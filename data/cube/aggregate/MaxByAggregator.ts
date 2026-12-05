/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {ChooseByAggregator} from './impl/ChooseByAggregator';

/**
 * The value of the leaf with the greatest value of a second field - such as the latest price of each
 * symbol by date. Not to be confused with `'MAX'`, which gives the greatest value of the field
 * itself.
 *
 * Order the leaves by one field, by several in priority order, or by a function of a leaf's source
 * record data that returns a sort value or an array of them:
 *
 * - `new MaxByAggregator('date')`
 * - `new MaxByAggregator(['date', 'time'])`
 * - `new MaxByAggregator(data => RANKS[data.status], {dependsOn: ['status']})`
 *
 * Sort values are compared with `<` and `>`, and read from each leaf's source record, so the
 * query need not include their fields. A function must name the fields it reads in `dependsOn`,
 * for a change to one of them to update the choice.
 *
 * Skips a leaf with a null value, or with a sort value that is null in any part. Where several
 * leaves tie for the greatest sort value, one of them is chosen and which is unspecified - as for
 * every row above the level at which that value is unique, such as a sector of symbols all priced
 * on the same date. Add fields to break the tie, or pass `{nullOnTie: true}` to return null
 * instead.
 *
 * Not supported where the query groups by the aggregated field itself - rows above that dimension
 * are null.
 *
 * Takes parameters, so is not a singleton like the token-aliased aggregators. Instantiate it per
 * field: `{name: 'price', aggregator: new MaxByAggregator('date')}`.
 */
export class MaxByAggregator extends ChooseByAggregator {
    protected override get direction() {
        return 1;
    }
}
