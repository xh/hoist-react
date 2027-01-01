/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

import type {
    GridFilterBindTarget,
    GridFilterFieldSpecConfig,
    GridFilterModelConfig
} from '@xh/hoist/cmp/grid';
import {GridFilterFieldSpec} from '@xh/hoist/cmp/grid';
import {HoistModel, managed} from '@xh/hoist/core';
import type {Filter, FilterLike} from '@xh/hoist/data';
import {
    appendFilter,
    CompoundFilter,
    FieldFilter,
    flattenFilter,
    parseFilter
} from '@xh/hoist/data';
import {Icon} from '@xh/hoist/icon';
import {action, bindable, observable} from '@xh/hoist/mobx';
import {wait} from '@xh/hoist/promise';
import {castArray, compact, every, find, isNil, isString, uniq} from 'lodash';
import type {ReactElement} from 'react';
import type {GridModel} from '../GridModel';

export interface GridFilterModelDefaults {
    activeFilterIcon?: ReactElement;
}

/**
 * Model for managing a Grid's column filters.
 * @internal
 */
export class GridFilterModel extends HoistModel {
    override xhImpl = true;

    /** App-level defaults for GridFilterModel. Instance config takes precedence. */
    static defaults: GridFilterModelDefaults = {
        // Null to use `Icon.filter()`, resolved per model to honor any `Icon.register()` replacement.
        activeFilterIcon: null
    };

    gridModel: GridModel;
    bind: GridFilterBindTarget;
    @bindable accessor commitOnChange: boolean;
    @managed fieldSpecs: GridFilterFieldSpec[] = [];
    activeFilterIcon: ReactElement;

    get filter(): Filter {
        return this.bind.filter;
    }

    // Open state for filter dialog
    @observable accessor dialogOpen = false;

    // Display for nil or empty values
    static BLANK_PLACEHOLDER = '[blank]';

    constructor(
        {
            bind,
            commitOnChange = false,
            fieldSpecs,
            fieldSpecDefaults,
            activeFilterIcon,
            xhName = null
        }: GridFilterModelConfig,
        gridModel: GridModel
    ) {
        super();
        this.xhName = xhName;
        this.gridModel = gridModel;
        this.bind = bind;
        this.commitOnChange = commitOnChange;
        this.activeFilterIcon =
            activeFilterIcon ?? GridFilterModel.defaults.activeFilterIcon ?? Icon.filter();
        this.fieldSpecs = this.parseFieldSpecs(fieldSpecs, fieldSpecDefaults);

        // Ensure every filterable column has a spec, including columns or View fields added later.
        // Columns are typically still empty here - the reaction covers the GridModel's setColumns().
        this.addReaction({
            track: () => [gridModel.columns, this.bind.fieldNames],
            run: () => this.addColumnFieldSpecs(fieldSpecDefaults),
            fireImmediately: true
        });
    }

    /**
     * Set / replace the filters for a given field.
     * @param field - field to identify this filter
     * @param filter - Filter to apply. If null, the filter will be removed
     */
    @action
    setColumnFilters(field: string, filter: FilterLike) {
        const ret = appendFilter(this.filter?.removeFieldFilters(field), filter);
        this.setFilter(ret);
    }

    /**
     * Appends the value of a new filter into the existing filter on the same field and operator.
     * If such no filter exists, one will be created. Only applicable for filters with multi-value operators.
     * @param field - field to identify this filter
     * @param filter - Filter to apply. If null, the filter will be removed
     */
    @action
    mergeColumnFilters(field: string, filter: FilterLike) {
        let newFilter = parseFilter(filter);
        if (
            newFilter instanceof FieldFilter &&
            FieldFilter.ARRAY_OPERATORS.includes(newFilter.op)
        ) {
            const {op, value} = newFilter,
                currFilters = flattenFilter(this.filter),
                match = find(currFilters, {field, op}) as FieldFilter;

            // Build a new filter - the one passed in may be frozen, and is not ours to mutate.
            if (match) {
                newFilter = parseFilter({
                    field: newFilter.field,
                    op,
                    value: uniq([...castArray(value), ...castArray(match.value)])
                });
            }
        }
        this.setColumnFilters(field, newFilter);
    }

    @action
    clear() {
        this.setFilter(this.filter?.removeFieldFilters());
    }

    getColumnFilters(field: string): FieldFilter[] {
        return flattenFilter(this.filter).filter(
            it => it instanceof FieldFilter && it.field === field
        ) as FieldFilter[];
    }

    /** The CompoundFilter that wraps the filters for specified field. */
    getColumnCompoundFilter(field: string): CompoundFilter {
        return this.getOuterCompoundFilter(this.filter, field);
    }

    getFieldSpec(field: string): GridFilterFieldSpec {
        return this.fieldSpecs.find(it => it.field === field);
    }

    toDisplayValue(value: any): any {
        return isNil(value) || value === '' ? GridFilterModel.BLANK_PLACEHOLDER : value;
    }

    fromDisplayValue(value: any): any {
        return value === GridFilterModel.BLANK_PLACEHOLDER ? null : value;
    }

    @action
    openDialog() {
        this.dialogOpen = true;
    }

    @action
    closeDialog() {
        this.dialogOpen = false;
    }

    setFilter(filter: FilterLike) {
        wait()
            .then(() => this.bind.setFilter(filter))
            .linkTo(this.gridModel.filterTask);
    }

    //--------------------------------
    // Implementation
    //--------------------------------
    private parseFieldSpecs(
        specs: Array<string | GridFilterFieldSpecConfig>,
        fieldSpecDefaults: Omit<GridFilterFieldSpecConfig, 'field'>
    ) {
        const {bind} = this;

        // If no specs provided, include all source fields.
        if (!specs) specs = bind.fieldNames;

        return specs.map(spec => {
            if (isString(spec)) spec = {field: spec};
            return this.createFieldSpec(spec, fieldSpecDefaults);
        });
    }

    // Add default specs for filterable columns not covered by the configured specs.
    private addColumnFieldSpecs(fieldSpecDefaults: Omit<GridFilterFieldSpecConfig, 'field'>) {
        const {fieldNames} = this.bind;
        this.gridModel.getLeafColumns().forEach(({filterable, field}) => {
            if (filterable && fieldNames.includes(field) && !this.getFieldSpec(field)) {
                this.fieldSpecs.push(this.createFieldSpec({field}, fieldSpecDefaults));
            }
        });
    }

    private createFieldSpec(
        spec: GridFilterFieldSpecConfig,
        fieldSpecDefaults: Omit<GridFilterFieldSpecConfig, 'field'>
    ): GridFilterFieldSpec {
        return new GridFilterFieldSpec({
            filterModel: this,
            source: this.bind,
            ...fieldSpecDefaults,
            ...spec
        });
    }

    private getOuterCompoundFilter(filter: Filter, field: string) {
        if (!CompoundFilter.isCompoundFilter(filter)) return null;

        // This is the outer compound filter if all children are FieldFilters on the matching field.
        if (every(filter.filters, {field})) {
            return filter;
        }

        // Otherwise, check any CompoundFilter children
        const results = compact(filter.filters.map(it => this.getOuterCompoundFilter(it, field)));
        return results.length === 1 ? results[0] : null;
    }
}
