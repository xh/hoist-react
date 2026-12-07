/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {GroupingChooserModel} from '@xh/hoist/cmp/grouping';
import {groupingChooser, type GroupingChooserProps} from '@xh/hoist/desktop/cmp/grouping';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {press} from '@xh/hoist/test-support/dom';
import {render, screen, waitFor} from '@testing-library/react';
import {createElement, Fragment} from 'react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * How the desktop GroupingChooser opens and closes its editor popover. Toolbars often hold
 * several choosers side by side.
 */
describe('GroupingChooser', () => {
    beforeAll(() => initTestAppAsync());

    it('closes on a second click of its own button', async () => {
        render(chooser('a'));

        press(screen.getByTestId('a'));
        await screen.findByTestId('a-editor');

        press(screen.getByTestId('a'));
        await waitFor(() => expect(screen.queryByTestId('a-editor')).toBeNull());
    });

    it('closes when the button of another chooser is clicked', async () => {
        render(createElement(Fragment, null, chooser('a'), chooser('b')));

        press(screen.getByTestId('a'));
        await screen.findByTestId('a-editor');

        press(screen.getByTestId('b'));
        await screen.findByTestId('b-editor');
        await waitFor(() => expect(screen.queryByTestId('a-editor')).toBeNull());
    });

    it('closes when its own box is clicked outside the button', async () => {
        const {container} = render(chooser('a', {padding: 10, className: 'outer'}));

        press(screen.getByTestId('a'));
        await screen.findByTestId('a-editor');

        press(container.querySelector('.outer'));
        await waitFor(() => expect(screen.queryByTestId('a-editor')).toBeNull());
    });

    it('derives ids for each level and the add-level select from the editor testId', async () => {
        render(chooser('a'));
        press(screen.getByTestId('a'));
        await screen.findByTestId('a-editor');

        expect(screen.getByTestId('a-editor-level-region-select')).toBeTruthy();
        expect(screen.getByTestId('a-editor-add-select')).toBeTruthy();

        press(screen.getByTestId('a-editor-level-region-remove-btn'));
        await waitFor(() =>
            expect(screen.queryByTestId('a-editor-level-region-select')).toBeNull()
        );
    });
});

function chooser(testId: string, props: GroupingChooserProps = {}) {
    const model = new GroupingChooserModel({
        dimensions: ['region', 'sector'],
        initialValue: ['region']
    });
    onTestFinished(() => model.destroy());
    return groupingChooser({model, testId, ...props});
}
