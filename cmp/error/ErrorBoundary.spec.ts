/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {errorBoundary} from '@xh/hoist/cmp/error';
import {tabContainer, TabContainerModel} from '@xh/hoist/cmp/tab';
import {creates, hoistCmp, HoistModel} from '@xh/hoist/core';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import '@xh/hoist/desktop/register';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {render, screen} from '@testing-library/react';
import {beforeAll, beforeEach, describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * The testIds an ErrorBoundary gives the error message it shows in place of failed content. App
 * test suites check for these to catch a view that failed to render.
 */
describe('ErrorBoundary testIds', () => {
    beforeAll(() => initTestAppAsync());

    // React and Hoist both log the error the boundary catches.
    beforeEach(() => {
        const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
        onTestFinished(() => spy.mockRestore());
    });

    it('passes its testId to the error message, which derives ids for its buttons', () => {
        render(host(errorBoundary({testId: 'chart', children: failing()})));
        expect(screen.getByTestId('chart').classList).toContain('xh-error-message');
        expect(screen.getByTestId('chart-action-btn').textContent).toBe('Retry');
        expect(screen.getByTestId('chart-details-btn').textContent).toBe('Details');
    });

    it('derives the error message id of a tab from its content testId', () => {
        const model = new TabContainerModel({tabs: [{id: 'alpha', content: failing}]});
        onTestFinished(() => model.destroy());
        render(host(tabContainer({model, testId: 'tabs'})));

        expect(screen.getByTestId('tabs-alpha-error').classList).toContain('xh-error-message');
        expect(screen.getByTestId('tabs-alpha-error-action-btn')).toBeTruthy();
    });

    it('derives ids for the title and error message of a panel from its testId', () => {
        render(
            host(
                panel({
                    testId: 'orders',
                    title: 'Orders',
                    modelConfig: {errorBoundary: true},
                    children: failing()
                })
            )
        );
        expect(screen.getByTestId('orders-error').classList).toContain('xh-error-message');
        expect(screen.getByTestId('orders-title').textContent).toBe('Orders');
    });
});

//------------------
// Helpers
//------------------
// ErrorMessage looks up any model in context, as an app's AppModel provides.
class HostModel extends HoistModel {}

const host = hoistCmp.factory({
    model: creates(HostModel),
    render: ({children}) => children
});

const failing = hoistCmp.factory({
    model: false,
    render() {
        throw new Error('Render failed');
    }
});
