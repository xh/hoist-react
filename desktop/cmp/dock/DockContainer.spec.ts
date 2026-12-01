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

    function headerButtons(compactHeaders: boolean): HTMLElement[] {
        const model = new DockContainerModel({
            views: [{id: 'notes', title: 'Notes', content: () => div('Body')}]
        });
        onTestFinished(() => model.destroy());
        const {container} = render(dockContainer({model, compactHeaders}));
        return [...container.querySelectorAll<HTMLElement>('.xh-dock-view__header .xh-button')];
    }

    it('makes header buttons compact in a compact header', () => {
        const buttons = headerButtons(true);
        expect(buttons.length).toBeGreaterThan(0);
        buttons.forEach(it => expect(it.classList).toContain('xh-button--compact'));
    });

    it('leaves header buttons standard in a standard header', () => {
        headerButtons(false).forEach(it =>
            expect(it.classList).not.toContain('xh-button--compact')
        );
    });
});
