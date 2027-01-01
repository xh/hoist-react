/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import classNames from 'classnames';
import {isEmpty, max, sumBy} from 'lodash';
import {Children, useId, useLayoutEffect, useRef, useState} from 'react';
import type {KeyboardEvent, MouseEvent, ReactElement, ReactNode} from 'react';

import {div, span} from '@xh/hoist/cmp/layout';
import {tooltip} from '@xh/hoist/cmp/tooltip';
import {Colors, hoistCmp, XH} from '@xh/hoist/core';
import {useLayoutContext} from '@xh/hoist/core/impl/LayoutContext';
import type {
    ColorName,
    ComponentSize,
    DomAttrsProps,
    HoistProps,
    Intent,
    LayoutProps,
    TestSupportProps
} from '@xh/hoist/core';
import {Icon} from '@xh/hoist/icon';
import {mergeDeep, TEST_ID} from '@xh/hoist/utils/js';
import {composeRefs, splitLayoutProps, useOnResize} from '@xh/hoist/utils/react';

import './StatCard.scss';

export interface StatCardProps extends HoistProps, LayoutProps, TestSupportProps, DomAttrsProps {
    /** Caption shown above the value. */
    title: ReactNode;

    /**
     * Primary content, pre-formatted by the caller. The card never formats - currency, percent,
     * precision and color decisions belong to the caller. A unit added with `fmtNumber`'s `label`
     * option renders smaller than the figure.
     *
     * The value and sub-value are never truncated in normal layout - a card does not get narrower
     * than them, and a {@link StatCardStrip} wraps cards to a new row instead. Compact large
     * values with `fmtMillions` or `fmtQuantity` (e.g. `48.5m`). Only a card held narrower than
     * its value - by an explicit `width` or `maxWidth` - shows an ellipsis.
     */
    value: ReactNode;

    /**
     * Smaller figure rendered inline after the value, e.g. a change vs. a prior period, a target
     * or an average. Pass a `fmtNumber` result to color it by sign - and invert its `colorSpec`
     * for a metric where down is good:
     *
     * ```ts
     * subValue: fmtPercent(delta, {withSignGlyph: true, colorSpec: {pos: 'xh-neg-val', neg: 'xh-pos-val'}})
     * ```
     */
    subValue?: ReactNode;

    /**
     * Sub-line beneath the value, e.g. what a change is measured against. Beside the value when
     * `titleSide` is `left`. A detail under the value does not fit a toolbar, app bar or panel
     * header - use `infoTooltip` there, or put the title on the left.
     */
    detail?: ReactNode;

    /**
     * Supporting detail shown as a tooltip on an info icon after the title, or after the value when
     * `titleSide` is `left`. Omit to render no icon. Desktop only - on mobile the icon shows, but
     * its tooltip does not.
     */
    infoTooltip?: ReactElement | string;

    /** Icon that shows `infoTooltip`. Default `Icon.info()`. */
    infoIcon?: ReactElement;

    /**
     * Flags the card with a semantic color on its border, as with {@link Card}. Does not color
     * the value - to do so, format the value with a `colorSpec` or wrap it in a styled element.
     * Not shown in a toolbar, app bar or panel header, where the card has no border.
     */
    intent?: Intent;

    /**
     * Color of an accent bar, to mark a category or series identity: a registered color name, such
     * as `'teal'` or an app's color, or any CSS color. Use `intent` to flag a status.
     *
     * The bar runs along the top edge by default. Set the `--xh-stat-card-accent-top`, `-right`,
     * `-bottom` and `-left` CSS variables to choose its edge and thickness - e.g. a left bar with
     * `--xh-stat-card-accent-top: 0; --xh-stat-card-accent-left: 4px`. Not shown in a toolbar,
     * app bar or panel header.
     */
    accent?: ColorName;

    /**
     * Size of the card - `large` for a headline figure, with a bigger value, captions and padding,
     * or `compact` for a small one that fits a toolbar or a dense layout. Default `standard`, or
     * `compact` in a desktop toolbar, app bar or panel header. Set the `--xh-stat-card-large-*`
     * and `--xh-stat-card-compact-*` CSS variables to tune those sizes.
     *
     * A large card stands best on its own or in a strip of large cards. In a wrapped strip, every
     * column takes the width of the widest card.
     */
    size?: ComponentSize;

    /**
     * Where the title sits against the value. Default `top`, or `left` in a compact desktop toolbar
     * or panel header, which has no room for two lines. A title on the left shares a baseline with
     * the value and any detail.
     */
    titleSide?: 'top' | 'left';

    /**
     * Handler for a click or Enter/Space keypress on the card, e.g. to drill into the figure.
     * Makes the card focusable and styles it as clickable.
     */
    onClick?: (e: MouseEvent<HTMLDivElement> | KeyboardEvent<HTMLDivElement>) => void;
}

/**
 * A tile that calls out a key figure: a caption over a prominent value, with an optional inline
 * sub-value, info tooltip and sub-line.
 *
 * The card is presentation-only. Callers pass an already-formatted `value` - the card never
 * formats or colors a value based on its content.
 *
 * A card on its own sizes to its content. For a row of cards, use {@link StatCardStrip} rather
 * than an `hbox` - a strip shares out the width, wraps cards before a value is cut short, and
 * truncates other lines with an ellipsis, showing their full text in a tooltip.
 *
 * In a horizontal desktop toolbar, app bar or panel header, a card shows its title and value on the
 * bar, in the bar's colors, with no border, background, intent or accent. It defaults to `compact`,
 * which fits the title above the value in a standard bar. In a compact bar, the title moves to the
 * left of the value. Place cards directly in the bar, not in a strip. Mobile bars do not change a
 * card.
 */
export const [StatCard, statCard] = hoistCmp.withFactory<StatCardProps>({
    displayName: 'StatCard',
    model: false,
    className: 'xh-stat-card',

    render(props, ref) {
        const [
                layoutProps,
                {
                    className,
                    title,
                    value,
                    subValue,
                    detail,
                    infoTooltip,
                    infoIcon = Icon.info(),
                    intent,
                    accent,
                    size,
                    titleSide,
                    onClick,
                    testId,
                    domAttrs
                }
            ] = splitLayoutProps(props),
            layout = useLayoutContext(),
            inRow = layout.kind === 'row',
            resolvedSize = size ?? (inRow ? 'compact' : 'standard'),
            resolvedTitleSide = titleSide ?? (inRow && layout.size === 'compact' ? 'left' : 'top'),
            // A card in a row has no border for an intent or edge for an accent.
            showIntent = intent && !inRow,
            showAccent = accent && !inRow,
            titleLeft = resolvedTitleSide === 'left',
            // A title on the left reads with its value, so its info icon follows the value.
            infoEl = infoTooltip ? info(infoIcon, infoTooltip) : null,
            titleId = useId(),
            clickProps = onClick
                ? {
                      role: 'button',
                      tabIndex: 0,
                      onClick,
                      onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onClick(e);
                          }
                      }
                  }
                : {role: 'group', 'aria-labelledby': titleId},
            divProps = mergeDeep(
                {
                    className: classNames(
                        className,
                        showIntent && `xh-stat-card--intent-${intent}`,
                        resolvedSize !== 'standard' && `xh-stat-card--${resolvedSize}`,
                        titleLeft && 'xh-stat-card--title-left',
                        inRow && 'xh-stat-card--in-row',
                        showAccent && 'xh-stat-card--accented',
                        onClick && 'xh-stat-card--clickable'
                    )
                },
                {
                    style: {
                        ...layoutProps,
                        '--xh-stat-card-accent-color': showAccent ? Colors.resolve(accent) : null
                    }
                },
                {[TEST_ID]: testId, ...domAttrs}
            );

        return div({
            ref,
            ...clickProps,
            ...divProps,
            children: [
                div({
                    className: 'xh-stat-card__header',
                    children: [
                        span({
                            id: titleId,
                            className: 'xh-stat-card__title',
                            onMouseEnter: titleIfTruncated,
                            children: title
                        }),
                        titleLeft ? null : infoEl
                    ]
                }),
                div({
                    className: 'xh-stat-card__value',
                    children: [
                        span({
                            className: 'xh-stat-card__value-primary',
                            onMouseEnter: titleIfTruncated,
                            children: value
                        }),
                        span({
                            omit: subValue == null,
                            className: 'xh-stat-card__sub-value',
                            onMouseEnter: titleIfTruncated,
                            children: subValue
                        })
                    ]
                }),
                titleLeft ? infoEl : null,
                span({
                    omit: detail == null,
                    className: 'xh-stat-card__detail',
                    onMouseEnter: titleIfTruncated,
                    children: detail
                })
            ]
        });
    }
});

export interface StatCardStripProps
    extends HoistProps, LayoutProps, TestSupportProps, DomAttrsProps {}

/**
 * A row of {@link StatCard}s, passed as `children`, each given an equal share of the strip's width.
 * Pass `flex` or `width` to a card to weight or fix its share.
 *
 * When the cards no longer fit on one row, the strip becomes an even grid with as many columns as
 * fit its widest card, so cards on later rows line up under those above. A card is never narrower
 * than its value and sub-value, or than the `--xh-stat-card-min-content-width` CSS variable. A
 * card with its title on the left is never narrower than its title and value. A card's `flex` does
 * not apply in the grid.
 *
 * Renders nothing if given no cards - use `omit` on a card to leave it out.
 */
export const [StatCardStrip, statCardStrip] = hoistCmp.withFactory<StatCardStripProps>({
    displayName: 'StatCardStrip',
    model: false,
    className: 'xh-stat-card-strip',

    render(props, ref) {
        const [layoutProps, {className, children, testId, domAttrs}] = splitLayoutProps(props),
            [columns, setColumns] = useState<number>(null),
            stripRef = useRef<HTMLDivElement>(null),
            resizeRef = useOnResize(() => setColumns(gridColumns(stripRef.current)));

        // Card values change with the cards passed in, so measure on each change as well as on resize.
        useLayoutEffect(() => setColumns(gridColumns(stripRef.current)), [children]);

        if (isEmpty(Children.toArray(children))) return null;

        return div({
            ref: composeRefs(ref, stripRef, resizeRef),
            role: 'group',
            ...mergeDeep(
                {className: classNames(className, columns && 'xh-stat-card-strip--grid')},
                {style: {...layoutProps, '--xh-stat-card-strip-columns': columns}},
                {[TEST_ID]: testId, ...domAttrs}
            ),
            children
        });
    }
});

//------------------
// Implementation
//------------------
/** The info icon, with its tooltip on desktop. */
function info(icon: ReactElement, content: ReactElement | string) {
    const className = 'xh-stat-card__info';
    return XH.isMobileApp
        ? span({className, children: icon})
        : tooltip({className, children: icon, content});
}

/**
 * Columns for an even grid of a strip's cards, each as wide as the widest card's minimum. Null
 * while every card fits on one row at an equal share.
 */
function gridColumns(strip: HTMLElement): number {
    const cards = strip ? (Array.from(strip.children) as HTMLElement[]) : [];
    if (isEmpty(cards)) return null;

    const {columnGap, paddingLeft, paddingRight} = window.getComputedStyle(strip),
        gap = px(columnGap),
        width = strip.clientWidth - px(paddingLeft) - px(paddingRight),
        cardWidth = max(cards.map(minCardWidth)),
        fit = Math.floor((width + gap) / (cardWidth + gap));

    return fit >= cards.length ? null : Math.max(fit, 1);
}

/**
 * The narrowest a card can get, plus padding and border. Reads layout without changing it, so
 * measuring adds no layout pass of its own. Returns 0 for an element that is not a StatCard.
 *
 * A title on top needs the wider of the value line and the header floor. A title on the left needs
 * its full width beside the value line and any info icon, with a gap before the detail, which may
 * shrink to nothing.
 */
function minCardWidth(card: HTMLElement): number {
    const header = card.querySelector<HTMLElement>(':scope > .xh-stat-card__header'),
        valueLine = card.querySelector<HTMLElement>(':scope > .xh-stat-card__value'),
        info = card.querySelector<HTMLElement>(':scope > .xh-stat-card__info');
    if (!header || !valueLine) return 0;

    const valueWidth = lineWidth(valueLine),
        headerFloor = px(window.getComputedStyle(header).minWidth),
        {paddingLeft, paddingRight, borderLeftWidth, borderRightWidth, columnGap} =
            window.getComputedStyle(card),
        gap = px(columnGap),
        contentWidth = card.classList.contains('xh-stat-card--title-left')
            ? lineWidth(header) +
              valueWidth +
              (info ? info.scrollWidth + 1 : 0) +
              (card.children.length - 1) * gap
            : Math.max(valueWidth, headerFloor);

    return (
        contentWidth +
        px(paddingLeft) +
        px(paddingRight) +
        px(borderLeftWidth) +
        px(borderRightWidth)
    );
}

/**
 * Full width of a line's parts and the gaps between them. scrollWidth gives each part's full width
 * even while truncated, rounded to a whole pixel.
 */
function lineWidth(line: HTMLElement): number {
    const parts = Array.from(line.children) as HTMLElement[];
    return (
        sumBy(parts, it => it.scrollWidth + 1) +
        (parts.length - 1) * px(window.getComputedStyle(line).columnGap)
    );
}

function px(v: string): number {
    return parseFloat(v) || 0;
}

/**
 * Show a line's full text as a native tooltip, but only while it is truncated. Read from the DOM
 * on hover, so it covers element content (e.g. `fmtNumber` output) as well as strings.
 */
function titleIfTruncated(e: MouseEvent<HTMLElement>) {
    const el = e.currentTarget;
    if (el.scrollWidth > el.clientWidth) {
        el.title = el.textContent;
    } else {
        el.removeAttribute('title');
    }
}
