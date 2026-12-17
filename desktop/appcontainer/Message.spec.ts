/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {MessageSourceModel} from '@xh/hoist/appcontainer/MessageSourceModel';
import {button} from '@xh/hoist/cmp/button';
import {fragment} from '@xh/hoist/cmp/layout';
import type {MessageSpec} from '@xh/hoist/core';
import {messageSource} from '@xh/hoist/desktop/appcontainer/MessageSource';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {act, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

/**
 * How the desktop dialog behind `XH.prompt()` and friends responds to the keyboard.
 */
describe('Message (desktop)', () => {
    beforeAll(() => initTestAppAsync());

    it.each<[string, MessageSpec, string, unknown]>([
        ['its input', {input: {}}, 'Q3 Report', 'Q3 Report'],
        ['its extra confirmation', {extraConfirmText: 'delete'}, 'delete', true]
    ])('confirms once on Enter in %s, without reopening', async (_, spec, text, expected) => {
        const onResult = vi.fn(),
            {onOpen, opener} = renderOpener(spec, onResult);

        opener.focus();
        fireEvent.click(opener);
        const input = await screen.findByRole('textbox');
        await waitFor(() => expect(document.activeElement).toBe(input));
        fireEvent.change(input, {target: {value: text}});

        await pressEnterAsync(() => expect(document.activeElement).toBe(opener));

        expect(onResult).toHaveBeenCalledExactlyOnceWith(expected);
        expect(onOpen).toHaveBeenCalledOnce();
        expect(screen.queryByRole('dialog')).toBeNull();
    });
});

//------------------
// Helpers
//------------------
/** Render a button that opens a message, as an app would. */
function renderOpener(spec: MessageSpec, onResult: (result: unknown) => void) {
    const model = new MessageSourceModel(),
        onOpen = vi.fn(() => {
            model.confirm({message: 'Continue?', ...spec}).then(onResult);
        }),
        ret = render(fragment(button({text: 'Open', onClick: onOpen}), messageSource({model})));
    onTestFinished(() => {
        ret.unmount();
        model.destroy();
    });
    return {onOpen, opener: screen.getByText('Open').closest('button')};
}

/**
 * Press Enter in the focused element, then wait for `afterKeyDown` to pass.
 *
 * jsdom does not click a button on Enter, so this does as a browser does: unless the keydown was
 * prevented, the key press goes to the element focused by then, and clicks it if it is a button.
 */
async function pressEnterAsync(afterKeyDown: () => void) {
    const proceed = fireEvent.keyDown(document.activeElement, {key: 'Enter'});
    await waitFor(afterKeyDown);

    const {activeElement} = document;
    if (proceed && activeElement instanceof HTMLButtonElement) fireEvent.click(activeElement);
    await act(async () => {});
}
