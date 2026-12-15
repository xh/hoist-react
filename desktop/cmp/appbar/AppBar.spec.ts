/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {button} from '@xh/hoist/cmp/button';
import {appBar} from '@xh/hoist/desktop/cmp/appbar';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {render} from '@testing-library/react';
import {beforeAll, describe, expect, it} from 'vitest';

/**
 * An app ends its `rightItems` with '-' to set them off from the standard buttons that follow.
 */
describe('AppBar', () => {
    beforeAll(() => initTestAppAsync());

    it('keeps a trailing separator in rightItems when standard buttons follow it', () => {
        const {container} = render(appBar({rightItems: [button({text: 'Mine'}), '-']}));
        expect(rightGroup(container).querySelectorAll('[role=separator]')).toHaveLength(1);
    });

    it('drops a trailing separator in rightItems when no buttons follow it', () => {
        const {container} = render(
            appBar({
                rightItems: [button({text: 'Mine'}), '-'],
                hideAppMenuButton: true,
                hideRefreshButton: true,
                hideWhatsNewButton: true
            })
        );
        expect(rightGroup(container).querySelectorAll('[role=separator]')).toHaveLength(0);
    });
});

function rightGroup(container: HTMLElement): HTMLElement {
    return container.querySelector('.xh-appbar__group--right');
}
