/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

import type {GridAutosizeOptions, GridModel} from '@xh/hoist/cmp/grid';
import {HoistService} from '@xh/hoist/core';
import type {StoreRecord} from '@xh/hoist/data';
import {runInAction} from '@xh/hoist/mobx';
import {isEmpty, isFinite, sortBy} from 'lodash';
import {ColumnWidthCalculator} from '../cmp/grid/impl/ColumnWidthCalculator';

/**
 * Sets appropriate column widths for a grid based on its contents. Generally seeks to make columns
 * at least as wide as all of their contents, including headers.
 *
 * Unlike the native ag-Grid autosizing, this service will compute a size based on all data in the
 * grid, including off-screen rows and columns and (if requested) collapsed rows.
 *
 * In order to do this efficiently, this service uses heuristics and generally assumes each
 * column consists of similarly formatted strings.
 *
 * @see GridAutosizeOptions
 */
export class GridAutosizeService extends HoistService {
    override xhImpl = true;

    static instance: GridAutosizeService;

    private _columnWidthCalculator = new ColumnWidthCalculator();

    /**
     * Calculate and apply autosized column widths.
     *
     * @param gridModel - GridModel to autosize.
     * @param colIds - array of columns in model to compute sizing for.
     * @param options - options to use for this autosize.
     */
    async autosizeAsync(
        gridModel: GridModel,
        colIds: string[],
        options: Omit<GridAutosizeOptions, 'columns'>
    ) {
        const start = performance.now();

        await gridModel.whenReadyAsync();
        if (!gridModel.isReady) return;

        // If not in MANAGED mode, report this change as a manual resize via updated state set on
        // gridModel, as if the user had resized each column to fit. It is only in managed mode that
        // we are truly deferring to autosize. Otherwise we should persist the widths we calculate.
        // (The user has autosized manually to get col widths as desired - don't then forget them!)
        const asManuallySized = options.mode !== 'managed';

        // Check columns exist.
        colIds = colIds.filter(id => gridModel.getColumn(id));

        // Ensure order of passed colIds matches the current GridModel.columnState.
        // This is to prevent changing the column order when applying column state changes
        colIds = sortBy(colIds, id => gridModel.columnState.findIndex(col => col.colId === id));

        // Perform computation. This is async and expensive, and may become obsolete.
        const records = this.gatherRecordsToBeSized(gridModel, options),
            requiredWidths = await this.calcRequiredWidthsAsync(
                gridModel,
                colIds,
                records,
                options,
                asManuallySized
            );

        if (!requiredWidths) {
            this.logDebug('Autosize aborted - grid data changed, or grid unmounted or destroyed.');
            return;
        }

        runInAction(() => {
            // Apply calculated widths to grid.
            gridModel.updateColumnState(requiredWidths);

            gridModel.diagnostics.noteAutosize(requiredWidths.length, records.length, start);
        });
    }

    //------------------
    // Implementation
    //------------------
    private async calcRequiredWidthsAsync(
        gridModel: GridModel,
        colIds: string[],
        records: StoreRecord[],
        options: Omit<GridAutosizeOptions, 'columns'>,
        manuallySized: boolean
    ): Promise<ColWidthSpec[]> {
        const startRecords = gridModel.store._filtered,
            isObsolete = () =>
                gridModel.isDestroyed ||
                !gridModel.isReady ||
                startRecords !== gridModel.store._filtered,
            ret: ColWidthSpec[] = [];

        for (const colId of colIds) {
            if (isObsolete()) return null;
            const width = await this._columnWidthCalculator.calcWidthAsync(
                gridModel,
                records,
                colId,
                options
            );
            if (isFinite(width)) ret.push({colId, width, manuallySized});
        }

        return isObsolete() ? null : ret;
    }

    private gatherRecordsToBeSized(
        gridModel: GridModel,
        options: Omit<GridAutosizeOptions, 'columns'>
    ): StoreRecord[] {
        let {store, agApi, treeMode, groupBy} = gridModel,
            {includeCollapsedChildren, renderedRowsOnly} = options,
            ret = [];

        if (renderedRowsOnly) {
            agApi.getRenderedNodes().forEach(node => {
                const record = store.getById(node.data?.id);
                if (record) ret.push(record);
            });
        } else if (!includeCollapsedChildren && (treeMode || groupBy)) {
            // In tree/grouped grids, included expanded rows only by default.
            for (let idx = 0; idx < agApi.getDisplayedRowCount(); idx++) {
                const node = agApi.getDisplayedRowAtIndex(idx),
                    record = store.getById(node.data?.id);
                if (record) ret.push(record);
            }
        } else if (agApi.isAnyFilterPresent()) {
            // Respect "native" ag-Grid filtering, if in use.
            agApi.forEachNodeAfterFilter(node => {
                const record = store.getById(node.data?.id);
                if (record) ret.push(record);
            });
        } else {
            // Otherwise include all records in the store (at all levels).
            ret = [...store.records];
        }

        // Ensure the summary record is always included, since it is likely to contain the largest values.
        if (gridModel.showSummary && !isEmpty(store.summaryRecords)) {
            ret.push(...store.summaryRecords);
        }
        return ret;
    }
}

interface ColWidthSpec {
    colId: string;
    width: number;
    manuallySized: boolean;
}
