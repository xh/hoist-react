/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {DataViewModel} from '@xh/hoist/cmp/dataview';
import {getSearchTextGetters, isHeaderMatch} from '@xh/hoist/cmp/grid/impl/FindUtils';
import {ZoneGridModel} from '@xh/hoist/cmp/zoneGrid';
import type {FilterMatchMode, StoreRecord, StoreRecordId} from '@xh/hoist/data';
import {getFilterRegex} from '@xh/hoist/data';
import type {AgColumn, CellFocusedEvent, GridApi, IRowNode} from '@xh/hoist/kit/ag-grid';
import {action, compareStructural, computed, observable, observableRef} from '@xh/hoist/mobx';
import {compact, findLastIndex, isEmpty, isEqual, min, sortBy} from 'lodash';
import {BaseGridFindImplModel} from './BaseGridFindImplModel';

/** A match - a column header if `record` is null, else the cell of that record and column. */
interface FindMatch {
    colId: string;
    record: StoreRecord;
}

/**
 * Position in the grid's display order, compared row first: headers are row -1, then the body rows
 * in order. A column of -1 is the start of a row.
 */
type FindKey = [row: number, col: number];

/**
 * Impl model for `GridFindField` in `cells` mode - finds matching cells, and column headers if
 * `includeHeaders` is set, and moves between them, as Excel's Find does, selecting each matching
 * cell. Requires `GridConfig.cellSelectionModel`.
 *
 * Matches run in one sequence, as in Excel, where headers are the cells of the first row: matching
 * headers first, then matching cells row by row, left to right. Columns hidden by a collapsed
 * column group are searched in their place, and a step to one expands the group. Cells match on
 * their raw value, or for a date, the text shown.
 * @internal
 */
export class GridCellFindImplModel extends BaseGridFindImplModel {
    get matchMode(): FilterMatchMode {
        return this.componentProps.matchMode ?? 'any';
    }

    get includeHeaders(): boolean {
        return !!this.componentProps.includeHeaders;
    }

    @computed
    get hasResults(): boolean {
        return !isEmpty(this.matches);
    }

    get countLabel(): string {
        const {matches, activeIdx} = this;
        if (!this.hasQuery || !matches) return null;
        return `${activeIdx == null ? 0 : activeIdx + 1}/${matches.length}`;
    }

    get activeMatch(): FindMatch {
        const {matches, activeIdx} = this;
        return activeIdx == null ? null : (matches?.[activeIdx] ?? null);
    }

    override onLinked() {
        super.onLinked();
        const {innerGridModel} = this;
        if (!innerGridModel) {
            this.logError("No GridModel available. Provide via a 'gridModel' prop, or context.");
            return;
        }
        const {boundModel} = this;
        if (boundModel instanceof ZoneGridModel || boundModel instanceof DataViewModel) {
            this.logError("Mode 'cells' supports GridModel and CubeGridModel only.");
            return;
        }
        if (!innerGridModel.cellSelectionModel) {
            this.logError("Mode 'cells' requires GridConfig.cellSelectionModel.");
            return;
        }

        this.addReaction(
            {
                track: () => this.query,
                run: () => this.updateMatches(true),
                debounce: this.queryBuffer
            },
            {
                // Rows or columns that change in content, order or visibility change the matches.
                track: () => [
                    innerGridModel.agApi,
                    innerGridModel.cellSelectionModel.isEnabled,
                    innerGridModel.store.records,
                    innerGridModel.sortBy,
                    innerGridModel.groupBy,
                    innerGridModel.columns,
                    innerGridModel.columnState,
                    innerGridModel.columnGroupState
                ],
                run: () => this.updateMatches(false),
                equals: 'shallow',
                debounce: this.queryBuffer
            },
            {
                track: () => innerGridModel.agApi,
                run: agApi => this.listenForFocus(agApi),
                fireImmediately: true
            },
            {
                track: () => [
                    this.includeFields,
                    this.excludeFields,
                    this.matchMode,
                    this.includeHeaders
                ],
                run: () => this.updateMatches(false),
                equals: compareStructural
            }
        );
    }

    selectNext() {
        this.step(true);
    }

    selectPrev() {
        this.step(false);
    }

    /**
     * Clear the query and focus the active match - its cell, or for a header, the cell of that
     * column in the focused row (else the first row).
     */
    @action
    endFind() {
        const match = this.activeMatch,
            agApi = this.innerGridModel?.agApi;

        this.query = null;
        this.clearMatches();
        if (!agApi || !match) return;

        const rowIndex = agApi.getFocusedCell()?.rowIndex ?? 0;

        if (match.record) {
            const node = agApi.getRowNode(match.record.agId);
            if (node?.rowIndex != null) {
                agApi.ensureIndexVisible(node.rowIndex);
                agApi.setFocusedCell(node.rowIndex, match.colId);
            }
        } else if (agApi.getDisplayedRowCount()) {
            agApi.ensureIndexVisible(rowIndex);
            agApi.setFocusedCell(rowIndex, match.colId);
        }
    }

    override destroy() {
        this.clearMatches();
        this.listenForFocus(null);
        super.destroy();
    }

    //------------------------
    // Implementation State
    //------------------------
    // Matches in display order, or null if no query is applied.
    @observableRef private accessor matches: FindMatch[] = null;

    // Index into `matches` of the active match, or null if none is active.
    @observable private accessor activeIdx: number = null;

    // Display-order positions of the records and columns searched by the latest update.
    private rowOrdinals = new Map<StoreRecordId, number>();
    private colOrdinals = new Map<string, number>();

    // The group row the user last focused, until they focus another row or Find moves to a match.
    private focusedGroupRow: IRowNode = null;
    private focusApi: GridApi = null;

    //------------------------
    // Matching
    //------------------------
    /**
     * Find the matches for the current query. A new query moves to its first match from the
     * focused cell. Otherwise the grid has changed, and the active match is kept if it still
     * matches.
     */
    @action
    private updateMatches(isNewQuery: boolean) {
        const {query, innerGridModel: gridModel} = this,
            agApi = gridModel?.agApi;
        // Find nothing without ag-Grid Enterprise, as a match is shown by selecting it as a range.
        if (!query || !agApi || !gridModel.cellSelectionModel.isEnabled) {
            this.clearMatches();
            return;
        }

        const regex = getFilterRegex(query, this.matchMode),
            agColumns = this.getAgColumns(),
            activeFields = new Set(this.getActiveFields()),
            columns = compact(agColumns.map(it => gridModel.getColumn(it.getColId()))).filter(it =>
                activeFields.has(it.field)
            ),
            searchedIds = new Set(columns.map(it => it.colId)),
            {store} = gridModel,
            getters = columns.map(it => getSearchTextGetters(it.field, store, [it])),
            records = gridModel.getSortedRecords(),
            prevActive = this.activeMatch,
            matches: FindMatch[] = [];

        if (this.includeHeaders) {
            agColumns.forEach(it => {
                const colId = it.getColId();
                if (searchedIds.has(colId) && this.headerMatches(it, regex)) {
                    matches.push({colId, record: null});
                }
            });
        }
        records.forEach(record => {
            columns.forEach((column, idx) => {
                if (getters[idx].some(fn => regex.test(fn(record)))) {
                    matches.push({colId: column.colId, record});
                }
            });
        });

        this.colOrdinals = new Map(agColumns.map((it, idx) => [it.getColId(), idx]));
        this.rowOrdinals = new Map(records.map((it, idx) => [it.id, idx]));
        this.matches = matches;

        if (isNewQuery) {
            // Stay on the active match while the user refines the query, unless they have moved.
            this.setActive(this.findFrom(this.getAnchorKey(prevActive), true, true), true);
        } else {
            const idx = prevActive ? matches.findIndex(it => isSameMatch(it, prevActive)) : -1;
            this.setActive(idx >= 0 ? idx : null, false);
        }
    }

    /**
     * The grid's visible columns in display order, pinned left first and pinned right last. This
     * includes columns that a collapsed column group hides, which ag-Grid does not display.
     */
    private getAgColumns(): AgColumn[] {
        const cols = this.innerGridModel.agApi.getAllGridColumns().filter(it => it.isVisible());
        return sortBy(cols, it =>
            it.getPinned() === 'left' ? 0 : it.getPinned() === 'right' ? 2 : 1
        );
    }

    // True if the column's header, or that of any group above it, matches.
    private headerMatches(agColumn: AgColumn, regex: RegExp): boolean {
        const groupIds = [];
        for (let group = agColumn.getOriginalParent(); group; group = group.getOriginalParent()) {
            if (!group.isPadding()) groupIds.push(group.getGroupId());
        }
        return isHeaderMatch(this.innerGridModel, agColumn.getColId(), groupIds, regex);
    }

    @action
    private clearMatches() {
        this.matches = null;
        this.rowOrdinals = new Map();
        this.colOrdinals = new Map();
        this.setActive(null, false);
    }

    //------------------------
    // Moving between matches
    //------------------------
    /**
     * Move to the next or previous match - after the active match, or after the cell the user
     * last selected if they have moved since, as Excel steps from the active cell.
     */
    private step(forward: boolean) {
        const {matches, activeIdx, activeMatch} = this;
        if (isEmpty(matches)) return;

        const anchor = this.getAnchorKey(activeMatch),
            idx =
                activeMatch && isEqual(anchor, this.keyOf(activeMatch))
                    ? (activeIdx + (forward ? 1 : -1) + matches.length) % matches.length
                    : this.findFrom(anchor, forward, false);
        this.setActive(idx, true);
    }

    /**
     * Index of the first match after the anchor, or with `forward` false, the last match before
     * it - wrapping at either end. With no anchor, the first or last match.
     *
     * @param inclusive - true to accept a match at the anchor itself.
     */
    private findFrom(anchor: FindKey, forward: boolean, inclusive: boolean): number {
        const {matches} = this;
        if (isEmpty(matches)) return null;
        if (!anchor) return forward ? 0 : matches.length - 1;

        if (forward) {
            const idx = matches.findIndex(it => {
                const cmp = compareKeys(this.keyOf(it), anchor);
                return inclusive ? cmp >= 0 : cmp > 0;
            });
            return idx >= 0 ? idx : 0;
        }

        const idx = findLastIndex(matches, it => compareKeys(this.keyOf(it), anchor) < 0);
        return idx >= 0 ? idx : matches.length - 1;
    }

    private keyOf({record, colId}: FindMatch): FindKey {
        const col = this.colOrdinals.get(colId) ?? -1;
        return record ? [this.rowOrdinals.get(record.id) ?? -1, col] : [-1, col];
    }

    // Key of the grid's active cell, else of a group row the user focused, else of the active
    // match, else the start of the selected row, else null. The active cell moves when the user
    // selects another cell. A group row is a full-width row, so a click on it focuses it but starts
    // no range. It sits above its first record, so anchors at the start of that record's row.
    private getAnchorKey(activeMatch: FindMatch): FindKey {
        const {rowOrdinals, colOrdinals, innerGridModel} = this,
            {activeCell} = innerGridModel.cellSelectionModel;
        if (activeCell) {
            const row = rowOrdinals.get(activeCell.record.id);
            if (row != null) return [row, colOrdinals.get(activeCell.column.colId) ?? -1];
        }
        const groupRow = this.getFocusedGroupRowOrdinal();
        if (groupRow != null) return [groupRow, -1];
        if (activeMatch) return this.keyOf(activeMatch);

        const record = innerGridModel.selectedRecord,
            row = record ? rowOrdinals.get(record.id) : null;
        return row != null ? [row, -1] : null;
    }

    // Display-order position of the first record under the group row the user focused.
    private getFocusedGroupRowOrdinal(): number {
        const ordinals = (this.focusedGroupRow?.allLeafChildren ?? []).map(it =>
            this.rowOrdinals.get(it.data?.id)
        );
        return min(ordinals.filter(it => it != null)) ?? null;
    }

    // Track the row the user focuses in the grid, moving the listener to each new agApi.
    private listenForFocus(agApi: GridApi) {
        const {focusApi} = this;
        if (focusApi && !focusApi.isDestroyed()) {
            focusApi.removeEventListener('cellFocused', this.onCellFocused);
        }
        this.focusApi = agApi;
        this.focusedGroupRow = null;
        agApi?.addEventListener('cellFocused', this.onCellFocused);
    }

    private onCellFocused = (e: CellFocusedEvent) => {
        const node =
            e.rowIndex != null && !e.rowPinned ? e.api.getDisplayedRowAtIndex(e.rowIndex) : null;
        this.focusedGroupRow = node?.group ? node : null;
    };

    //------------------------
    // Active match and marking
    //------------------------
    /**
     * Make a match active, marking it if it is a header.
     * @param reveal - true to select the match's cell and scroll it into view, expanding any
     *      collapsed rows above it and any column group that hides its column.
     */
    @action
    private setActive(idx: number, reveal: boolean) {
        this.activeIdx = idx;
        // Find has moved, so steps go on from its match, not a group row the user focused before.
        if (reveal) this.focusedGroupRow = null;
        const match = this.activeMatch;
        this.markActiveHeader(match);
        if (match && reveal) this.revealAsync(match).catchDefault();
    }

    private async revealAsync({record, colId}: FindMatch) {
        const gridModel = this.innerGridModel;
        if (record) {
            await gridModel.cellSelectionModel.selectRangeAsync({records: record, columns: colId});
        } else {
            gridModel.cellSelectionModel.clear();
            await gridModel.ensureColumnVisibleAsync(colId);
        }
    }

    // Mark the column header of a header match with `xh-column-header--find-active`.
    private markActiveHeader(match: FindMatch) {
        const gridModel = this.innerGridModel;
        if (!gridModel) return;

        const colId = match && !match.record ? match.colId : null;
        if (colId === gridModel._findActiveHeader) return;
        gridModel._findActiveHeader = colId;
        const {agApi} = gridModel;
        if (agApi && !agApi.isDestroyed()) agApi.refreshHeader();
    }
}

function isSameMatch(a: FindMatch, b: FindMatch): boolean {
    return a.colId === b.colId && a.record?.id === b.record?.id;
}

function compareKeys([rowA, colA]: FindKey, [rowB, colB]: FindKey): number {
    return rowA !== rowB ? rowA - rowB : colA - colB;
}
