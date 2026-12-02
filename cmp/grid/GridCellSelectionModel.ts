/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {CellRange, GridApi, IRowNode, RowPosition} from '@xh/hoist/kit/ag-grid';
import {HoistModel, type Some} from '@xh/hoist/core';
import {StoreRecord, type StoreRecordId, type StoreRecordOrId} from '@xh/hoist/data';
import {action, compareStructural, observable, observableRef} from '@xh/hoist/mobx';
import {shallowEqualArrays} from '@xh/hoist/utils/impl';
import {castArray, compact, isEmpty, isEqual, isString, last, max, min} from 'lodash';
import type {Column} from './columns/Column';
import type {GridModel} from './GridModel';

/**
 * A rectangular range of cells selected in a {@link Grid} with cell selection enabled.
 */
export interface GridCellRange {
    /**
     * Records of the displayed rows the range covers, in display order. Includes docked summary
     * records. Children of collapsed rows are not displayed, so are left out. Group rows in a grid
     * with `groupBy`, and rows an app pins with `AgGridModel.setPinnedTopRowData()` or
     * `setPinnedBottomRowData()`, have no record and are left out too, so a range over only such
     * rows has no records.
     */
    records: StoreRecord[];

    /**
     * Displayed columns the range covers, in display order. Columns hidden by a collapsed column
     * group are left out.
     */
    columns: Column[];
}

/** Options for {@link GridCellSelectionModel.selectRangeAsync}. */
export interface GridSelectRangeOptions {
    /**
     * True (default) to scroll to the range, first expanding any row or column group that hides
     * its records or columns. Records and columns that are not displayed are left out.
     */
    ensureVisible?: boolean;
}

/** A single cell of a {@link Grid}. */
export interface GridCell {
    record: StoreRecord;
    column: Column;
}

/**
 * Cell range selection state for a {@link GridModel}, created when
 * `GridConfig.cellSelectionModel` is set. Available as `GridModel.cellSelectionModel`.
 *
 * Users select ranges of cells by clicking, dragging, Shift+clicking and Shift+arrowing, and add
 * further ranges with Ctrl/Cmd+click. Ctrl/Cmd+C copies the selected cells. The grid's selected
 * record follows the `activeCell`, so a panel bound to the selection shows one record while the
 * user extends a range. Ranges never become selected records.
 *
 * Ranges are cleared when the user sorts or filters, when `groupBy` or the expanded tree nodes
 * change, when the rows a range covers change, when columns are shown, hidden, pinned or moved or
 * a column group expands or collapses, and when the selected record is changed by anything other
 * than the ranges themselves. Ranges are kept through in-place value updates, including a
 * `loadData()` that only changes values, with `ranges` updated to the latest records. Clearing the
 * ranges leaves the selected record as it is, so it stays selected through a sort.
 *
 * Requires ag-Grid Enterprise with `CellSelectionModule` registered. Desktop only, and not
 * supported with `selModel` mode `multiple`.
 */
export class GridCellSelectionModel extends HoistModel {
    override xhImpl = true;

    readonly gridModel: GridModel;

    /**
     * True when cell selection is active in the rendered grid. False until a `Grid` component
     * renders this model, and if ag-Grid's `CellSelectionModule` is not registered.
     */
    @observable accessor isEnabled: boolean = false;

    /** Selected ranges, oldest first. The last range is the newest. */
    @observableRef accessor ranges: GridCellRange[] = [];

    /**
     * The cell where the newest range started, which a drag, Shift+click or Shift+arrow extends
     * from - Excel's active cell. Null with no ranges, or if the newest range started on a row with
     * no record: a group row, or a row an app pins.
     */
    @observableRef accessor activeCell: GridCell = null;

    /** True if no cells are selected. */
    get isEmpty(): boolean {
        return isEmpty(this.ranges);
    }

    /**
     * Every selected cell, once each, in range order. A cell covered by more than one range is
     * listed once, from the first range that covers it.
     *
     * Builds a new array on each read, with one object per cell, so a select all in a large grid
     * builds hundreds of thousands. Nothing is cached between reads. For work over large
     * selections, such as totals, loop over the `records` and `columns` of each of the `ranges`
     * instead.
     */
    get cells(): GridCell[] {
        const {ranges, rangeKeys} = this,
            ret: GridCell[] = [];
        ranges.forEach(({records, columns}, idx) => {
            const earlierKeys = rangeKeys.slice(0, idx);
            records.forEach(record => {
                const coveringKeys = earlierKeys.filter(it => it.recordIds.has(record.id));
                columns.forEach(column => {
                    if (!coveringKeys.some(it => it.colIds.has(column.colId))) {
                        ret.push({record, column});
                    }
                });
            });
        });
        return ret;
    }

    // Id of the record the grid should select for the current ranges - see `isSelectionInSync`.
    private anchorSelectionId: StoreRecordId = null;

    // Record and column ids of each of `ranges`, for constant-time lookups.
    private rangeKeys: RangeKeys[] = [];

    // True between the start and end of a drag, while `ranges` holds the range as the drag started.
    private isDragging = false;

    constructor(gridModel: GridModel) {
        super();
        this.gridModel = gridModel;
        const {store, selModel} = gridModel;

        this.addReaction(
            {
                track: () => [
                    gridModel.sortBy,
                    gridModel.groupBy,
                    gridModel.expandState,
                    store.filter
                ],
                run: () => this.clear()
            },
            {
                // A range keeps the columns it started with, so a column shown, hidden, pinned or
                // moved within it would leave a gap, or a hidden column, in it. Widths don't count.
                track: () => [
                    gridModel.columnGroupState,
                    gridModel.columnState.map(it => [it.colId, it.hidden, it.pinned])
                ],
                run: () => this.clear(),
                equals: compareStructural
            },
            {
                track: () => selModel.selectedIds,
                run: () => {
                    if (!this.isEmpty && !this.isSelectionInSync()) this.clear();
                }
            }
        );
    }

    /**
     * True if the cell at the given record and column is in a selected range. Takes constant time
     * per range, so it can be called for each rendered cell.
     */
    isCellSelected(record: StoreRecord, colId: string): boolean {
        // Read `ranges` through `isEmpty`, so that observers re-run when the ranges change.
        if (this.isEmpty) return false;
        return this.rangeKeys.some(it => it.recordIds.has(record.id) && it.colIds.has(colId));
    }

    /** Clear all selected ranges. */
    clear() {
        const {agApi} = this.gridModel;
        if (this.isEnabled && agApi) agApi.clearCellSelection();
        this.isDragging = false;
        this.setRanges([]);
    }

    /**
     * Replace the ranges with one range, whose top-left cell becomes the `activeCell`. A range has
     * no gaps, so it covers every row from the first of `records` to the last, and every column
     * from the first of `columns` to the last, in display order - including any group rows and
     * columns between them.
     * @param range - records, or ids, and columns, or colIds, to cover.
     */
    async selectRangeAsync(
        range: {records: Some<StoreRecordOrId>; columns: Some<string | Column>},
        opts: GridSelectRangeOptions = {}
    ) {
        const {gridModel} = this,
            {store} = gridModel,
            {ensureVisible = true} = opts,
            records = compact(
                castArray(range.records).map(it =>
                    it instanceof StoreRecord ? it : store.getById(it)
                )
            ),
            colIds = castArray(range.columns).map(it => (isString(it) ? it : it.colId));
        if (!this.isEnabled || isEmpty(records) || isEmpty(colIds)) return;

        if (ensureVisible) {
            // Each call scrolls to its column - end on the first.
            for (const colId of [...colIds].reverse()) {
                await gridModel.ensureColumnVisibleAsync(colId);
            }
            await gridModel.ensureRecordsVisibleAsync(records);
        }

        const {agApi} = gridModel,
            rowIndices = records
                .map(it => agApi?.getRowNode(it.agId)?.rowIndex)
                .filter(it => it != null),
            displayedColIds = agApi?.getAllDisplayedColumns().map(it => it.getColId()) ?? [],
            colIdxs = colIds.map(it => displayedColIds.indexOf(it)).filter(it => it >= 0);
        if (isEmpty(rowIndices) || isEmpty(colIdxs)) return;

        agApi.clearCellSelection();
        agApi.addCellRange({
            rowStartIndex: min(rowIndices),
            rowEndIndex: max(rowIndices),
            columnStart: displayedColIds[min(colIdxs)],
            columnEnd: displayedColIds[max(colIdxs)]
        });
        // ag-Grid reports the change asynchronously - read it now, so this resolves with it done.
        this.noteAgRangesChanged({started: true, finished: true});
    }

    //------------------------
    // Grid integration
    //------------------------
    /**
     * Read the ranges from ag-Grid and move the selected record to the active cell. Called by
     * `Grid` on each ag-Grid `cellSelectionChanged` event, passing its `started` and `finished`
     * flags.
     * @internal
     */
    @action
    noteAgRangesChanged(opts: {started: boolean; finished: boolean}) {
        if (!this.isEnabled) return;
        const {started, finished} = opts;
        this.isDragging = !finished;

        // ag-Grid reports each cell crossed during a drag. The drag cannot move the start of the
        // range, so the ranges are read only as it starts and ends.
        if (!started && !finished) return;

        const ranges = this.readAgRanges();
        this.setRanges(ranges, this.readAgActiveCell());
        if (isEmpty(ranges)) return;

        const {selModel} = this.gridModel;
        this.anchorSelectionId = this.getAnchorSelectionId();
        if (!selModel.isEnabled || this.isSelectionInSync()) return;
        if (this.anchorSelectionId == null) {
            selModel.clear();
        } else {
            selModel.select(this.anchorSelectionId);
        }
    }

    /**
     * Re-read the ranges after ag-Grid rows change. Clears the ranges if any now covers different
     * rows, otherwise picks up the latest record instances for in-place updates. Skipped during a
     * drag, which re-reads the ranges as it ends.
     *
     * Re-reads every range, so the cost grows with the rows they cover - a select all on a very
     * large grid makes each update slower until the range clears.
     * @internal
     */
    noteAgRowsChanged() {
        if (this.isEmpty || !this.isEnabled || this.isDragging) return;
        const ranges = this.readAgRanges(),
            toIds = (rs: GridCellRange[]) => rs.map(r => r.records.map(it => it.id));

        if (!isEqual(toIds(ranges), toIds(this.ranges))) {
            this.clear();
            return;
        }
        // Skip the update when no record changed, so observers of `ranges` don't re-run.
        const isUnchanged = ranges.every((it, idx) =>
            shallowEqualArrays(it.records, this.ranges[idx].records)
        );
        if (!isUnchanged) this.setRanges(ranges, this.readAgActiveCell());
    }

    /** @internal */
    @action
    setEnabled(isEnabled: boolean) {
        this.isEnabled = isEnabled;
        if (!isEnabled) {
            this.isDragging = false;
            this.setRanges([]);
        }
    }

    //------------------------
    // Implementation
    //------------------------
    @action
    private setRanges(ranges: GridCellRange[], activeCell: GridCell = null) {
        if (isEmpty(ranges) && isEmpty(this.ranges)) return;
        this.rangeKeys = ranges.map(({records, columns}) => ({
            recordIds: new Set(records.map(it => it.id)),
            colIds: new Set(columns.map(it => it.colId))
        }));
        this.ranges = ranges;
        this.activeCell = activeCell;
        if (isEmpty(ranges)) this.anchorSelectionId = null;
    }

    // The anchor rule: the selected record is the record of the active cell. A range started in a
    // pinned row, or in a group row, selects nothing, as a click there does.
    private getAnchorSelectionId(): StoreRecordId {
        const startRow = last(this.gridModel.agApi?.getCellRanges())?.startRow;
        return startRow?.rowPinned ? null : (this.activeCell?.record.id ?? null);
    }

    private isSelectionInSync(): boolean {
        const {selectedIds} = this.gridModel.selModel,
            expected = this.anchorSelectionId;
        return expected == null ? isEmpty(selectedIds) : isEqual(selectedIds, [expected]);
    }

    private readAgRanges(): GridCellRange[] {
        const {agApi} = this.gridModel;
        if (!agApi) return [];
        return compact((agApi.getCellRanges() ?? []).map(it => this.toGridCellRange(it, agApi)));
    }

    private toGridCellRange(range: CellRange, agApi: GridApi): GridCellRange {
        const {gridModel} = this,
            {startRow, endRow} = range;
        if (!startRow || !endRow) return null;

        const columns = compact(range.columns.map(it => gridModel.getColumn(it.getColId())));
        if (isEmpty(columns)) return null;

        const startOrdinal = this.toOrdinal(startRow, agApi),
            endOrdinal = this.toOrdinal(endRow, agApi),
            records: StoreRecord[] = [];
        for (
            let i = Math.min(startOrdinal, endOrdinal);
            i <= Math.max(startOrdinal, endOrdinal);
            i++
        ) {
            // Skip group rows, which have no data, and rows an app pins, whose data is not a record.
            const data = this.nodeAtOrdinal(i, agApi)?.data;
            if (data instanceof StoreRecord) records.push(data);
        }

        return {records, columns};
    }

    private readAgActiveCell(): GridCell {
        const {gridModel} = this,
            {agApi} = gridModel,
            range = last(agApi?.getCellRanges());
        if (!range?.startRow) return null;

        const data = this.nodeAt(range.startRow, agApi)?.data,
            column = gridModel.getColumn(range.startColumn.getColId());
        return data instanceof StoreRecord && column ? {record: data, column} : null;
    }

    // Rows in display order: pinned top, then body, then pinned bottom.
    private toOrdinal({rowIndex, rowPinned}: RowPosition, agApi: GridApi): number {
        if (rowPinned === 'top') return rowIndex;
        const topCount = agApi.getPinnedTopRowCount();
        if (!rowPinned) return topCount + rowIndex;
        return topCount + agApi.getDisplayedRowCount() + rowIndex;
    }

    private nodeAtOrdinal(ordinal: number, agApi: GridApi): IRowNode {
        const topCount = agApi.getPinnedTopRowCount(),
            bodyCount = agApi.getDisplayedRowCount();
        if (ordinal < topCount) return agApi.getPinnedTopRow(ordinal);
        if (ordinal < topCount + bodyCount) return agApi.getDisplayedRowAtIndex(ordinal - topCount);
        return agApi.getPinnedBottomRow(ordinal - topCount - bodyCount);
    }

    private nodeAt({rowIndex, rowPinned}: RowPosition, agApi: GridApi): IRowNode {
        if (rowPinned === 'top') return agApi.getPinnedTopRow(rowIndex);
        if (rowPinned === 'bottom') return agApi.getPinnedBottomRow(rowIndex);
        return agApi.getDisplayedRowAtIndex(rowIndex);
    }
}

interface RangeKeys {
    recordIds: Set<StoreRecordId>;
    colIds: Set<string>;
}
