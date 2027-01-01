import type {DashViewSpec} from '@xh/hoist/desktop/cmp/dash/DashViewSpec';
import type {RefreshMode, RenderMode} from '@xh/hoist/core';

/**
 * Spec used to generate DashContainerViews and DashContainerViewModels.
 */
export interface DashContainerViewSpec extends DashViewSpec {
    /**
     *  Strategy for rendering this DashContainerView. If null, will default to its container's
     *  mode. See enum for description of supported modes.
     */
    renderMode?: RenderMode;

    /**
     * Strategy for refreshing this DashView. If null, will default to its container's mode.
     * See enum for description of supported modes.
     */
    refreshMode?: RefreshMode;
}
