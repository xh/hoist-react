/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {HoistProps, Some} from '@xh/hoist/core';
import {box, div, vbox, vspacer} from '@xh/hoist/cmp/layout';
import {spinner as spinnerCmp} from '@xh/hoist/cmp/spinner';
import {hoistCmp, HoistModel, TaskObserver, useLocalModel, XH} from '@xh/hoist/core';
import {maskImpl as desktopMaskImpl} from '@xh/hoist/dynamics/desktop';
import {computed} from '@xh/hoist/mobx';
import {withDefault} from '@xh/hoist/utils/js';
import classNames from 'classnames';
import type {ReactNode, MouseEvent} from 'react';
import './Mask.scss';

export interface MaskProps extends HoistProps {
    /** Task(s) that should be monitored to determine if the mask should be displayed. */
    bind?: Some<TaskObserver>;
    /** True (default) to contain mask within its parent, false to fill the viewport. */
    inline?: boolean;
    /** True to display mask. */
    isDisplayed?: boolean;
    /** Optional text to be displayed. */
    message?: ReactNode;
    /** Click handler */
    onClick?: (e: MouseEvent) => void;
    /** True to display a spinning image.  Default false. */
    spinner?: boolean;
}

/**
 * Mask with optional spinner and text.
 *
 * The mask can be explicitly controlled via props or bound to a Task.
 *
 * Note that the Panel component's `mask` prop provides a common and convenient method for masking
 * sections of the UI without needing to manually create or manage this component.
 */
export const [Mask, mask] = hoistCmp.withFactory<MaskProps>({
    displayName: 'Mask',
    model: false,
    className: 'xh-mask',

    render({isDisplayed, message, onClick, inline = true, spinner = false, className}, ref) {
        const impl = useLocalModel(MaskLocalModel);

        isDisplayed = withDefault(isDisplayed, impl.task?.isPending);
        message = withDefault(message, impl.task?.message);

        if (!isDisplayed) return null;

        // Desktop shows a viewport mask in an overlay, which handles focus and scrolling.
        const inOverlay = !inline && !XH.isMobileApp;
        const body = vbox({
            className: 'xh-mask-body',
            onClick: inOverlay ? onClick : null,
            children: [
                spinner ? spinnerCmp() : null,
                spinner ? vspacer(10) : null,
                message ? box({className: 'xh-mask-text', children: message}) : null
            ]
        });

        if (inOverlay) return desktopMaskImpl({className, children: body});

        return div({
            ref,
            onClick,
            className: classNames(className, inline ? 'xh-mask--inline' : 'xh-mask--viewport'),
            'aria-live': 'polite',
            children: body
        });
    }
});

class MaskLocalModel extends HoistModel {
    override xhImpl = true;

    @computed
    get task(): TaskObserver {
        const {bind} = this.componentProps;
        if (!bind) return null;
        return bind instanceof TaskObserver ? bind : TaskObserver.trackAll({tasks: bind});
    }
}
