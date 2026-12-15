/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {ChooseByAggregator} from './ChooseByAggregator';

/**
 * The value of the leaf with the least value of a second field - such as the earliest price of
 * each symbol by date. Not to be confused with `'MIN'`, the least value of the field itself.
 *
 * Takes the same `by` as {@link MaxByAggregator}, and treats nulls and ties the same way. Create
 * one per field: `{name: 'price', aggregator: new MinByAggregator('date')}`.
 */
export class MinByAggregator extends ChooseByAggregator {
    protected override get direction() {
        return -1;
    }
}
