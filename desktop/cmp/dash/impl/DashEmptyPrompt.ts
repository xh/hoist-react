/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {vbox} from '@xh/hoist/cmp/layout';
import {hoistCmp} from '@xh/hoist/core';
import {useEffect, useRef} from 'react';
import './DashEmptyPrompt.scss';

/**
 * Covers an empty dashboard with its prompt to add a view. Takes focus on mount, so the add button
 * is one Tab away.
 * @internal
 */
export const dashEmptyPrompt = hoistCmp.factory({
    displayName: 'DashEmptyPrompt',
    className: 'xh-dash-empty-prompt',
    model: false,
    observer: false,

    render({className, children}) {
        const ref = useRef<HTMLDivElement>(null);
        useEffect(() => ref.current?.focus(), []);

        return vbox({ref, className, tabIndex: -1, children});
    }
});
