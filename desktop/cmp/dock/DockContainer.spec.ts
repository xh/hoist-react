/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {div} from '@xh/hoist/cmp/layout';
import {dockContainer, DockContainerModel} from '@xh/hoist/desktop/cmp/dock';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {render} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * A Dock with compact headers makes its header buttons compact, as a compact panel header does.
 */
describe('DockContainer header size', () => {
    beforeAll(() => initTestAppAsync());

    it('makes header buttons compact in a compact header', () => {
        const model = new DockContainerModel({
            views: [{id: 'notes', title: 'Notes', content: () => div('Body')}]
        });
        onTestFinished(() => model.destroy());
        const {container} = render(dockContainer({model, compactHeaders: true}));
        const buttons = container.querySelectorAll('.xh-dock-view__header .xh-button');
        expect(buttons.length).toBeGreaterThan(0);
        buttons.forEach(it => expect(it.classList).toContain('xh-button--compact'));
    });
});
