/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {hoistCore, initTestAppAsync} from '@xh/hoist/test-support';
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {beforeAll, describe, expect, it} from 'vitest';
import {loginPanel} from './LoginPanel';

/** The form contract that browsers, password managers and screen readers rely on to log in. */
describe('LoginPanel', () => {
    beforeAll(() => initTestAppAsync());

    it('renders labeled, named credential fields in a form with a submit button', () => {
        const {form, username, password} = renderLogin(),
            button = screen.getByRole<HTMLButtonElement>('button', {name: 'Login'});

        expect([username.name, username.autocomplete]).toEqual(['username', 'username']);
        expect([password.name, password.autocomplete]).toEqual(['password', 'current-password']);
        expect(button.type).toBe('submit');
        expect([username, password, button].every(it => it.form === form)).toBe(true);
    });

    it('logs in when the form is submitted, without a page load', async () => {
        hoistCore.route('POST', 'xh/login', () => ({success: false}));
        const {form, username, password} = renderLogin();
        fireEvent.change(username, {target: {value: 'jdoe'}});
        fireEvent.change(password, {target: {value: 'secret'}});

        // False when the handler prevented the browser's own submission.
        expect(fireEvent.submit(form)).toBe(false);
        await waitFor(() => expect(hoistCore.requestsTo('xh/login')).toHaveLength(1));
        const [req] = hoistCore.requestsTo('xh/login');
        expect(req.form).toMatchObject({username: 'jdoe', password: 'secret'});
    });
});

function renderLogin() {
    const {container} = render(loginPanel());
    return {
        form: container.querySelector('form'),
        username: screen.getByLabelText<HTMLInputElement>('Username'),
        password: screen.getByLabelText<HTMLInputElement>('Password')
    };
}
