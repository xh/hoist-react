/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {PopoverProps} from '@xh/hoist/cmp/popover';
import {popoverImpl} from '@xh/hoist/cmp/popover/impl/PopoverImpl';
import {hoistCmp, type Intent} from '@xh/hoist/core';
import classNames from 'classnames';

/** Props for a `Tooltip` - the subset of `PopoverProps` that applies, plus intent and size. */
export interface TooltipProps extends Pick<
    PopoverProps,
    | 'anchor'
    | 'boundary'
    | 'children'
    | 'className'
    | 'content'
    | 'defaultIsOpen'
    | 'disabled'
    | 'hoverCloseDelay'
    | 'hoverOpenDelay'
    | 'isOpen'
    | 'minimal'
    | 'onInteraction'
    | 'openOnTargetFocus'
    | 'popoverClassName'
    | 'portalContainer'
    | 'position'
    | 'renderTarget'
    | 'targetTagName'
    | 'testId'
    | 'usePortal'
> {
    /**
     * 'hover' (default) stays open while the pointer moves onto the tooltip, so its content can be
     * selected or clicked. 'hover-target' closes as the pointer leaves the target, and lets the
     * pointer pass through. Defaults to 'hover-target' with an `anchor`.
     */
    interactionKind?: 'hover' | 'hover-target';

    /** Intent to color the tooltip with. */
    intent?: Intent;

    /** True to draw the tooltip with less padding. */
    compact?: boolean;
}

/**
 * Config for the `tooltip` prop of a component that is its own tooltip target, such as a `Button`
 * or `Chip` - `TooltipProps`, less the props for the target.
 */
export type TooltipConfig = Omit<TooltipProps, 'children' | 'renderTarget' | 'targetTagName'>;

/**
 * Default delay in ms before a tooltip opens on hover.
 * @internal
 */
export const TOOLTIP_OPEN_DELAY = 200;

/** Gap between a tooltip and its target, which leaves room for its smaller arrow. */
const TOOLTIP_OFFSET = 11;

/**
 * A short label that appears while the pointer rests on its target, or while the target has
 * keyboard focus. Pass the target as the single child and the label as `content`.
 *
 * A desktop button takes its own `tooltip` prop, as text or a config, and needs no wrapper.
 */
export const [Tooltip, tooltip] = hoistCmp.withFactory<TooltipProps>({
    displayName: 'Tooltip',
    className: 'xh-tooltip-target',
    model: false,

    render(props) {
        const {intent, compact, popoverClassName, ...rest} = props,
            interactionKind = props.interactionKind ?? (props.anchor ? 'hover-target' : 'hover');
        return popoverImpl({
            hoverOpenDelay: TOOLTIP_OPEN_DELAY,
            hoverCloseDelay: 0,
            // Below, so it reads after its target, as native and grid tooltips do.
            position: 'bottom',
            ...rest,
            interactionKind,
            autoFocus: false,
            offset: {mainAxis: TOOLTIP_OFFSET},
            popupRole: 'tooltip',
            popoverClassName: classNames(
                'xh-tooltip',
                intent && `xh-tooltip--intent-${intent}`,
                compact && 'xh-tooltip--compact',
                popoverClassName
            )
        });
    }
});
