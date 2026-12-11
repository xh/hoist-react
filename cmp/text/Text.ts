/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import classNames from 'classnames';
import {includes} from 'lodash';

import {h1, h2, h3, h4, h5, h6, span} from '@xh/hoist/cmp/layout';
import type {BoxProps, ColorName, HoistProps, Intent} from '@xh/hoist/core';
import {hoistCmp} from '@xh/hoist/core';
import {colorRegistry} from '@xh/hoist/core/color/impl/ColorRegistry';
import {TEST_ID, mergeDeep} from '@xh/hoist/utils/js';
import {splitLayoutProps} from '@xh/hoist/utils/react';

/** Names of the text types that Hoist ships. */
export type BuiltInTextType = 'label' | 'description' | 'caption' | 'code';

/**
 * A text type: a built-in, or an app's own, which renders as a span with class
 * `xh-text--{type}` for the app to style.
 */
export type TextType = BuiltInTextType | (string & {});

interface TextStyleProps extends HoistProps, BoxProps {
    /** Color from an intent's text color. `color` takes precedence when both are set. */
    intent?: Intent;

    /** A registered color name, or any CSS color. See {@link Colors}. */
    color?: ColorName;

    /**
     * Muted contrast, in whatever color applies. Descriptions and captions are muted by default:
     * pass false to show them at full contrast.
     */
    muted?: boolean;

    /** Small uppercase, from the `--xh-caps-*` vars. */
    caps?: boolean;

    /** True to keep to one line with an ellipsis. */
    truncate?: boolean;

    /** Number of lines to clamp to, with an ellipsis. Wins over `truncate`. */
    lineClamp?: number;
}

export interface TextProps extends TextStyleProps {
    /** Type of text. None renders body text. See {@link BuiltInTextType}. */
    type?: TextType;
}

export interface HeadingProps extends TextStyleProps {
    /** The h-level to render, which sets the look from the `--xh-heading-{level}-*` vars. Default 3. */
    level?: 1 | 2 | 3 | 4 | 5 | 6;
}

/**
 * Text of a named type - a label, a description, a caption or code - with an optional color,
 * contrast and truncation. Each type reads its own `--xh-text-{type}-*` vars.
 */
export const [Text, text] = hoistCmp.withFactory<TextProps>({
    displayName: 'Text',
    model: false,
    className: 'xh-text',

    render({type, ...props}, ref) {
        return renderText(span, type, props, ref);
    }
});

/**
 * A heading inside content, such as a card or a section, with no outer margin. Renders an h3 by
 * default. Looks the same as a plain h-tag of its level, and adds the color, contrast and
 * truncation props of `text`.
 */
export const [Heading, heading] = hoistCmp.withFactory<HeadingProps>({
    displayName: 'Heading',
    model: false,
    className: 'xh-text xh-heading',

    render({level = 3, ...props}, ref) {
        return renderText(HEADINGS[level - 1], null, props, ref);
    }
});

//------------------
// Implementation
//------------------
const HEADINGS = [h1, h2, h3, h4, h5, h6],
    MUTED_TYPES = ['description', 'caption'];

function renderText(factory, type: string, props: TextStyleProps, ref) {
    const [
            layoutProps,
            {
                className,
                intent,
                color,
                muted,
                caps,
                truncate,
                lineClamp,
                children,
                testId,
                domAttrs,
                ...restProps
            }
        ] = splitLayoutProps(props),
        colorVars = colorRegistry.getStyleVars(color ?? intent),
        mutedByType = includes(MUTED_TYPES, type),
        isMuted = muted ?? mutedByType;

    return factory({
        ref,
        children,
        ...mergeDeep(
            {
                className: classNames(
                    className,
                    type && `xh-text--${type}`,
                    isMuted && (muted || colorVars) && 'xh-text--muted',
                    !isMuted && mutedByType && 'xh-text--unmuted',
                    colorVars && 'xh-text--colored',
                    caps && 'xh-caps',
                    truncate && !lineClamp && 'xh-text--truncate',
                    lineClamp && 'xh-text--clamp'
                )
            },
            {
                style: {
                    ...layoutProps,
                    ...colorVars,
                    ...(lineClamp && {'--xh-text-lines': lineClamp})
                }
            },
            {[TEST_ID]: testId, ...domAttrs},
            restProps
        )
    });
}
