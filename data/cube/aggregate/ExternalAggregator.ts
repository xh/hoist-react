/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

import {Aggregator} from './Aggregator';

/**
 * Reads each group row's value from the external aggregates passed to its Cube, for a measure
 * that only the data source can roll up - such as VaR, or a return over a window. Leaf rows keep
 * their own values.
 *
 * A group row reads the value given for the dimension values that define its leaves - see
 * {@link ExternalAggregate} and {@link View.groupShape}. The value is null if none was
 * given, and on bucket rows and Views whose filter cannot be expressed that way. A pivot cell reads
 * the value for its group row's dimension values plus its pivot values.
 */
export class ExternalAggregator extends Aggregator {
    override get dependsOnFilter() {
        return true;
    }

    override aggregate(rows, fieldName, context) {
        return context.view._getExternalValue(context.activeRow, fieldName);
    }
}
