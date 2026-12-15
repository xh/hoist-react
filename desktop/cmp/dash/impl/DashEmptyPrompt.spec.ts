/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {div} from '@xh/hoist/cmp/layout';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {render, screen, waitFor} from '@testing-library/react';
import {createElement} from 'react';
import {beforeAll, describe, expect, it} from 'vitest';
import {dashEmptyPrompt} from './DashEmptyPrompt';

/** The prompt an empty DashContainer or DashCanvas shows in place of its views. */
describe('DashEmptyPrompt', () => {
    beforeAll(() => initTestAppAsync());

    it('renders in place, not in a portal, and takes focus on mount', async () => {
        const {container} = render(
            dashEmptyPrompt({
                children: [div('No views'), createElement('button', {type: 'button'}, 'Add View')]
            })
        );
        const prompt = container.querySelector('.xh-dash-empty-prompt');

        expect(prompt).toBeTruthy();
        expect(screen.getByText('Add View')).toBeTruthy();
        await waitFor(() => expect(document.activeElement).toBe(prompt));
    });
});
