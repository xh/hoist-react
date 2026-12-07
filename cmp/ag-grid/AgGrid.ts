/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {frame, placeholder} from '@xh/hoist/cmp/layout';
import type {HoistProps, LayoutProps, TestSupportProps} from '@xh/hoist/core';
import {createElement, hoistCmp, HoistModel, lookup, useLocalModel, uses, XH} from '@xh/hoist/core';
import type {GridOptions} from '@xh/hoist/kit/ag-grid';
import {AgGridReact} from '@xh/hoist/kit/ag-grid';
import {logError} from '@xh/hoist/utils/js';
import {splitLayoutProps, useComposedRefs} from '@xh/hoist/utils/react';
import classNames from 'classnames';
import type {CSSProperties} from 'react';
import './AgGrid.scss';
import {AgGridModel} from './AgGridModel';

export interface AgGridProps
    extends HoistProps<AgGridModel>, GridOptions, LayoutProps, TestSupportProps {}

/**
 * Low-level escape hatch for direct use of ag-Grid - most applications should use the standard
 * Hoist {@link Grid} component and {@link GridModel} instead.
 *
 * This minimal wrapper around AgGridReact provides Hoist theming/styling, layout support, and
 * an {@link AgGridModel} for access to the ag-Grid APIs. All ag-Grid Grid Properties can be
 * passed as props directly. It is intended for advanced use cases that require ag-Grid features
 * not yet exposed by the managed Hoist Grid layer (most notably pivoting).
 *
 * @see Grid
 * @see GridModel
 */
export const [AgGrid, agGrid] = hoistCmp.withFactory<AgGridProps>({
    displayName: 'AgGrid',
    className: 'xh-ag-grid',
    model: uses(AgGridModel),

    render({model, className, testId, ...props}, ref) {
        if (!AgGridReact) {
            logError(
                'AG Grid not imported/licensed by this app - import and register modules in Bootstrap.ts. See the XH Toolbox app for an example.',
                AgGrid
            );
            return placeholder('ag-Grid library not available.');
        }

        const [layoutProps, agProps] = splitLayoutProps(props),
            {
                sizingMode,
                showHover,
                rowBorders,
                stripeRows,
                cellBorders,
                showCellFocus,
                hideHeaders,
                agTheme
            } = model,
            {isDesktop} = XH;

        const impl = useLocalModel(AgGridLocalModel),
            frameRef = useComposedRefs(ref, impl.wheelAxisLockRef);

        return frame({
            ref: frameRef,
            style: {
                '--ag-row-height': `${impl.rowHeight}px`,
                '--ag-header-height': `${impl.headerHeight}px`
            } as CSSProperties,
            className: classNames(
                className,
                `xh-ag-grid--${sizingMode}`,
                rowBorders ? 'xh-ag-grid--row-borders' : 'xh-ag-grid--no-row-borders',
                stripeRows ? 'xh-ag-grid--stripe-rows' : 'xh-ag-grid--no-stripe-rows',
                cellBorders ? 'xh-ag-grid--cell-borders' : 'xh-ag-grid--no-cell-borders',
                showCellFocus ? 'xh-ag-grid--show-cell-focus' : 'xh-ag-grid--no-cell-focus',
                isDesktop && showHover ? 'xh-ag-grid--show-hover' : 'xh-ag-grid--no-hover',
                hideHeaders ? 'xh-ag-grid--hide-headers' : null
            ),
            ...layoutProps,
            testId,
            children: createElement(AgGridReact, {
                ...AgGridCmp.DEFAULT_PROPS,
                // Default some ag-grid props, but allow overriding.
                theme: agTheme,
                getRowHeight: impl.getRowHeight,
                rowHeight: impl.rowHeight,
                headerHeight: impl.headerHeight,
                // Pass others on directly.
                ...agProps,

                // These handlers are overridden, but also delegate to props passed
                onGridReady: impl.noteGridReady
            })
        });
    }
});

(function (AgGrid: any) {
    /**
     * Row heights (in pixels) enumerated here and available for global override if required
     * by stomping on these values directly. To override for individual grids, supply a custom
     * `getRowHeight` function as a direct prop to this component, or via `Grid.agOptions`.
     *
     * The sizing modes come in two pairs. Tiny and compact share a text size, as do standard and
     * large. Within a pair, the modes differ by these heights and by cell padding.
     */
    AgGrid.ROW_HEIGHTS = {large: 30, standard: 26, compact: 20, tiny: 16};
    AgGrid.ROW_HEIGHTS_MOBILE = {large: 38, standard: 34, compact: 30, tiny: 26};
    AgGrid.getRowHeightForSizingMode = mode =>
        (XH.isMobileApp ? AgGrid.ROW_HEIGHTS_MOBILE : AgGrid.ROW_HEIGHTS)[mode];

    /**
     * Full-width group row heights (in pixels). To override for individual grids, use
     * `GridModel.groupRowHeight`. Group rows that do not use the full width of the row will take the
     * same height as the data rows.
     */
    AgGrid.GROUP_ROW_HEIGHTS = {large: 26, standard: 24, compact: 20, tiny: 16};
    AgGrid.GROUP_ROW_HEIGHTS_MOBILE = {large: 38, standard: 34, compact: 30, tiny: 26};
    AgGrid.getGroupRowHeightForSizingMode = mode =>
        (XH.isMobileApp ? AgGrid.GROUP_ROW_HEIGHTS_MOBILE : AgGrid.GROUP_ROW_HEIGHTS)[mode];

    /**
     * Header heights (in pixels). The grid draws a 1px line under the header on top of this
     * height, so a desktop header takes 32, 28, 24 or 20px. Those match the bars beside a grid: a
     * standard header lines up with a compact panel header or compact toolbar at 28px.
     */
    AgGrid.HEADER_HEIGHTS = {large: 31, standard: 27, compact: 23, tiny: 19};
    AgGrid.HEADER_HEIGHTS_MOBILE = {large: 42, standard: 38, compact: 34, tiny: 30};
    AgGrid.getHeaderHeightForSizingMode = mode =>
        (XH.isMobileApp ? AgGrid.HEADER_HEIGHTS_MOBILE : AgGrid.HEADER_HEIGHTS)[mode];

    /**
     * Default props to apply to all instances of the AgGrid Component in this application.
     *
     * Note that these settings will be overridden by any values provided by the application
     * to any particular grid instance.
     */
    AgGrid.DEFAULT_PROPS = {};
})(AgGrid);

const AgGridCmp = AgGrid as any;

class AgGridLocalModel extends HoistModel {
    override xhImpl = true;

    @lookup(AgGridModel) model: AgGridModel;

    get rowHeight(): number {
        const {rowHeight} = this.componentProps;
        return rowHeight ?? AgGridCmp.getRowHeightForSizingMode(this.model.sizingMode);
    }

    get headerHeight(): number {
        const {headerHeight} = this.componentProps,
            {hideHeaders, sizingMode} = this.model;
        return (
            headerHeight ?? (hideHeaders ? 0 : AgGridCmp.getHeaderHeightForSizingMode(sizingMode))
        );
    }

    // Only full-width group rows differ from `rowHeight` - otherwise pass no function, so ag-Grid
    // sizes every row from `rowHeight` without per-row calls or estimated heights.
    get getRowHeight(): GridOptions['getRowHeight'] {
        return this.componentProps.groupDisplayType === 'groupRows'
            ? this.groupRowsGetRowHeight
            : null;
    }

    private groupRowsGetRowHeight = ({node}) =>
        node.group
            ? AgGridCmp.getGroupRowHeightForSizingMode(this.model.sizingMode)
            : this.rowHeight;

    // Lock each wheel event to its dominant axis, to stop trackpad gestures scrolling diagonally.
    // Remove once fixed upstream - https://github.com/ag-grid/ag-grid/issues/15905
    wheelAxisLockRef = (el: HTMLElement) => {
        if (!el) return;
        el.addEventListener('wheel', this.onWheel, {passive: false});
        return () => el.removeEventListener('wheel', this.onWheel);
    };

    private onWheel = (e: WheelEvent) => {
        const {deltaX, deltaY, deltaMode, ctrlKey, defaultPrevented, currentTarget, target} = e;
        if (!deltaX || !deltaY || deltaMode || ctrlKey || defaultPrevented) return;

        const viewport = (target as Element).closest?.('.ag-grid-viewport');
        if (!viewport || !(currentTarget as Element).contains(viewport)) return;

        e.preventDefault();
        Math.abs(deltaX) > Math.abs(deltaY)
            ? viewport.scrollBy({left: deltaX})
            : viewport.scrollBy({top: deltaY});
    };

    noteGridReady = agParams => {
        this.model.handleGridReady(agParams);
        this.componentProps.onGridReady?.(agParams);
    };

    override destroy() {
        this.model?.handleGridUnmount();
        super.destroy();
    }
}
