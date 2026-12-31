/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

import type {AggregationContext} from './AggregationContext';
import type {RowUpdate} from '../row/RowUpdate';
import type {ViewLeafRow, ViewRow} from '../ViewRow';

/**
 * Abstract base class for Cube field aggregation functions.
 *
 * Subclasses implement {@link aggregate} to compute a summary value for a set of rows, and
 * may optionally override {@link replace} to efficiently update the aggregation when a single
 * child row changes (the default re-aggregates from scratch).
 *
 * Standard implementations are provided for common operations: sum, average, min, max,
 * unique, count, and null. Custom aggregators can extend this class for application-specific
 * aggregation logic.
 *
 * @see CubeField.aggregator
 */
export abstract class Aggregator {
    /**
     * Does this aggregator depend only on leaf nodes contained by the node being aggregated?
     *
     * By default this property returns true, indicating to the cube that if all children of a
     * given node are the same, the node does not need to be re-aggregated.  Aggregators that
     * depend on global values (e.g. % of total) should return false for this value.
     *
     * Aggregators that delegate to other aggregators must all agree on this setting.
     */
    get dependsOnChildrenOnly(): boolean {
        return true;
    }

    /**
     * Names of any fields this aggregator reads other than the one it
     * aggregates - e.g. the weight field of a weighted average. Null by default.
     *
     * Views re-aggregate a field incrementally only when its own leaf value changes - declaring
     * these extends that to changes in the fields named here. Not needed for aggregators that
     * return false from {@link dependsOnChildrenOnly}, which rebuild on every update.
     */
    get dependsOn(): string[] {
        return null;
    }

    /**
     * Does this aggregator read the fields the View's query filter pins? False by default.
     *
     * A filter pins a field with an `=` clause on a single value, alone or joined to other clauses
     * by AND. True has a View re-aggregate the rows it reuses when those pins change - e.g.
     * `KeyedUniqueAggregator`, which shows a key's value on a View filtered to that key. Changing
     * a clause that pins nothing, such as a range or a list of values, does not re-aggregate.
     */
    get dependsOnFilter(): boolean {
        return false;
    }

    /**
     * Aggregate values
     * @param rows - current rows in aggregation.  Will never be empty.
     * @param fieldName - name of field to perform the aggregation on.
     * @param context - current aggregation context
     */
    abstract aggregate(rows: ViewRow[], fieldName: string, context: AggregationContext);

    /**
     * Adjust an aggregated value, by replacing one of its constituent components.
     *
     * @param rows - current rows in aggregation.  Will never be empty.
     * @param currVal - current value of aggregation
     * @param update - update that occurred to child of this aggregation.
     *      Sub-classes may use this method to provide efficient implementations for dynamic changes
     *      to an aggregation.  The default implementation re-aggregates all of the row's direct
     *      children, once per changed leaf.  Consider overriding it for fields that update often on
     *      rows with many children.
     * @param context - current aggregation context
     * @returns new aggregate value
     */
    replace(rows: ViewRow[], currVal: any, update: RowUpdate, context: AggregationContext): any {
        return this.aggregate(rows, update.field.name, context);
    }

    /**
     * True if a running total is so small next to the values just replaced in it that it can be
     * rounding error, left where the true total is zero. {@link replace} must then re-aggregate,
     * so that a zero total shows as zero and a ratio over it can detect that.
     */
    protected isRoundingRemainder(total: number, oldValue: number, newValue: number): boolean {
        const scale = Math.max(Math.abs(oldValue ?? 0), Math.abs(newValue ?? 0));
        return total !== 0 && Math.abs(total) < scale * 1e-6;
    }

    /**
     * Call function on all *leaf* children of a set of children.
     *
     * @param rows - array of child rows
     * @param fn - the function to call on each leaf.
     */
    protected forEachLeaf(rows: ViewRow[], fn: (leaf: ViewLeafRow) => boolean | void): boolean {
        for (const row of rows) {
            if (row.isLeaf) {
                const res = fn(row as ViewLeafRow);
                if (res === false) return false;
            } else {
                const res = this.forEachLeaf(row.children, fn);
                if (res === false) return false;
            }
        }
        return true;
    }
}
