/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {div, htmlButton} from '@xh/hoist/cmp/layout';
import type {HoistProps, ColorName, TestSupportProps} from '@xh/hoist/core';
import {hoistCmp} from '@xh/hoist/core';
import {colorRegistry} from '@xh/hoist/core/color/impl/ColorRegistry';
import {Icon} from '@xh/hoist/icon';
import {TEST_ID} from '@xh/hoist/utils/js';
import classNames from 'classnames';
import type {KeyboardEvent} from 'react';
import './Swatch.scss';

export interface SwatchProps extends HoistProps, TestSupportProps {
    /** Color to draw, by name or CSS color. */
    color: ColorName;
    /** Accessible name and tooltip, shown beside the swatch when `showName` is set. */
    name: string;
    selected?: boolean;
    showName?: boolean;
    disabled?: boolean;
    tabIndex?: number;
    role?: string;
    onClick: () => void;
    onKeyDown?: (e: KeyboardEvent) => void;
}

/**
 * A color swatch button, drawn in a color's base with a check in its label color when selected.
 * Null `color` draws the outlined "none" swatch.
 * The container sets `--_swatch-size`, `--_swatch-radius`, `--_swatch-ring-offset` and
 * `--_swatch-ring-width`.
 * @internal
 */
export const swatch = hoistCmp.factory<SwatchProps>({
    displayName: 'Swatch',
    model: false,
    observer: false,

    render({color, name, selected, showName, className, role, testId, ...rest}) {
        const isNone = color == null;
        return htmlButton({
            ...rest,
            type: 'button',
            className: classNames(
                'xh-swatch',
                className,
                isNone && 'xh-swatch--none',
                selected && 'xh-swatch--selected'
            ),
            style: colorRegistry.getStyleVars(color),
            role,
            'aria-checked': role === 'radio' ? !!selected : null,
            'aria-selected': role === 'option' ? !!selected : null,
            'aria-label': name,
            title: name,
            [TEST_ID]: testId,
            children: [
                div({
                    className: 'xh-swatch__fill',
                    // The check always renders, hidden when unselected, so the swatch's baseline
                    // never moves - see Swatch.scss.
                    children: Icon.check({
                        className: classNames(
                            'xh-swatch__check',
                            !selected && 'xh-swatch__check--hidden'
                        )
                    })
                }),
                div({omit: !showName, className: 'xh-swatch__name', children: name})
            ]
        });
    }
});
