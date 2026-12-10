/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {errorBoundary} from '@xh/hoist/cmp/error/ErrorBoundary';
import {frame} from '@xh/hoist/cmp/layout';
import {TabModel} from '@xh/hoist/cmp/tab';
import {hoistCmp, refreshContextView, uses} from '@xh/hoist/core';
import {getTestId} from '@xh/hoist/utils/js';
import {elementFromContent} from '@xh/hoist/utils/react';
import {useRef} from 'react';

/**
 * Wrapper for the contents of one slide. Unlike a tab, an inactive slide stays visible, so it
 * can animate out of view. A lazy slide renders nothing until first activated.
 *
 * @internal
 */
export const carouselSlide = hoistCmp.factory({
    displayName: 'CarouselSlide',
    className: 'xh-carousel__slide',
    model: uses(TabModel, {publishMode: 'limited'}),

    render({model, className, testId}) {
        const {content, isActive, renderMode, refreshContextModel} = model,
            wasActivated = useRef(false);

        if (isActive) wasActivated.current = true;
        if (renderMode === 'lazy' && !wasActivated.current) return null;

        return frame({
            className,
            testId,
            children: refreshContextView({
                model: refreshContextModel,
                children: errorBoundary({
                    testId: getTestId(testId, 'error'),
                    children: elementFromContent(content, {flex: 1})
                })
            })
        });
    }
});
