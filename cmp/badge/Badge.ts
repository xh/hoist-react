/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import classNames from 'classnames';
import {castArray, isString} from 'lodash';
import type {ReactElement, ReactNode, Ref} from 'react';

import type {ButtonTooltipConfig} from '@xh/hoist/cmp/button';
import {tooltipTargetHandlers} from '@xh/hoist/cmp/button/impl/ButtonTooltip';
import {div} from '@xh/hoist/cmp/layout';
import type {PopoverTargetProps} from '@xh/hoist/cmp/popover';
import {tooltip as tooltipCmp} from '@xh/hoist/cmp/tooltip';
import type {BoxProps, HoistProps, ColorName, Intent} from '@xh/hoist/core';
import {hoistCmp, XH} from '@xh/hoist/core';
import {colorRegistry} from '@xh/hoist/core/color/impl/ColorRegistry';
import {TEST_ID, mergeDeep} from '@xh/hoist/utils/js';
import {composeRefs, isBlankNode, splitLayoutProps} from '@xh/hoist/utils/react';

import './Badge.scss';

export interface BadgeProps extends HoistProps, BoxProps {
    /** Sets fontsize to half that of parent element (default false). */
    compact?: boolean;

    /** Icon to display before the badge content. */
    icon?: ReactElement;

    intent?: Intent;

    /**
     * A registered color name or any CSS color, as the fill. Takes precedence over `intent`. See
     * {@link Colors}.
     */
    color?: ColorName;

    /**
     * Tooltip shown on hover - its text, or a config for richer content and options such as
     * `intent` and `position`. Desktop only.
     */
    tooltip?: string | ButtonTooltipConfig;
}

/**
 * Badge indicator, generally displayed inline with text/title, showing a count or other small
 * indicator that something is new or has content.
 *
 * Renders inline with no outer margin. Separate it from a preceding label with a space, as with
 * any inline element - e.g. `span('Users ', badge(count))`. Within a flex container such as an
 * `hbox`, which drops that space, set a `gap` on the container instead.
 */
export const [Badge, badge] = hoistCmp.withFactory<BadgeProps>({
    displayName: 'Badge',
    model: false,

    className: 'xh-badge',

    render(props, ref) {
        const [
                layoutProps,
                {
                    className,
                    intent,
                    color,
                    compact,
                    icon,
                    tooltip,
                    children,
                    testId,
                    domAttrs,
                    ...restProps
                }
            ] = splitLayoutProps(props),
            colorVars = colorRegistry.getStyleVars(color ?? intent),
            tooltipConfig = isString(tooltip) ? {content: tooltip} : tooltip;

        const divProps = mergeDeep(
            {
                className: classNames(
                    className,
                    colorVars && 'xh-badge--colored',
                    compact && 'xh-badge--compact'
                )
            },
            {style: {...layoutProps, ...colorVars}},
            {[TEST_ID]: testId, ...domAttrs},
            restProps
        );

        const renderBadge = (targetProps?: PopoverTargetProps) =>
            div({
                ...divProps,
                ...(targetProps ? tooltipTargetHandlers(targetProps, divProps) : null),
                ref: targetProps ? composeRefs(ref as Ref<HTMLElement>, targetProps.ref) : ref,
                children: icon ? [icon, ...castArray(children)] : children
            });

        // Touch has no hover, so a mobile badge shows no tooltip.
        if (XH.isMobileApp || isBlankNode(tooltipConfig?.content as ReactNode))
            return renderBadge();

        return tooltipCmp({...tooltipConfig, renderTarget: renderBadge});
    }
});
