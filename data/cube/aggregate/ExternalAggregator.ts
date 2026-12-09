/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

import {Aggregator} from './Aggregator';

export interface ExternalAggregatorConfig {
    /**
     * True to read each group row's value by its own dimension values alone, leaving out any
     * the View's filter fixes. Such a value ignores the filter - it is the data source's value
     * for the whole group, while the row's other measures cover only the leaves the filter
     * keeps. Rows read a value under any filter, rather than null when the filter holds more
     * than single-value `=` clauses on dimensions. Default false.
     */
    ignoreFilter?: boolean;
}

/**
 * Reads each group row's value from the external aggregates passed to its Cube, for a measure
 * that only the data source can roll up - such as VaR, or a return over a window. Leaf rows keep
 * their own values.
 *
 * A group row reads the value given for the dimension values that define its leaves - see
 * {@link ExternalAggregate} and {@link View.groupShape}. The value is null if none was
 * given, and on bucket rows and Views whose filter cannot be expressed that way. A pivot cell reads
 * the value for its group row's dimension values plus its pivot values.
 *
 * Specify as `'EXTERNAL'`, or as `'EXTERNAL_IGNORE_FILTER'` to set
 * {@link ExternalAggregatorConfig.ignoreFilter}.
 */
export class ExternalAggregator extends Aggregator {
    readonly ignoreFilter: boolean;

    constructor({ignoreFilter = false}: ExternalAggregatorConfig = {}) {
        super();
        this.ignoreFilter = ignoreFilter;
    }

    override get dependsOnFilter() {
        return !this.ignoreFilter;
    }

    override aggregate(rows, fieldName, context) {
        return context.view._getExternalValue(context.activeRow, fieldName, this.ignoreFilter);
    }
}
