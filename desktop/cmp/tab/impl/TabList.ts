/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {div} from '@xh/hoist/cmp/layout';
import {hoistCmp} from '@xh/hoist/core';
import classNames from 'classnames';
import type {CSSProperties, KeyboardEvent, MouseEvent, ReactNode} from 'react';
import {useLayoutEffect, useRef, useState} from 'react';
import './TabList.scss';

const TAB_SELECTOR = '.xh-tab-list__tab';

export interface TabListProps {
    /** Id of the switcher, used to build ids for its tabs. */
    id: string;
    selectedTabId: string;
    vertical?: boolean;
    /** True to slide an indicator to the selected tab. */
    animate?: boolean;
    /** Tabs from `tabTitle`, with any headers or spacers between them. */
    children: ReactNode[];
}

/**
 * The strip of tabs in a `TabSwitcher`. Arrow keys move focus between enabled tabs, and Enter or
 * Space selects the focused one.
 * @internal
 */
export const tabList = hoistCmp.factory<TabListProps>({
    displayName: 'TabList',
    model: false,
    observer: false,

    render({id, selectedTabId, vertical, animate, children}) {
        const listRef = useRef<HTMLDivElement>(null),
            [indicatorStyle, setIndicatorStyle] = useState<CSSProperties>(null),
            firstRender = useRef(true);

        // Size and place the indicator over the selected tab, moving without a transition at first.
        useLayoutEffect(() => {
            if (!animate) return;
            const selected = listRef.current?.querySelector<HTMLElement>(
                `${TAB_SELECTOR}[data-tab-id="${CSS.escape(String(selectedTabId))}"]`
            );
            if (!selected) {
                setIndicatorStyle({display: 'none'});
                return;
            }

            let {clientWidth: width, clientHeight: height} = selected;
            const place = (instant: boolean) =>
                setIndicatorStyle({
                    height,
                    width,
                    transform: `translateX(${Math.floor(selected.offsetLeft)}px) translateY(${Math.floor(selected.offsetTop)}px)`,
                    ...(instant ? {transition: 'none'} : null)
                });
            place(firstRender.current);
            firstRender.current = false;

            // Follow the tab's size, which can change with no new selection - for example when a
            // vertical rail is resized, or a switcher first rendered while hidden comes into view.
            const observer = new ResizeObserver(() => {
                if (selected.clientWidth === width && selected.clientHeight === height) return;
                ({clientWidth: width, clientHeight: height} = selected);
                place(true);
            });
            observer.observe(selected);
            return () => observer.disconnect();
        }, [animate, selectedTabId, children]);

        const onKeyDown = (e: KeyboardEvent) => {
            const direction = ['ArrowLeft', 'ArrowUp'].includes(e.key)
                ? -1
                : ['ArrowRight', 'ArrowDown'].includes(e.key)
                  ? 1
                  : 0;
            const focused = (document.activeElement as HTMLElement)?.closest(TAB_SELECTOR);
            if (!direction || !focused) return;
            const tabs = Array.from(
                    listRef.current.querySelectorAll<HTMLElement>(
                        `${TAB_SELECTOR}[aria-disabled="false"]`
                    )
                ),
                idx = tabs.indexOf(focused as HTMLElement);
            if (idx < 0) return;
            e.preventDefault();
            tabs[(idx + direction + tabs.length) % tabs.length].focus();
        };

        const onKeyPress = (e: KeyboardEvent) => {
            const tab = (e.target as HTMLElement).closest<HTMLElement>(TAB_SELECTOR);
            if (tab && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                tab.click();
            }
        };

        return div({
            className: classNames('xh-tab-list', {'xh-tab-list--vertical': vertical}),
            children: div({
                ref: listRef,
                role: 'tablist',
                className: 'xh-tab-list__tabs',
                onKeyDown,
                onKeyPress,
                children: [
                    div({
                        omit: !animate,
                        className: 'xh-tab-list__indicator-wrapper',
                        style: indicatorStyle,
                        children: div({className: 'xh-tab-list__indicator'})
                    }),
                    children
                ]
            })
        });
    }
});

export interface TabTitleProps {
    /** Id of the switcher holding the tab. */
    parentId: string;
    id: string;
    selected: boolean;
    disabled?: boolean;
    style?: CSSProperties;
    onSelect: (id: string) => void;
    onContextMenu?: (e: MouseEvent<HTMLElement>) => void;
    onMiddleClick?: () => void;
    children?: ReactNode;
}

/**
 * One tab in a {@link tabList}.
 * @internal
 */
export const tabTitle = hoistCmp.factory<TabTitleProps>({
    displayName: 'TabTitle',
    model: false,
    observer: false,

    render({
        parentId,
        id,
        selected,
        disabled,
        style,
        onSelect,
        onContextMenu,
        onMiddleClick,
        children
    }) {
        return div({
            role: 'tab',
            id: `xh-tab-title_${parentId}_${id}`,
            'aria-controls': `xh-tab-panel_${parentId}_${id}`,
            'aria-disabled': !!disabled,
            'aria-expanded': selected,
            'aria-selected': selected,
            'data-tab-id': id,
            className: 'xh-tab-list__tab',
            tabIndex: disabled ? undefined : selected ? 0 : -1,
            style,
            onClick: disabled ? undefined : () => onSelect(id),
            onContextMenu,
            // Suppress the browser's middle-button autoscroll.
            onMouseDown: onMiddleClick ? e => e.button === 1 && e.preventDefault() : undefined,
            onAuxClick: onMiddleClick ? e => e.button === 1 && onMiddleClick() : undefined,
            children
        });
    }
});
