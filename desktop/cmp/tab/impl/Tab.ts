/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {frame} from '@xh/hoist/cmp/layout';
import type {TabContainerProps} from '@xh/hoist/cmp/tab';
import {TabModel} from '@xh/hoist/cmp/tab';
import type {HoistProps, PlainObject, TestSupportProps} from '@xh/hoist/core';
import {hoistCmp, refreshContextView, uses} from '@xh/hoist/core';
import {getTestId} from '@xh/hoist/utils/js';
import {elementFromContent} from '@xh/hoist/utils/react';
import {isFunction} from 'lodash';
import {useRef} from 'react';
import {errorBoundary} from '@xh/hoist/cmp/error/ErrorBoundary';

/**
 * Wrapper for contents to be shown within a TabContainer. This Component is used by TabContainer's
 * internal implementation to:
 *
 *   - Mount/unmount its contents according to {@link TabModel.renderMode}.
 *   - Track and trigger refreshes according to {@link TabModel.refreshMode}.
 *   - Stretch its contents using a flex layout.
 *
 * @internal
 */
interface TabProps extends HoistProps<TabModel>, TestSupportProps {
    childContainerProps?: TabContainerProps['childContainerProps'];
}

export const tab = hoistCmp.factory<TabProps>({
    displayName: 'Tab',
    className: 'xh-tab',
    model: uses(TabModel, {publishMode: 'limited'}),

    render({model, childContainerProps, className, testId}) {
        const {childContainerModel, content, isActive, id, renderMode, refreshContextModel} = model,
            wasActivated = useRef(false);

        if (!wasActivated.current && isActive) wasActivated.current = true;

        if (
            !isActive &&
            (renderMode === 'unmountOnHide' || (renderMode === 'lazy' && !wasActivated.current))
        ) {
            return null;
        }

        let contentProps: PlainObject = {flex: 1};
        if (childContainerModel) {
            if (isFunction(childContainerProps)) {
                contentProps = {
                    ...contentProps,
                    ...childContainerProps({tabId: id, depth: childContainerModel.depth})
                };
            } else if (childContainerProps) {
                contentProps = {...contentProps, ...childContainerProps};
            }
        }

        return frame({
            display: isActive ? 'flex' : 'none',
            className,
            testId,
            children: refreshContextView({
                model: refreshContextModel,
                children: errorBoundary({
                    testId: getTestId(testId, 'error'),
                    children: elementFromContent(content, contentProps)
                })
            })
        });
    }
});
