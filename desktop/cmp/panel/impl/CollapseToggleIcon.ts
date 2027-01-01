import type {IconProps} from '@xh/hoist/icon';
import {Icon} from '@xh/hoist/icon';
import type {PanelModel} from '../PanelModel';

/**
 * Chevron for a panel's collapse controls, pointing the way the panel moves when toggled.
 * @internal
 */
export function collapseToggleIcon(panelModel: PanelModel, props?: IconProps) {
    const {vertical, collapsed, contentFirst} = panelModel,
        towardStart = contentFirst !== collapsed;

    if (vertical) {
        return towardStart
            ? Icon.panelCollapseToggleUp(props)
            : Icon.panelCollapseToggleDown(props);
    }
    return towardStart ? Icon.panelCollapseToggleLeft(props) : Icon.panelCollapseToggleRight(props);
}
