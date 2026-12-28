/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {
    bottom,
    cloneLayout,
    correctBounds,
    getCompactor,
    gridBackground,
    type GridLayoutProps,
    type LayoutItem,
    reactGridLayout,
    wrapCompactor
} from '@xh/hoist/kit/react-grid-layout';
import {useComposedRefs, useOnResize} from '@xh/hoist/utils/react';
import {div, span} from '@xh/hoist/cmp/layout';
import type {HoistProps, TestSupportProps} from '@xh/hoist/core';
import {hoistCmp, refreshContextView, uses} from '@xh/hoist/core';
import {dashCanvasAddViewButton} from '@xh/hoist/desktop/cmp/button/DashCanvasAddViewButton';
import '@xh/hoist/desktop/register';
import {showContextMenu} from '@xh/hoist/desktop/cmp/contextmenu/ShowContextMenu';
import {consumeEvent, mergeDeep, TEST_ID} from '@xh/hoist/utils/js';
import classNames from 'classnames';
import {useCallback, useEffect, useRef, useState} from 'react';
import {DashCanvasModel} from './DashCanvasModel';
import {dashEmptyPrompt} from '../impl/DashEmptyPrompt';
import {dashCanvasContextMenu} from './impl/DashCanvasContextMenu';
import {dashCanvasView} from './impl/DashCanvasView';

import './DashCanvas.scss';

export interface DashCanvasProps extends HoistProps<DashCanvasModel>, TestSupportProps {
    /**
     * Optional additional configuration options to pass through to the underlying ReactGridLayout component.
     * See the RGL documentation for details:
     * {@link https://www.npmjs.com/package/react-grid-layout#api-reference}
     * Note that some ReactGridLayout props are managed directly by DashCanvas and will be overridden if provided here.
     */
    rglOptions?: Partial<GridLayoutProps>;
}

/**
 * Dashboard-style container that allows users to drag-and-drop child widgets into flexible layouts.
 *
 * Unlike its cousin {@link DashContainer}, this component scales the width only of its child
 * widgets as its overall size changes, leaving heights unchanged and scrolling internally as
 * necessary. This makes it a good candidate for report-style dashboards containing lots of content
 * that is unlikely to fit or compress nicely on smaller screens. Consider DashContainer when
 * a space-filling layout is a priority.
 *
 * @see DashCanvasModel
 */
export const [DashCanvas, dashCanvas] = hoistCmp.withFactory<DashCanvasProps>({
    displayName: 'DashCanvas',
    className: 'xh-dash-canvas',
    model: uses(DashCanvasModel),

    render({className, model, rglOptions, testId}, ref) {
        const isDraggable = !model.layoutLocked,
            isResizable = !model.layoutLocked,
            // Measure container width ourselves and hold off rendering the grid until known, so
            // widgets render once at their final size. RGL's `useContainerWidth()` renders first
            // with a placeholder width, then relays out (and animates) every widget to the actual
            // width - costly churn while a dashboard is loading.
            [width, widthRef] = useContentWidth(),
            initialWidthMeasured = width != null,
            // Make RGL's rendered height available to the grid background.
            rglHeightRef = useOnResize(rect => (model.rglHeight = rect.height), {debounce: 100}),
            onLayoutChange = useRglLayoutChangeHandler(model),
            defaultDroppedItemDims = {
                w: Math.floor(model.columns / 3),
                h: Math.floor(model.columns / 3)
            },
            // If rglOptions.compactor object is provided, set it directly before
            // mergeDeep to avoid deep merging issues.
            {compact, preventCollision} = model,
            compactor = rglOptions?.compactor
                ? rglOptions.compactor
                : compact === 'wrap'
                  ? {...wrapCompactor, preventCollision}
                  : getCompactor(compact, false, preventCollision),
            rglProps: GridLayoutProps = {
                ...mergeDeep(
                    {
                        gridConfig: {
                            cols: model.columns,
                            rowHeight: model.rowHeight,
                            margin: model.margin,
                            maxRows: model.maxRows,
                            containerPadding: model.containerPadding
                        },
                        dragConfig: {
                            enabled: isDraggable,
                            handle: '.xh-dash-tab.xh-panel > .xh-panel__inner > .xh-panel-header',
                            cancel: '.xh-button',
                            bounded: true
                        },
                        resizeConfig: {
                            enabled: isResizable,
                            handleComponent: (axis, ref) => resizeHandle({axis, ref})
                        },
                        dropConfig: {
                            enabled: model.contentLocked ? false : model.allowsDrop,
                            defaultItem: defaultDroppedItemDims,
                            onDragOver: (evt: DragEvent) => model.onDropDragOver(evt)
                        },
                        onDrop: (layout: LayoutItem[], layoutItem: LayoutItem, evt: Event) =>
                            model.onDrop(layout, layoutItem, evt),
                        compactor,
                        onLayoutChange,
                        onResizeStart: () => (model.isResizing = true),
                        onResizeStop: () => (model.isResizing = false)
                    },
                    rglOptions
                ),
                innerRef: useComposedRefs(rglOptions?.innerRef, rglHeightRef),
                layout: model.rglLayout,
                children: model.viewModels.map(vm =>
                    div({
                        key: vm.id,
                        children: dashCanvasView({model: vm})
                    })
                ),
                width
            },
            // Grid height predicted from layout, needed only until RGL reports its actual height.
            expectedHeight =
                initialWidthMeasured && model.rglHeight != null
                    ? null
                    : expectedGridHeight(rglProps);

        return refreshContextView({
            model: model.refreshContextModel,
            children: div({
                className: classNames(
                    className,
                    isDraggable ? `${className}--draggable` : null,
                    isResizable ? `${className}--resizable` : null
                ),
                ref: useComposedRefs(ref, model.ref, widthRef),
                onContextMenu: e => onContextMenu(e, model),
                children: [
                    // Until width is measured, reserve the grid's expected height so that any
                    // vertical scrollbar is already present when we measure - otherwise its later
                    // appearance narrows the canvas and triggers a second relayout of all widgets.
                    div({omit: initialWidthMeasured, style: {height: expectedHeight}}),
                    gridBackgroundCells({
                        omit:
                            !model.showGridBackground ||
                            !initialWidthMeasured ||
                            (model.isEmpty && !model.draggedInView),
                        width,
                        // Until RGL is measured, size to the expected height - the background's own
                        // default of 10 rows could overflow a short canvas and add a scrollbar.
                        height: model.rglHeight ?? expectedHeight,
                        gridConfig: rglProps.gridConfig
                    }),
                    reactGridLayout({...rglProps, omit: !initialWidthMeasured}),
                    emptyContainerOverlay({
                        omit: !initialWidthMeasured || !model.showAddViewButtonWhenEmpty
                    })
                ],
                [TEST_ID]: testId
            })
        });
    }
});

const gridBackgroundCells = hoistCmp.factory<DashCanvasModel>({
    displayName: 'DashCanvasGridBackgroundCells',
    model: uses(DashCanvasModel),
    render({width, height, gridConfig}) {
        const {cols, rowHeight, margin, containerPadding} = gridConfig;
        return gridBackground({
            className: 'xh-dash-canvas__grid-background',
            width,
            height,
            cols,
            rowHeight,
            margin,
            containerPadding,
            rows: 'auto',
            color: 'var(--xh-dash-canvas-grid-cell-color)',
            borderRadius: 0,
            // Clip to the grid - `rows: 'auto'` rounds up, and a partial extra row would overflow.
            style: {height}
        });
    }
});

const emptyContainerOverlay = hoistCmp.factory<DashCanvasModel>(({model}) => {
    const {isEmpty, emptyText} = model;
    if (!isEmpty) return null;

    return dashEmptyPrompt({
        className: 'xh-dash-canvas--empty-overlay',
        children: [div(emptyText), dashCanvasAddViewButton()]
    });
});

/**
 * Plain resize handle, rendered for each widget edge and corner that RGL enables.
 *
 * RGL 3.1 added keyboard resizing to its default handles. A widget gets up to eight of them, and
 * each is a tab stop that resizes the widget with the arrow keys. That puts too many stops between
 * widgets, so this handle leaves keyboard resizing out: it takes no focus and responds to mouse and
 * touch only. We may add keyboard resizing back later in a more limited form, such as one tab stop
 * per widget.
 */
const resizeHandle = hoistCmp.factory({
    displayName: 'DashCanvasResizeHandle',
    model: false,
    // Pass on the drag listeners that react-resizable adds to the handle.
    render({axis, ...rest}, ref) {
        return span({
            ...rest,
            ref,
            className: `react-resizable-handle react-resizable-handle-${axis}`
        });
    }
});

const onContextMenu = (e, model) => {
    const {classList} = e.target;
    if (
        classList.contains('react-grid-layout') ||
        classList.contains('react-resizable-handle') ||
        classList.contains('xh-dash-canvas')
    ) {
        const {clientX, clientY} = e,
            x = clientX + model.ref.current.scrollLeft,
            y = clientY + model.ref.current.scrollTop;

        consumeEvent(e);
        showContextMenu(
            dashCanvasContextMenu({
                dashCanvasModel: model,
                position: {x, y},
                contextMenuEvent: e
            }),
            {left: clientX, top: clientY}
        );
    }
};

/**
 * Relay RGL's layout reports to the model, skipping any that predate the model's latest layout:
 * those made in a commit that changed the `layout` prop (RGL reports what it rendered before
 * syncing to it), and those arriving after the model was written again. Adopting either reverts
 * the model's write and can loop until React error #185. RGL reports the synced layout next commit,
 * unless syncing leaves its layout unchanged - then the model keeps its uncompacted write.
 */
function useRglLayoutChangeHandler(model: DashCanvasModel) {
    const {layout} = model,
        committedLayoutRef = useRef(layout);

    // Runs after RGL's own effects, so they see the previous commit's layout here.
    useEffect(() => {
        committedLayoutRef.current = layout;
    });

    return (rglLayout: LayoutItem[]) => {
        if (layout === committedLayoutRef.current && layout === model.layout) {
            model.onRglLayoutChange(rglLayout);
        }
    };
}

/**
 * Track the content width of the canvas - measured on attach (before first paint, and even in a
 * hidden browser tab, where ResizeObserver callbacks are deferred), then on every resize. Zero
 * widths (e.g. while hidden) are skipped, but unlike `useOnResize()` a zero height is not - an
 * empty canvas in an unsized parent must still measure.
 */
function useContentWidth(): [number, (node: HTMLElement) => () => void] {
    const [width, setWidth] = useState<number>(null),
        ref = useCallback((node: HTMLElement) => {
            if (!node) return;
            const measure = () => {
                const {paddingLeft, paddingRight} = window.getComputedStyle(node),
                    newWidth =
                        node.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight);
                if (newWidth > 0) setWidth(newWidth);
            };
            measure();
            const observer = new ResizeObserver(measure);
            observer.observe(node);
            return () => observer.disconnect();
        }, []);
    return [width, ref];
}

/**
 * Height RGL will render for the given props - mirrors its internal calculation, including the
 * bounds correction and compaction it applies to the layout on first render.
 */
function expectedGridHeight({layout, compactor, gridConfig}: GridLayoutProps): number {
    const {cols, rowHeight, margin, containerPadding} = gridConfig,
        // Clone first - `correctBounds()` mutates the layout it is given.
        rows = bottom(compactor.compact(correctBounds(cloneLayout(layout), {cols}), cols)),
        // An explicit null `containerPadding` skips the model's default - RGL then uses margin.
        padY = (containerPadding ?? margin)[1];
    return Math.max(0, rows * rowHeight + (rows - 1) * margin[1] + 2 * padY);
}
