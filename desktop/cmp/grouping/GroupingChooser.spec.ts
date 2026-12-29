/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {GroupingChooserModel} from '@xh/hoist/cmp/grouping';
import {
    GroupingChooser,
    groupingChooser,
    type GroupingChooserProps
} from '@xh/hoist/desktop/cmp/grouping';
import {Icon} from '@xh/hoist/icon';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {press} from '@xh/hoist/test-support/dom';
import {render, screen, waitFor} from '@testing-library/react';
import {createElement, Fragment} from 'react';
import {beforeAll, beforeEach, describe, expect, it, onTestFinished} from 'vitest';

/**
 * How the desktop GroupingChooser opens and closes its editor popover, and how it applies app-wide
 * defaults. Toolbars often hold several choosers side by side.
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

    describe('defaults', () => {
        beforeEach(() => {
            const original = {...GroupingChooser.defaults};
            return () => {
                Object.assign(GroupingChooser.defaults, original);
            };
        });

        it('renders no trigger icon unless the app or instance sets one', () => {
            render(chooser('a'));
            expect(screen.getByTestId('a').querySelector('svg')).toBeNull();
        });

        it('applies app-wide defaults to an instance that does not set the prop', async () => {
            Object.assign(GroupingChooser.defaults, {
                icon: Icon.stack(),
                styleButtonAsInput: false,
                editorTitle: 'App Title'
            });
            render(chooser('a'));

            const trigger = screen.getByTestId('a');
            expect(trigger.querySelector('.fa-layer-group')).not.toBeNull();
            expect(trigger.classList).not.toContain('xh-grouping-chooser-button--as-input');

            press(trigger);
            expect((await screen.findByTestId('a-editor')).textContent).toContain('App Title');
        });

        it('takes an instance prop over the app-wide default', () => {
            Object.assign(GroupingChooser.defaults, {
                icon: Icon.stack(),
                styleButtonAsInput: false
            });
            render(chooser('a', {icon: Icon.treeList(), styleButtonAsInput: true}));

            const trigger = screen.getByTestId('a');
            expect(trigger.querySelector('.fa-layer-group')).toBeNull();
            expect(trigger.querySelector('svg')).not.toBeNull();
            expect(trigger.classList).toContain('xh-grouping-chooser-button--as-input');
        });

        it('lets an instance opt out of an app-wide icon with null', () => {
            GroupingChooser.defaults.icon = Icon.stack();
            render(chooser('a', {icon: null}));
            expect(screen.getByTestId('a').querySelector('svg')).toBeNull();
        });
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
