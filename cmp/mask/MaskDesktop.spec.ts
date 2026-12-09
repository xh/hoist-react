/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {mask} from '@xh/hoist/cmp/mask';
import {div} from '@xh/hoist/cmp/layout';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render} from '@testing-library/react';
import {beforeAll, describe, expect, it, vi} from 'vitest';

/**
 * The shared Mask in a desktop app, which renders as on mobile. These guard where an inline or viewport mask renders, and that
 * a click anywhere on the mask reaches `onClick`.
 */
describe('Mask (desktop)', () => {
    beforeAll(() => initTestAppAsync());

    it('renders an inline mask inside its parent', () => {
        const {container} = render(div({className: 'parent', children: mask({isDisplayed: true})}));
        const el = container.querySelector('.xh-mask');
        expect(el.classList).toContain('xh-mask--inline');
        expect(el.parentElement.classList).toContain('parent');
    });

    it('portals a viewport mask to the body with inline: false', () => {
        const {container, unmount} = render(
            div({className: 'parent', children: mask({isDisplayed: true, inline: false})})
        );
        expect(container.querySelector('.xh-mask')).toBeNull();
        expect(document.body.querySelector('.xh-mask').classList).toContain('xh-mask--viewport');
        unmount();
    });

    it('fires onClick on a click on the mask backdrop', () => {
        const onClick = vi.fn(),
            {container} = render(mask({isDisplayed: true, message: 'Loading', onClick}));
        fireEvent.click(container.querySelector('.xh-mask'));
        expect(onClick).toHaveBeenCalledTimes(1);
    });
});
