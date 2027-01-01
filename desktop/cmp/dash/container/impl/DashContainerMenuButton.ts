import {popover} from '@xh/hoist/cmp/popover';
import {hoistCmp} from '@xh/hoist/core';
import {button} from '@xh/hoist/cmp/button';
import {Icon} from '@xh/hoist/icon';
import {dashContainerContextMenu} from './DashContainerContextMenu';

/**
 * Button and popover for displaying the context menu. Apps can control whether this button is
 * displayed via DashContainerModel's `showMenuButton` config.
 *
 * @internal
 */
export const dashContainerMenuButton = hoistCmp.factory({
    className: 'xh-dash-container-menu-btn',
    model: null,

    render({stack, dashContainerModel, className}) {
        if (dashContainerModel.contentLocked || !dashContainerModel.showMenuButton) return null;

        return popover({
            position: 'bottom',
            children: button({
                icon: Icon.ellipsisVertical(),
                className
            }),
            content: dashContainerContextMenu({stack, dashContainerModel})
        });
    }
});
