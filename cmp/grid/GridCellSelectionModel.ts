/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {AgColumn, CellRange, GridApi, IRowNode, RowPosition} from '@xh/hoist/kit/ag-grid';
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
 * Users select ranges of cells by clicking, dragging, Shift+clicking and Shift+arrowing. In
 * `multipleRanges` mode, they add further ranges with Ctrl/Cmd+click. Ctrl/Cmd+C copies the
 * selected cells.
 *
 * With `selModel` enabled, the grid is in row mode or cell mode - see `isCellMode`. Each mode works
 * as a grid with only that kind of selection does.
 *
 * Ranges are cleared when the rows a range covers change - after a sort, filter, expand, `groupBy`
 * or data change - which keeps the active cell selected if its record is still displayed. They are
 * also cleared when columns are shown, hidden, pinned or moved or a column group expands or
 * collapses, and in cell mode when app code selects a record. Ranges are kept through in-place
 * value updates, including a `loadData()` that only changes values, with `ranges` updated to the
 * latest records. Clearing the ranges returns to row mode.
 *
 * Requires ag-Grid Enterprise with `CellSelectionModule` registered. Desktop only.
 */
export class GridCellSelectionModel extends HoistModel {
    override xhImpl = true;

    readonly gridModel: GridModel;

    /** How many ranges a user can select at once - see `GridConfig.cellSelectionModel`. */
    readonly mode: 'singleRange' | 'multipleRanges';

    /**
     * True when cell selection is active in the rendered grid. False until a `Grid` component
     * renders this model, and if ag-Grid's `CellSelectionModule` is not registered.
     */
    @observable accessor isEnabled: boolean = false;

    /**
     * True in cell mode, where gestures select cells and no row is selected. With `selModel`
     * enabled, the grid starts in row mode, where gestures select rows and `ranges` holds only the
     * focused cell, if its row is selected. Dragging across cells, Shift+Left/Right and a
     * `selectRangeAsync()` of more than one cell enter cell mode. A plain click, Esc, a
     * `selectRangeAsync()` of one cell, and clearing the ranges return to row mode. Without
     * `selModel`, the grid is always in cell mode.
     */
    get isCellMode(): boolean {
        return this.isEnabled && (!this.gridModel.selModel.isEnabled || this.isCellModeOn);
    }

    /**
     * Selected ranges, oldest first. The last range is the newest. In row mode, the focused cell if
     * its row is selected, else empty.
     */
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

    constructor(gridModel: GridModel, mode: 'singleRange' | 'multipleRanges') {
        super();
        this.gridModel = gridModel;
        this.mode = mode;
        const {selModel} = gridModel;

        this.addReaction(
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
                    if (!this.isCellMode) {
                        this.syncRanges();
                    } else if (!selModel.isEmpty) {
                        this.clear();
                    }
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
     * columns between them. A range of one cell selects its row, as a click does.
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
        if (!coversMultipleCells(agApi.getCellRanges())) this.leaveCellMode();
        // ag-Grid reports the change asynchronously - read it now, so this resolves with it done.
        this.noteAgRangesChanged({started: true, finished: true});
    }

    //------------------------
    // Grid integration
    //------------------------
    /**
     * Read the ranges from ag-Grid, entering cell mode when a gesture reaches a second cell. Called
     * by `Grid` on each ag-Grid `cellSelectionChanged` event, passing its `started` and `finished`
     * flags.
     * @internal
     */
    @action
    noteAgRangesChanged(opts: {started: boolean; finished: boolean}) {
        if (!this.isEnabled) return;
        const {started, finished} = opts;
        this.isDragging = !finished;
        if (!this.isCellMode && coversMultipleCells(this.gridModel.agApi?.getCellRanges() ?? [])) {
            this.enterCellMode();
        }

        // ag-Grid reports each cell crossed during a drag. The drag cannot move the start of the
        // range, so the ranges are read only as it starts and ends.
        if (!started && !finished) return;
        this.syncRanges();
    }

    /**
     * Apply the mode rules to a press on a cell, after ag-Grid has handled it. In row mode, a Shift
     * or Ctrl/Cmd+click selects rows - put back the range ag-Grid extended, or added, on the
     * clicked cell. In cell mode, a plain click returns to row mode.
     * @internal
     */
    notePointerDown(evt: PointerEvent) {
        const {agApi, selModel} = this.gridModel,
            range = last(agApi?.getCellRanges()),
            isModified = evt.shiftKey || evt.ctrlKey || evt.metaKey;
        if (
            !this.isEnabled ||
            !selModel.isEnabled ||
            evt.button !== 0 ||
            !range?.startRow ||
            !range.endRow ||
            !(evt.target as Element).closest?.('.ag-cell')
        ) {
            return;
        }

        if (this.isCellMode) {
            // Clearing the ranges returns to row mode, where the click then selects the row.
            if (!isModified) this.setRanges([]);
        } else if (evt.shiftKey) {
            const {columns, startColumn} = range;
            this.focusCell(range.endRow, columns[0] === startColumn ? last(columns) : columns[0]);
        } else if (isModified) {
            this.focusCell(range.startRow, range.startColumn);
        }
    }

    /**
     * Focus a cell and make it the only selected cell.
     * @internal
     */
    focusCell({rowIndex, rowPinned}: RowPosition, column: AgColumn | string) {
        const {agApi} = this.gridModel,
            colId = isString(column) ? column : column.getColId();
        agApi.clearCellSelection();
        agApi.addCellRange({
            rowStartIndex: rowIndex,
            rowStartPinned: rowPinned,
            rowEndIndex: rowIndex,
            rowEndPinned: rowPinned,
            columns: [colId]
        });
        agApi.setFocusedCell(rowIndex, colId, rowPinned);
    }

    /**
     * Return to row mode on the `activeCell`, selecting its row. For Esc in cell mode.
     * @internal
     */
    @action
    exitCellMode() {
        if (!this.isCellModeOn) return;
        const range = last(this.gridModel.agApi?.getCellRanges());
        if (range?.startRow) this.focusCell(range.startRow, range.startColumn);
        this.leaveCellMode();
    }

    /**
     * Re-read the ranges after ag-Grid rows change. If any range now covers different rows - after
     * a sort, filter, expand or data change - clears the ranges but keeps the active cell, see
     * `keepActiveCell()`. Otherwise picks up the latest record instances for in-place updates.
     * Skipped during a drag, which re-reads the ranges as it ends.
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
            this.keepActiveCell();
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
    // Record and column ids of each of `ranges`, for constant-time lookups.
    private rangeKeys: RangeKeys[] = [];

    // True between the start and end of a drag, while `ranges` holds the range as the drag started.
    private isDragging = false;

    // True in cell mode, with `selModel` enabled - see `isCellMode`.
    @observable private accessor isCellModeOn = false;

    @action
    private enterCellMode() {
        this.isCellModeOn = true;
        this.gridModel.selModel.clear();
    }

    @action
    private leaveCellMode() {
        this.isCellModeOn = false;
        this.selectActiveRow();
        this.syncRanges();
    }

    // Read the ranges from ag-Grid. Row mode keeps only a focused cell in a selected row. Run on
    // both range and row selection changes, as ag-Grid reports them in either order.
    @action
    private syncRanges() {
        const ranges = this.readAgRanges(),
            activeCell = this.readAgActiveCell(),
            {selectedIds} = this.gridModel.selModel;
        if (this.isCellMode || (activeCell && selectedIds.includes(activeCell.record.id))) {
            this.setRanges(ranges, activeCell);
        } else {
            this.setRanges([]);
        }
    }

    // A range belongs to rows by position, so it clears when they move. The active cell belongs to
    // its record, so select it again where that record is now, if displayed. In cell mode, also
    // select its row, as Esc does.
    private keepActiveCell() {
        const {activeCell, isCellMode, gridModel} = this,
            {agApi, selModel} = gridModel,
            node = activeCell ? agApi.getRowNode(activeCell.record.agId) : null;
        this.clear();
        if (!node?.displayed || node.rowIndex == null) return;

        if (isCellMode && selModel.isEnabled) selModel.select(activeCell.record);
        this.focusCell(node as RowPosition, activeCell.column.colId);
    }

    // Clearing the ranges returns to row mode.
    @action
    private setRanges(ranges: GridCellRange[], activeCell: GridCell = null) {
        if (isEmpty(ranges)) this.isCellModeOn = false;
        if (isEmpty(ranges) && isEmpty(this.ranges)) return;
        this.rangeKeys = ranges.map(({records, columns}) => ({
            recordIds: new Set(records.map(it => it.id)),
            colIds: new Set(columns.map(it => it.colId))
        }));
        this.ranges = ranges;
        this.activeCell = activeCell;
    }

    // Select the row of the active cell. A pinned row, or a group row, selects nothing, as a click
    // there does.
    private selectActiveRow() {
        const {agApi, selModel} = this.gridModel,
            startRow = last(agApi?.getCellRanges())?.startRow;
        if (!selModel.isEnabled || !startRow) return;
        selModel.select(this.getSelectableId(startRow, agApi) ?? []);
    }

    private getSelectableId(row: RowPosition, agApi: GridApi): StoreRecordId {
        if (row.rowPinned) return null;
        const data = this.nodeAt(row, agApi)?.data;
        return data instanceof StoreRecord ? data.id : null;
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

function coversMultipleCells(agRanges: CellRange[]): boolean {
    if (agRanges.length > 1) return true;
    const [range] = agRanges;
    if (!range) return false;
    const {startRow, endRow, columns} = range;
    return columns.length > 1 || !startRow || !endRow || !isSameRow(startRow, endRow);
}

function isSameRow(a: RowPosition, b: RowPosition): boolean {
    return a.rowIndex === b.rowIndex && (a.rowPinned ?? null) === (b.rowPinned ?? null);
}
