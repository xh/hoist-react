/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {MessageModel} from '@xh/hoist/appcontainer/MessageModel';
import type {MessageSpec} from '@xh/hoist/core';
import {message} from '@xh/hoist/desktop/appcontainer/Message';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {render, screen} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished} from 'vitest';

/**
 * The desktop dialog for `XH.message()` and its variants. App test suites find it and its parts
 * by fixed testIds.
 */
describe('Message (desktop)', () => {
    beforeAll(() => initTestAppAsync());

    it('marks the dialog, its buttons and a prompt input with fixed testIds', () => {
        renderMessage({
            message: 'Rename the view?',
            input: {},
            confirmProps: {text: 'OK'},
            cancelProps: {text: 'Cancel'}
        });

        const dialog = screen.getByTestId('xh-message');
        expect(dialog.getAttribute('role')).toBe('dialog');
        expect(dialog.textContent).toContain('Rename the view?');
        expect(screen.getByTestId('xh-message-value-input').tagName).toBe('INPUT');
        expect(screen.getByTestId('xh-message-confirm-btn').textContent).toBe('OK');
        expect(screen.getByTestId('xh-message-cancel-btn').textContent).toBe('Cancel');
    });
});

//------------------
// Helpers
//------------------
function renderMessage(spec: MessageSpec) {
    const model = new MessageModel(spec);
    onTestFinished(() => model.destroy());
    return render(message({model}));
}
