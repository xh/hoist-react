import type {Column} from '@xh/hoist/cmp/grid';
import {HoistModel} from '@xh/hoist/core';
import {action, observable} from '@xh/hoist/mobx';
import {isEmpty} from 'lodash';
import type {GridFilterModel} from '@xh/hoist/cmp/grid';

/**
 * @internal
 */
export class ColumnHeaderFilterModel extends HoistModel {
    override xhImpl = true;

    readonly column: Column;
    readonly filterModel: GridFilterModel;

    @observable accessor isOpen: boolean = false;

    get hasFilter() {
        const filters = this.filterModel.getColumnFilters(this.column.field);
        return !isEmpty(filters);
    }

    get activeFilterIcon() {
        return this.filterModel.activeFilterIcon;
    }

    constructor(filterModel: GridFilterModel, column: Column) {
        super();
        this.filterModel = filterModel;
        this.column = column;
    }

    @action
    open() {
        this.isOpen = true;
    }

    @action
    close() {
        this.isOpen = false;
    }
}
