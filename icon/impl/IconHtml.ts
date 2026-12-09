/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {AbstractElement, IconName, IconPrefix} from '@fortawesome/fontawesome-svg-core';
import {findIconDefinition, icon, toHtml} from '@fortawesome/fontawesome-svg-core';
import classNames from 'classnames';
import {isString} from 'lodash';
import type {CSSProperties} from 'react';

/**
 * Get the raw HTML string for an icon's SVG tag.
 * @internal - apps should use the Hoist Icon factories instead with {@link IconProps.asHtml}.
 */
export function iconHtml({
    faName,
    prefix = 'far',
    title,
    className,
    size,
    style
}: {
    faName: IconName;
    prefix: IconPrefix;
    title?: string;
    className?: string;
    size?: string;
    style?: CSSProperties;
}) {
    const iconDef = findIconDefinition({prefix, iconName: faName}),
        classes = enhanceFaClasses(className, size),
        styles = (style ?? {}) as Record<string, string>;

    if (!title) return icon(iconDef, {classes, styles}).html[0];

    // FontAwesome ignores `title`, so add the SVG `<title>` child the browser shows as a tooltip.
    const svg = icon(iconDef, {classes, styles, attributes: {'aria-label': title}}).abstract[0];
    svg.children.unshift({
        tag: 'title',
        attributes: {},
        // svg-core types children as elements, but `toHtml` escapes and renders strings too.
        children: [title as unknown as AbstractElement]
    });
    return toHtml(svg);
}

export function enhanceFaClasses(className: string, size: string) {
    return classNames(className, 'xh-icon', isString(size) ? `fa-${size}` : null);
}
