/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PostProcessPopupParams} from '@xh/hoist/kit/ag-grid';

const ROW_GAP = 4;

/**
 * Move an open cell tooltip clear of its row: below the row while it fits in the window, else
 * above it. ag-Grid opens it under the pointer and keeps it in the window, which puts it over the
 * row it describes near the window's foot.
 * @internal
 */
export function placeRowTooltip({type, ePopup, mouseEvent, eventSource}: PostProcessPopupParams) {
    if (type !== 'tooltip') return;
    const row = ((mouseEvent?.target ?? eventSource) as Element)?.closest?.('.ag-row');
    if (!row) return;

    const {top, bottom} = row.getBoundingClientRect(),
        height = ePopup.offsetHeight,
        below = bottom + ROW_GAP,
        above = top - ROW_GAP - height,
        target = below + height <= window.innerHeight ? below : above >= 0 ? above : null;
    if (target == null) return;

    const shift = target - ePopup.getBoundingClientRect().top;
    ePopup.style.top = `${parseFloat(ePopup.style.top) + shift}px`;
}
