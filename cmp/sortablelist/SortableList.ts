/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import classNames from 'classnames';
import {difference, intersection, isFunction, isNil, uniq} from 'lodash';
import type {KeyboardEvent as ReactKeyboardEvent, MutableRefObject, ReactNode} from 'react';
import {useLayoutEffect, useRef, useState} from 'react';

import {div} from '@xh/hoist/cmp/layout';
import type {BoxProps, HoistModel, HoistProps} from '@xh/hoist/core';
import {hoistCmp, uses} from '@xh/hoist/core';
import {layoutProvider} from '@xh/hoist/core/impl/LayoutContext';
import {Icon} from '@xh/hoist/icon';
import type {DragEndEvent, DragOverEvent, DragStartEvent, SortableKey} from '@xh/hoist/kit/dnd-kit';
import {
    DND_CLICKABLE_SENSORS,
    DND_INSTRUCTIONS,
    DND_SENSORS,
    DND_TRANSITION,
    dndPlugins,
    dragDropProvider,
    moveItem,
    stopDragKeys,
    useSortable
} from '@xh/hoist/kit/dnd-kit';
import {TEST_ID, mergeDeep, throwIf} from '@xh/hoist/utils/js';
import {splitLayoutProps} from '@xh/hoist/utils/react';

import './SortableList.scss';

export type {SortableKey};

export interface SortableListProps<T = any> extends HoistProps<HoistModel>, BoxProps {
    /**
     * Items in display order. Omit when using `bind`. Named `value`, not `items`, which Hoist's
     * element factories reserve as an alias for `children`.
     */
    value?: T[];

    /** Model property holding the items, written with the new order on each reorder. */
    bind?: string;

    /**
     * Called with the items in their new order on each completed reorder - never mid-drag, on
     * cancel, or for a drop in place.
     */
    onChange?: (value: T[], oldValue: T[]) => void;

    /** Property name or function giving each item a stable, unique key. Default 'id'. */
    itemKey?: string | ((item: T) => string | number);

    /** Renders one item's content. The list adds the handle and drag behavior around it. */
    itemRenderer: (item: T, ctx: SortableItemContext) => ReactNode;

    /** True (default) to stack items in a column. False to lay them out in a row. */
    vertical?: boolean;

    /** With `vertical: false` only - true to wrap items onto multiple rows. */
    wrap?: boolean;

    /**
     * Where users grab an item. 'item' makes the whole item the handle - pointerdown on a button,
     * input or link inside it never starts a drag. 'custom' places no handle; pass
     * `ctx.handleRef` to the element users should grab. Default 'start'.
     */
    handle?: 'start' | 'end' | 'item' | 'custom';

    /** True to lock the list, disabling all reordering. */
    disabled?: boolean;

    /** True for a 24px minimum item height, rather than 30px, and compact buttons and inputs. */
    compact?: boolean;

    /**
     * Degrees to tilt the item lifted by a pointer drag. Default 0, or the app's
     * `--xh-sortable-list-drag-rotate`.
     */
    dragRotation?: number;

    /**
     * True to outline the items, on the `--xh-sortable-list-bg` background. Flush items share one
     * rounded border, with a line between each. Items set apart by `gap`, or wrapped onto rows,
     * each take their own. By default the list draws no outline - the caller's content does.
     */
    outlined?: boolean;

    /** Name of an item in screen reader announcements. Default: its key. */
    getItemLabel?: (item: T) => string;
}

export interface SortableItemContext {
    index: number;

    /** True for the item being dragged. */
    isDragging: boolean;

    /** For `handle: 'custom'` - the ref for the element users should grab. */
    handleRef: (el: Element) => void;
}

/**
 * A container that lays out caller-rendered items and lets users reorder them by dragging, or with
 * the keyboard. The list supplies the handle, the lifted item, the drop placeholder, auto-scrolling
 * and screen reader announcements. Adding, removing and other controls belong to the caller.
 *
 * The list is controlled. It shows the live order only while a drag is in progress. On each
 * completed reorder it writes the new order to `bind`, if set, and calls `onChange`. A caller that
 * applies neither sees the item return to its place.
 *
 * Keyboard: Space or Enter on a handle lifts the item, arrow keys move it, Space or Enter drops it
 * and Escape cancels. Alt with an arrow key moves the focused item one place at once. Keys the list
 * handles stop propagating.
 */
export const [SortableList, sortableList] = hoistCmp.withFactory<SortableListProps>({
    displayName: 'SortableList',
    // Context model, if any, is only read for `bind`.
    model: uses('*', {optional: true, publishMode: 'none'}),
    className: 'xh-sortable-list',

    render(props, ref) {
        const [
                layoutProps,
                {
                    model,
                    className,
                    style,
                    value,
                    bind,
                    itemKey = 'id',
                    itemRenderer,
                    onChange,
                    vertical = true,
                    wrap,
                    handle = 'start',
                    disabled,
                    compact,
                    dragRotation,
                    outlined,
                    getItemLabel,
                    testId,
                    domAttrs,
                    ...restProps
                }
            ] = splitLayoutProps(props),
            {gap} = layoutProps,
            items: any[] = (model && bind ? model[bind] : value) ?? [],
            keyOf = (it: any): SortableKey => (isFunction(itemKey) ? itemKey(it) : it?.[itemKey]),
            labelOf = (it: any): string => (getItemLabel ? getItemLabel(it) : String(keyOf(it))),
            keys: SortableKey[] = items.map(keyOf),
            horizontal = !vertical,
            spaced = (!isNil(gap) && parseFloat(String(gap)) !== 0) || (horizontal && wrap),
            [keyboardDrag, setKeyboardDrag] = useState(false),
            keyboardDragging = useRef(false),
            // Live order during a drag - React renders it, so dnd-kit never moves the DOM itself.
            [dragKeys, setDragKeys] = useState<SortableKey[]>(null),
            // Items can change mid-drag - drop any that left, and show new ones at the end.
            pendingKeys = dragKeys && [
                ...intersection(dragKeys, keys),
                ...difference(keys, dragKeys)
            ],
            focusKey = useRef<SortableKey>(null),
            latest = useRef({keys, pendingKeys}),
            // Stable across renders, so a list re-render leaves rows with unchanged props alone.
            actions = useRef<SortableItemActions>(null);

        latest.current = {keys, pendingKeys};
        throwIf(keys.some(isNil), 'SortableList requires a key for every item - see `itemKey`.');
        throwIf(uniq(keys).length !== keys.length, 'SortableList item keys must be unique.');

        const reorder = (fromIndex: number, toIndex: number) => {
            if (fromIndex === toIndex || fromIndex < 0 || toIndex < 0) return;
            const next = [...items],
                [item] = next.splice(fromIndex, 1);
            next.splice(toIndex, 0, item);
            if (model && bind) model.setBindable(bind, next);
            onChange?.(next, items);
        };

        // An item's own focus effect consumes `focusKey` - drop it if that item is gone.
        useLayoutEffect(() => {
            if (!keys.includes(focusKey.current)) focusKey.current = null;
        });

        const onDragStart = (e: DragStartEvent) => {
            const kb = e.nativeEvent instanceof KeyboardEvent;
            keyboardDragging.current = kb;
            setKeyboardDrag(kb);
        };

        const onDragOver = (e: DragOverEvent) => {
            e.preventDefault();
            const {source, target} = e.operation;
            if (!source || !target) return;
            const order = latest.current.pendingKeys ?? latest.current.keys,
                next = moveItem({order}, source.id, 'order', target.id).order;
            if (next !== order) setDragKeys(next);
        };

        const onDragEnd = (e: DragEndEvent) => {
            const {keys, pendingKeys} = latest.current,
                key = e.operation.source?.id;
            // dnd-kit ends a keyboard drag from a capturing document listener, before the key
            // reaches the handle. Stop it here, so Escape does not also close an overlay that
            // holds the list.
            if (keyboardDragging.current) e.nativeEvent?.stopPropagation();
            keyboardDragging.current = false;
            setKeyboardDrag(false);
            setDragKeys(null);
            if (e.canceled || !pendingKeys) return;
            reorder(keys.indexOf(key), pendingKeys.indexOf(key));
        };

        actions.current = {
            move: (key, fromIndex, toIndex) => {
                focusKey.current = key;
                reorder(fromIndex, toIndex);
            }
        };

        const divProps = mergeDeep(
            {
                className: classNames(
                    className,
                    `xh-sortable-list--${horizontal ? 'horizontal' : 'vertical'}`,
                    outlined && 'xh-sortable-list--outlined',
                    outlined && spaced && 'xh-sortable-list--spaced',
                    `xh-sortable-list--handle-${handle}`,
                    horizontal && wrap && 'xh-sortable-list--wrap',
                    compact && 'xh-sortable-list--compact',
                    keyboardDrag && 'xh-sortable-list--keyboard-drag',
                    disabled && 'xh-sortable-list--disabled'
                )
            },
            {
                style: {
                    ...style,
                    ...layoutProps,
                    ...(isNil(dragRotation)
                        ? null
                        : {'--xh-sortable-list-drag-rotate': `${dragRotation}deg`})
                }
            },
            {[TEST_ID]: testId, ...domAttrs},
            restProps
        );

        const shownKeys = pendingKeys ?? keys;
        return dragDropProvider({
            sensors: handle === 'item' ? DND_CLICKABLE_SENSORS : DND_SENSORS,
            plugins: PLUGINS,
            onDragStart,
            onDragOver,
            onDragEnd,
            children: layoutProvider({
                size: compact ? 'compact' : null,
                children: div({
                    ref,
                    ...divProps,
                    role: 'list',
                    children: shownKeys.map((key, index) => {
                        const item = items[keys.indexOf(key)];
                        return sortableItem({
                            key,
                            listItem: item,
                            itemKey: key,
                            index,
                            count: shownKeys.length,
                            label: labelOf(item),
                            handle,
                            horizontal,
                            disabled: !!disabled,
                            keyboardDragging,
                            focusKey,
                            itemRenderer,
                            actions
                        });
                    })
                })
            })
        });
    }
});

//------------------
// Implementation
//------------------
const PLUGINS = dndPlugins({
    instructions: `${DND_INSTRUCTIONS} Alt with an arrow key moves it one place.`
});

interface SortableItemActions {
    move: (key: SortableKey, fromIndex: number, toIndex: number) => void;
}

interface SortableItemProps extends HoistProps {
    listItem: any;
    itemKey: SortableKey;
    index: number;
    count: number;
    label: string;
    handle: SortableListProps['handle'];
    horizontal: boolean;
    disabled: boolean;
    /** True during a keyboard drag. */
    keyboardDragging: MutableRefObject<boolean>;
    /** Key of the item to refocus once it renders in its new place - React's move drops focus. */
    focusKey: MutableRefObject<SortableKey>;
    itemRenderer: SortableListProps['itemRenderer'];
    /** The list's current handlers, read at event time. */
    actions: MutableRefObject<SortableItemActions>;
}

const sortableItem = hoistCmp.factory<SortableItemProps>({
    displayName: 'SortableItem',
    model: false,

    render({
        listItem: item,
        itemKey,
        index,
        count,
        label,
        handle,
        horizontal,
        disabled,
        keyboardDragging,
        focusKey,
        itemRenderer,
        actions
    }) {
        const activator = useRef<Element>(null),
            sortable = useSortable({
                transition: DND_TRANSITION,
                id: itemKey,
                index,
                data: {label, count},
                disabled
            }),
            handleRef = (el: Element) => {
                activator.current = el;
                if (el && !el.hasAttribute('aria-label')) el.setAttribute('aria-label', label);
                sortable.handleRef(el);
            },
            itemRef = (el: Element) => {
                if (handle === 'item') activator.current = el;
                sortable.ref(el);
            };

        useLayoutEffect(() => {
            if (focusKey.current !== itemKey) return;
            focusKey.current = null;
            (activator.current as HTMLElement)?.focus();
        });

        const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
            if (e.target !== activator.current) return;
            const {key} = e,
                keyboardDrag = keyboardDragging.current,
                fwd = horizontal ? 'ArrowRight' : 'ArrowDown',
                back = horizontal ? 'ArrowLeft' : 'ArrowUp';

            if (e.altKey && !keyboardDrag && (key === fwd || key === back)) {
                e.preventDefault();
                e.stopPropagation();
                if (!disabled) {
                    const to = key === fwd ? index + 1 : index - 1;
                    if (to >= 0 && to < count) actions.current.move(itemKey, index, to);
                }
            } else if (!disabled) {
                stopDragKeys(e, keyboardDrag);
            }
        };

        const ctx: SortableItemContext = {
                index,
                isDragging: sortable.isDragging,
                handleRef
            },
            showHandle = handle === 'start' || handle === 'end',
            grip = showHandle
                ? div({
                      ref: handleRef,
                      className: 'xh-sortable-list__handle',
                      'aria-label': label,
                      tabIndex: disabled ? -1 : 0,
                      children: Icon.gripVertical({prefix: 'fas'})
                  })
                : null;

        return div({
            ref: itemRef,
            role: 'listitem',
            className: 'xh-sortable-list__item',
            onKeyDown,
            children: [
                handle === 'start' ? grip : null,
                div({
                    className: 'xh-sortable-list__content',
                    children: itemRenderer(item, ctx)
                }),
                handle === 'end' ? grip : null
            ]
        });
    }
});
