/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import classNames from 'classnames';
import {castArray} from 'lodash';
import type {ReactElement} from 'react';

import {div} from '@xh/hoist/cmp/layout';
import type {BoxProps, HoistProps, ColorName, Intent} from '@xh/hoist/core';
import {hoistCmp} from '@xh/hoist/core';
import {colorRegistry} from '@xh/hoist/core/color/impl/ColorRegistry';
import {TEST_ID, mergeDeep} from '@xh/hoist/utils/js';
import {splitLayoutProps} from '@xh/hoist/utils/react';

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
                {className, intent, color, compact, icon, children, testId, domAttrs, ...restProps}
            ] = splitLayoutProps(props),
            colorVars = colorRegistry.getStyleVars(color ?? intent);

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

        return div({
            ref,
            ...divProps,
            children: icon ? [icon, ...castArray(children)] : children
        });
    }
});
