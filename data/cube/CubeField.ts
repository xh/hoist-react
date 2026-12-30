/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

import {type PlainObject, XH} from '@xh/hoist/core';
import type {AggregationContext, FieldSpec} from '@xh/hoist/data';
import {
    Aggregator,
    AverageAggregator,
    AverageStrictAggregator,
    ChildCountAggregator,
    Field,
    LeafCountAggregator,
    MaxAggregator,
    MedianAggregator,
    MinAggregator,
    SingleAggregator,
    SumAggregator,
    SumStrictAggregator,
    ExternalAggregator,
    UniqueAggregator
} from '@xh/hoist/data';
import {throwIf} from '@xh/hoist/utils/js';
import {isString} from 'lodash';

export interface CubeFieldSpec extends FieldSpec {
    /**
     * Instance of a Hoist Cube {@link Aggregator} or string token alias for one.
     *
     * Leave unset for a field that should not be aggregated - its value is null on parent rows.
     * `'NULL'` does the same where a value is needed, e.g. to override a default aggregator.
     *
     * `'DERIVED'` computes a field with a {@link FieldSpec.derivedFn} on parent rows too, from
     * their aggregates - for a ratio such as P&L in bps.
     *
     * A field is never aggregated at or below the level at which it is applied as a dimension -
     * rows there publish the dimension value. Rows above aggregate over those published values,
     * one per grouped row, so aggregations that depend on the leaf population (`SUM`, `AVG`) are
     * not meaningful for a grouping field. To average a field you also group by, add a second
     * measure field over the same value.
     */
    aggregator?: Aggregator | AggregatorToken;

    /**
     * Function to determine if aggregation should be performed at a given level of a query result.
     *
     * Evaluated when a row is built and re-evaluated on each subsequent query result for rows
     * that are reused - so may depend on the current {@link AggregationContext} as well as on its
     * first three args. Values are recomputed for any field whose eligibility changes as a result.
     *
     * A row for which this returns false publishes a null value and contributes nothing to the
     * aggregations of its ancestors.
     *
     * A pivot cell calls this twice: once with its group row's dimension and value, and once with
     * its own pivot dimension and value; the cell aggregates only if both return true. A field
     * excluded at a group row is therefore also excluded from that row's pivot cells, unless the
     * function allows it for the cell's pivot values.
     */
    canAggregateFn?: CanAggregateFn;

    /** True if any further groupings below this dimension would be derivative (have only one member). */
    isLeafDimension?: boolean;

    /**
     * Name of field that is a 'parent' dimension of this dimension. This marks this dimension as a
     * sub-dimension of the parent dimension (e.g. 'asset group' and 'asset'). This allows the view
     * to skip creating derivative nodes when a parent node has a single identical child node.
     */
    parentDimension?: string;
}

/** Convenient (and serializable) alias for one of Hoist's Cube {@link Aggregator} classes. */
export type AggregatorToken =
    | 'AVG'
    | 'AVG_STRICT'
    | 'CHILD_COUNT'
    | 'LEAF_COUNT'
    | 'MAX'
    | 'MEDIAN'
    | 'MIN'
    | 'NULL'
    | 'DERIVED'
    | 'SINGLE'
    | 'SUM'
    | 'SUM_STRICT'
    | 'EXTERNAL'
    | 'UNIQUE';

/**
 * @param dimension - dimension of aggregation
 * @param value - value of record on dimension
 * @param appliedDims - *all* applied dimension values for this record
 * @param context - current aggregation context
 */
export type CanAggregateFn = (
    dimension: string,
    value: any,
    appliedDims: PlainObject,
    context: AggregationContext
) => boolean;

/**
 * Metadata used to define a measure or dimension in Cube. For properties present on raw data source
 * objects to be included in a Cube, the Cube must be configured with a matching Field that tells
 * it to extract the data from the source objects and how to aggregate or filter on that data.
 *
 * @mcpHint field with aggregation metadata for use within a Cube
 */
export class CubeField extends Field {
    aggregator: Aggregator;
    canAggregateFn: CanAggregateFn;
    isLeafDimension: boolean;
    parentDimension: string;

    /**
     * True if this field is derived on group rows and pivot cells from their own aggregates, rather
     * than aggregated - i.e. its aggregator is `'DERIVED'`.
     */
    readonly derivesOnGroups: boolean;

    static averageAggregator = new AverageAggregator();
    static averageStrictAggregator = new AverageStrictAggregator();
    static childCountAggregator = new ChildCountAggregator();
    static leafCountAggregator = new LeafCountAggregator();
    static maxAggregator = new MaxAggregator();
    static medianAggregator = new MedianAggregator();
    static minAggregator = new MinAggregator();
    static singleAggregator = new SingleAggregator();
    static sumAggregator = new SumAggregator();
    static sumStrictAggregator = new SumStrictAggregator();
    static externalAggregator = new ExternalAggregator();
    static uniqueAggregator = new UniqueAggregator();

    constructor({
        aggregator = null,
        canAggregateFn = null,
        isLeafDimension = false,
        parentDimension = null,
        ...fieldArgs
    }: CubeFieldSpec) {
        super(fieldArgs);

        // Metrics
        this.aggregator = this.parseAggregator(aggregator);
        this.canAggregateFn = canAggregateFn;

        // Dimension specific
        this.isLeafDimension = isLeafDimension;
        this.parentDimension = parentDimension;

        // The 'DERIVED' token parses to no aggregator - such fields are computed, never aggregated.
        this.derivesOnGroups = aggregator === 'DERIVED';

        throwIf(
            this.derivesOnGroups && !this.isDerived,
            `CubeField '${this.name}' sets aggregator 'DERIVED' without a 'derivedFn'.`
        );
        throwIf(
            this.isDerived && this.isDimension,
            `CubeField '${this.name}' must not be both derived and a dimension.`
        );
        throwIf(
            this.derivesOnGroups && canAggregateFn,
            `CubeField '${this.name}' is derived on group rows and never aggregated, so 'canAggregateFn' does not apply.`
        );
    }

    /**
     * Names of the other fields read to compute this field on a group row or pivot cell.
     * @internal
     */
    get groupInputs(): string[] {
        return (this.derivesOnGroups ? this.dependsOn : this.aggregator?.dependsOn) ?? [];
    }

    //------------------------
    // Implementation
    //------------------------
    private parseAggregator(val: Aggregator | AggregatorToken): Aggregator {
        if (isString(val)) {
            switch (val) {
                case 'AVG':
                    return CubeField.averageAggregator;
                case 'AVG_STRICT':
                    return CubeField.averageStrictAggregator;
                case 'CHILD_COUNT':
                    return CubeField.childCountAggregator;
                case 'LEAF_COUNT':
                    return CubeField.leafCountAggregator;
                case 'MAX':
                    return CubeField.maxAggregator;
                case 'MEDIAN':
                    return CubeField.medianAggregator;
                case 'MIN':
                    return CubeField.minAggregator;
                case 'NULL':
                case 'DERIVED':
                    return null;
                case 'SINGLE':
                    return CubeField.singleAggregator;
                case 'SUM':
                    return CubeField.sumAggregator;
                case 'SUM_STRICT':
                    return CubeField.sumStrictAggregator;
                case 'EXTERNAL':
                    return CubeField.externalAggregator;
                case 'UNIQUE':
                    return CubeField.uniqueAggregator;
                default:
                    throw XH.exception(`Unknown aggregator '${val}' for CubeField '${this.name}'.`);
            }
        }
        if (val instanceof Aggregator) return val;
        return null;
    }
}
