/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

import type {GridModel} from '../GridModel';

import type {CellPosition, IRowNode, NavigateToNextCellParams} from '@xh/hoist/kit/ag-grid';

/**
 * Add support for row based navigation to GridModel.
 */
export class RowKeyNavSupport {
    gridModel: GridModel;

    constructor(gridModel: GridModel) {
        this.gridModel = gridModel;
    }

    navigateToNextCell(agParams: NavigateToNextCellParams): CellPosition {
        const {gridModel} = this,
            {selModel, agGridModel} = gridModel,
            {agApi, showCellFocus} = agGridModel,
            {nextCellPosition, previousCellPosition, event, key} = agParams,
            shiftKey = event.shiftKey,
            nextIndex = nextCellPosition?.rowIndex ?? null,
            prevIndex = previousCellPosition?.rowIndex ?? null,
            prevColumn = gridModel.getColumn(previousCellPosition?.column.getColId()),
            prevNode = prevIndex != null ? agApi.getDisplayedRowAtIndex(prevIndex) : null,
            prevNodeIsParent = prevNode && prevNode.allChildrenCount,
            // Cell selection always outlines the focused cell, whatever `showCellFocus` says.
            showsCellFocus = showCellFocus || gridModel.cellSelectionModel?.isEnabled,
            canExpandCollapse = prevNodeIsParent && (!showsCellFocus || prevColumn?.isTreeColumn);

        switch (key) {
            case 'ArrowDown':
            case 'ArrowUp':
                if (nextIndex != null) {
                    const isUp = key === 'ArrowUp';

                    // agGrid can weirdly wrap focus when bottom summary present - prevent that
                    if (isUp !== nextIndex < prevIndex) return previousCellPosition;

                    // If selection is enabled, want to sync up-down movement with that - except in
                    // cell mode, where arrows move between cells.
                    if (selModel.isEnabled && !gridModel.cellSelectionModel?.isCellMode) {
                        const nextNode = this.findNextSelectable(nextIndex, isUp, agApi);
                        if (!nextNode) return previousCellPosition;

                        nextCellPosition.rowIndex = nextNode.rowIndex;
                        this.moveSelection(prevNode, nextNode, shiftKey);
                    }
                }

                return nextCellPosition;
            case 'ArrowLeft':
                if (canExpandCollapse && prevNode.expanded) {
                    prevNode.setExpanded(false);
                    return;
                }
                return nextCellPosition;
            case 'ArrowRight':
                if (canExpandCollapse && !prevNode.expanded) {
                    prevNode.setExpanded(true);
                    return;
                }
                return nextCellPosition;
            default:
        }
    }

    /**
     * Extend or shrink the selected rows by one row, and move the focused cell with it. For
     * Shift+Up/Down with cell selection on, where ag-Grid would extend a cell range instead.
     */
    extendRowSelection(isUp: boolean) {
        const {agApi, cellSelectionModel} = this.gridModel,
            focused = agApi.getFocusedCell();
        if (!focused || focused.rowPinned) return;

        const prevNode = agApi.getDisplayedRowAtIndex(focused.rowIndex),
            nextNode = this.findNextSelectable(focused.rowIndex + (isUp ? -1 : 1), isUp, agApi);
        if (!prevNode || !nextNode) return;

        this.moveSelection(prevNode, nextNode, true);
        agApi.ensureIndexVisible(nextNode.rowIndex);
        cellSelectionModel.focusCell(
            {rowIndex: nextNode.rowIndex, rowPinned: null},
            focused.column
        );
    }

    private moveSelection(prevNode: IRowNode, nextNode: IRowNode, extend: boolean) {
        if (!extend || !prevNode?.isSelected()) {
            // 0) Simple move of selection
            nextNode.setSelected(true, true);
        } else if (!nextNode.isSelected()) {
            // 1) Extend multi-selection.
            nextNode.setSelected(true, false);
        } else {
            // 2) Shrink multi-selection.
            prevNode.setSelected(false, false);
        }
    }

    findNextSelectable(index, isUp, agApi) {
        const count = agApi.getDisplayedRowCount();
        while (index >= 0 && index < count) {
            const node = agApi.getDisplayedRowAtIndex(index);
            if (node?.selectable) return node;
            index = index + (isUp ? -1 : 1);
        }
        return null;
    }
}
