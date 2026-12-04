/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {hoistCmp} from '@xh/hoist/core';
import type {HoistProps} from '@xh/hoist/core';
import type {OverlayProps} from '@xh/hoist/desktop/cmp/dialog/impl/Overlay';
import {OVERLAY_SCROLL_CONTAINER, overlay} from '@xh/hoist/desktop/cmp/dialog/impl/Overlay';
import classNames from 'classnames';
import '@xh/hoist/desktop/register';
import './Mask.scss';

/**
 * Desktop overlay for a Mask that fills the viewport.
 * @internal
 */
export const maskImpl = hoistCmp.factory<HoistProps & Pick<OverlayProps, 'onClick'>>({
    model: false,
    render({className, children, onClick}) {
        return overlay({
            className: classNames(className, OVERLAY_SCROLL_CONTAINER),
            autoFocus: false,
            isOpen: true,
            canEscapeKeyClose: false,
            onClick,
            children
        });
    }
});
