/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import classNames from 'classnames';
import {isString} from 'lodash';
import type {KeyboardEvent, MouseEvent, ReactElement, ReactNode, Ref} from 'react';

import {buttonTooltipOpenDelay} from '@xh/hoist/cmp/button/impl/ButtonTooltip';
import {div, htmlButton, span} from '@xh/hoist/cmp/layout';
import type {PopoverTargetProps} from '@xh/hoist/cmp/popover';
import {tooltip as tooltipCmp, type TooltipConfig} from '@xh/hoist/cmp/tooltip';
import {tooltipTargetHandlers} from '@xh/hoist/cmp/tooltip/impl/TooltipUtils';
import type {BoxProps, ColorName, ComponentSize, HoistProps, Intent} from '@xh/hoist/core';
import {hoistCmp, XH} from '@xh/hoist/core';
import {colorRegistry} from '@xh/hoist/core/color/impl/ColorRegistry';
import {useLayoutContext} from '@xh/hoist/core/impl/LayoutContext';
import {Icon} from '@xh/hoist/icon';
import {TEST_ID, mergeDeep} from '@xh/hoist/utils/js';
import {composeRefs, isBlankNode, splitLayoutProps} from '@xh/hoist/utils/react';

import './Chip.scss';

/** The click or key event passed to a chip's `onClick` and `onRemove` handlers. */
export type ChipEvent = MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>;

export interface ChipProps extends HoistProps, BoxProps {
    /** Icon shown before the content. */
    icon?: ReactElement;

    /** Icon shown after the content, before any remove button. */
    rightIcon?: ReactElement;

    intent?: Intent;

    /**
     * A registered color name or any CSS color, for categories the intents do not cover, such as
     * `'purple'`. Takes precedence over `intent`. See {@link Colors}.
     */
    color?: ColorName;

    /** True for a light tint of the chip's color, with text in that color. */
    minimal?: boolean;

    /** True for a border and text in the chip's color, with no fill. */
    outlined?: boolean;

    /**
     * Size of the chip - its height and font size. Defaults to the size of a compact toolbar or
     * panel header that holds it, else the grid sizing mode in a grid cell, else `standard`. Set the
     * `--xh-chip-*-height` and `--xh-chip-*-font-size` CSS variables to tune each size.
     */
    size?: ComponentSize;

    /** True for fully rounded ends. */
    round?: boolean;

    /**
     * Makes the chip a button - focusable, with Enter and Space calling this handler. Those keys
     * stop propagating once handled.
     */
    onClick?: (e: ChipEvent) => void;

    /**
     * Selected state for a toggle chip. Renders a minimal or outlined chip filled, and sets
     * `aria-pressed` when the chip is clickable.
     */
    active?: boolean;

    /**
     * Shows a remove button, which never also fires `onClick`. Backspace or Delete on the focused
     * chip or its button also call this handler, and stop propagating once handled. On a clickable
     * chip the button is pointer-only, leaving the chip as the one tab stop.
     */
    onRemove?: (e: ChipEvent) => void;

    /** True to show the chip dimmed and ignore all interaction. */
    disabled?: boolean;

    /**
     * Tooltip shown on hover, and on keyboard focus of a clickable chip - its text, or a config
     * for richer content and options such as `intent` and `position`. Desktop only.
     */
    tooltip?: string | TooltipConfig;
}

/**
 * A compact label for a status, category or value - alone, in a row of chips, or in a grid cell.
 * It can be clickable, toggled with `active`, and removable.
 *
 * Renders inline with no outer margin. In a flex container such as an `hbox`, set a `gap`. A chip
 * keeps its full width beside its siblings. Set `maxWidth` to limit it, or `flexShrink: 1` to let it
 * give way to them. Its text then truncates with an ellipsis, so set `title` for the full text.
 *
 * Use a `Badge` for a count or marker attached to other content, and a `Button` for a command.
 */
export const [Chip, chip] = hoistCmp.withFactory<ChipProps>({
    displayName: 'Chip',
    model: false,
    observer: false,
    className: 'xh-chip',

    render(props, ref) {
        const [
                layoutProps,
                {
                    className,
                    style,
                    intent,
                    color,
                    minimal,
                    outlined,
                    size: ownSize,
                    round,
                    icon,
                    rightIcon,
                    active,
                    disabled,
                    onClick,
                    onRemove,
                    onKeyDown,
                    tooltip,
                    children,
                    testId,
                    domAttrs,
                    ...restProps
                }
            ] = splitLayoutProps(props),
            layoutSize = useLayoutContext().size,
            size = ownSize ?? layoutSize,
            clickable = !!onClick && !disabled,
            tooltipConfig = isString(tooltip) ? {content: tooltip} : tooltip,
            colorVars = colorRegistry.getStyleVars(color ?? intent);

        const handleKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
            onKeyDown?.(e);
            if (disabled || e.defaultPrevented) return;

            const {key} = e,
                onChip = e.target === e.currentTarget;
            if (onRemove && (key === 'Backspace' || key === 'Delete')) {
                e.preventDefault();
                onRemove(e);
            } else if (key === 'Enter' || key === ' ') {
                if (onChip && !onClick) return;
                // On the remove button, the browser clicks it natively.
                if (onChip) {
                    e.preventDefault();
                    onClick(e);
                }
            } else {
                return;
            }
            e.stopPropagation();
        };

        const handleRemoveClick = (e: MouseEvent<HTMLButtonElement>) => {
            e.stopPropagation();
            onRemove(e);
        };

        const divProps = mergeDeep(
            {
                className: classNames(
                    className,
                    colorVars && 'xh-chip--colored',
                    minimal && 'xh-chip--minimal',
                    outlined && 'xh-chip--outlined',
                    active && 'xh-chip--active',
                    size && `xh-chip--${size}`,
                    round && 'xh-chip--round',
                    clickable && 'xh-chip--clickable',
                    disabled && 'xh-chip--disabled'
                )
            },
            {style: {...style, ...layoutProps, ...colorVars}},
            {[TEST_ID]: testId, ...domAttrs},
            restProps
        );

        const elProps: Record<string, any> = {
            ...divProps,
            role: onClick ? 'button' : divProps.role,
            tabIndex: clickable ? 0 : divProps.tabIndex,
            'aria-pressed': onClick && active != null ? active : null,
            'aria-disabled': (onClick && disabled) || null,
            onClick: clickable ? (e: MouseEvent<HTMLDivElement>) => onClick(e) : null,
            onKeyDown: handleKeyDown
        };

        const renderChip = (targetProps?: PopoverTargetProps) =>
            div({
                ...elProps,
                ...(targetProps ? tooltipTargetHandlers(targetProps, elProps) : null),
                ref: targetProps ? composeRefs(ref as Ref<HTMLElement>, targetProps.ref) : ref,
                children: [
                    icon,
                    span({className: 'xh-chip__text', children}),
                    rightIcon,
                    onRemove
                        ? htmlButton({
                              type: 'button',
                              className: 'xh-chip__remove',
                              'aria-label': removeLabel(children, props.title),
                              // A clickable chip is the one tab stop - Backspace or Delete remove it.
                              'aria-hidden': clickable || null,
                              tabIndex: clickable ? -1 : null,
                              disabled,
                              onClick: handleRemoveClick,
                              children: Icon.x()
                          })
                        : null
                ]
            });

        // Touch has no hover, so a mobile chip shows no tooltip.
        if (XH.isMobileApp || isBlankNode(tooltipConfig?.content as ReactNode)) return renderChip();

        return tooltipCmp({
            // A clickable chip waits as long as a button with text.
            ...(clickable ? {hoverOpenDelay: buttonTooltipOpenDelay(true)} : null),
            ...tooltipConfig,
            renderTarget: renderChip
        });
    }
});

//------------------
// Implementation
//------------------
function removeLabel(children: unknown, title: string): string {
    const name = isString(children) ? children : title;
    return name ? `Remove ${name}` : 'Remove';
}
