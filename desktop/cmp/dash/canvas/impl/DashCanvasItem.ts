/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {div} from '@xh/hoist/cmp/layout';
import {hoistCmp} from '@xh/hoist/core';
import {useComposedRefs} from '@xh/hoist/utils/react';
import {useLayoutEffect, useRef} from 'react';

/**
 * Element that react-grid-layout positions for each widget in a DashCanvas. RGL clones it to add
 * its own props, and appends the resize handles to its children.
 *
 * RGL puts every resize handle in the tab order - up to eight per widget. This component keeps one,
 * so that users can resize with the arrow keys without tabbing through the rest. It edits the DOM
 * because RGL supports the arrow keys on its default handles only, which take no props.
 *
 * @internal
 */
export const dashCanvasItem = hoistCmp.factory({
    displayName: 'DashCanvasItem',
    model: false,

    render(props, ref) {
        const itemRef = useRef<HTMLDivElement>(null);

        // Run on every render - RGL re-renders this element whenever its handles change.
        useLayoutEffect(() => limitHandleTabStops(itemRef.current));

        return div({...props, ref: useComposedRefs(ref, itemRef)});
    }
});

/** Leave only the corner handle in the tab order, or the right edge if there is no corner. */
function limitHandleTabStops(item: HTMLElement) {
    // RGL's default handles only - an app's own `handleComponent` sets its own tab order.
    const handles = Array.from(
            item.querySelectorAll<HTMLElement>(':scope > .react-resizable-handle[role="slider"]')
        ),
        findHandle = (axis: string) =>
            handles.find(it => it.classList.contains(`react-resizable-handle-${axis}`)),
        tabStop = findHandle('se') ?? findHandle('e');

    handles.forEach(it => (it.tabIndex = it === tabStop ? 0 : -1));
}
