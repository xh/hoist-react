/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {button} from '@xh/hoist/cmp/button';
import {div, legend} from '@xh/hoist/cmp/layout';
import {tooltip as tooltipCmp} from '@xh/hoist/cmp/tooltip';
import {hoistCmp, XH} from '@xh/hoist/core';
import {Icon} from '@xh/hoist/icon';
import type {ReactNode} from 'react';
import type {CardModel} from '../CardModel';

/**
 * The inline header of a Card, in its fieldset legend. A collapsible Card gets a button that
 * toggles it. Desktop and mobile.
 * @internal
 */
export const cardHeader = hoistCmp.factory<CardModel>({
    displayName: 'CardHeader',

    render({icon, intent, title, tooltip, model}, ref) {
        let header: ReactNode = null;

        if (model.collapsible) {
            header = button({
                className: `xh-card__collapsible-header xh-card__collapsible-header--intent-${intent ?? 'none'}`,
                icon,
                intent,
                minimal: true,
                text: title,
                rightIcon: model.collapsed ? Icon.angleDown() : Icon.angleUp(),
                onClick: () => model.setCollapsed(!model.collapsed),
                ref
            });
        } else if (icon || title) {
            header = div({
                className: `xh-card__header xh-card__header--intent-${intent ?? 'none'}`,
                children: [icon, title]
            });
        }

        // Touch has no hover, so a mobile Card shows no tooltip.
        const showTooltip = tooltip && !XH.isMobileApp;
        return (
            header &&
            legend(showTooltip ? tooltipCmp({children: header, content: tooltip, intent}) : header)
        );
    }
});
