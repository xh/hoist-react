/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {textInput} from '@xh/hoist/cmp/input';
import {LoginPanelModel} from '@xh/hoist/appcontainer/login/LoginPanelModel';
import {box, div, form, h1, label, viewport} from '@xh/hoist/cmp/layout';
import {creates, hoistCmp, XH} from '@xh/hoist/core';
import {Icon} from '@xh/hoist/icon';
import {button} from '@xh/hoist/cmp/button';
import {callout} from '@xh/hoist/cmp/callout';
import {panel} from '@xh/hoist/mobile/cmp/panel';
import type {FormEvent} from 'react';
import './LoginPanel.scss';

/**
 * A minimal username / password prompt for applications using form-based authentication.
 * Automatically created and displayed if required by AppContainer.
 *
 * @internal
 */
export const loginPanel = hoistCmp.factory({
    displayName: 'LoginPanel',
    model: creates(LoginPanelModel),

    render({model}) {
        const {loginMessage, loginPanelIcon, clientAppName} = XH.appSpec,
            {warning, loginInProgress} = model;

        // Let the browser submit the form, by Enter, the button or a password manager.
        const onSubmit = (e: FormEvent) => {
            e.preventDefault();
            model.submitAsync();
        };

        return viewport(
            panel({
                className: 'xh-login',
                testId: 'xh-login',
                children: div({
                    className: 'xh-login__content',
                    children: [
                        box({
                            className: 'xh-login__icon',
                            children: loginPanelIcon ?? Icon.shieldHalved({prefix: 'fas'})
                        }),
                        h1({className: 'xh-login__title', children: `Login to ${clientAppName}`}),
                        div({
                            className: 'xh-login__subtitle',
                            children: 'Enter your credentials to continue.'
                        }),
                        form({
                            className: 'xh-login__fields',
                            // A script calling `form.submit()` skips `onSubmit`.
                            // POST keeps credentials out of the URL.
                            method: 'post',
                            onSubmit,
                            children: [
                                field({
                                    label: 'Username',
                                    inputId: 'xh-login-username',
                                    input: textInput({
                                        bind: 'username',
                                        id: 'xh-login-username',
                                        name: 'username',
                                        leftIcon: Icon.user(),
                                        autoComplete: 'username',
                                        enablePasswordManagers: true,
                                        autoCapitalize: 'none',
                                        commitOnChange: true,
                                        testId: 'xh-login-username'
                                    })
                                }),
                                field({
                                    label: 'Password',
                                    inputId: 'xh-login-password',
                                    input: textInput({
                                        bind: 'password',
                                        id: 'xh-login-password',
                                        name: 'password',
                                        leftIcon: Icon.lock(),
                                        type: 'password',
                                        autoComplete: 'current-password',
                                        enablePasswordManagers: true,
                                        commitOnChange: true,
                                        testId: 'xh-login-password'
                                    })
                                }),
                                callout({
                                    omit: !loginMessage,
                                    marginBottom: 'var(--xh-spacing)',
                                    children: loginMessage
                                }),
                                callout({
                                    omit: !warning,
                                    intent: 'danger',
                                    marginBottom: 'var(--xh-spacing)',
                                    domAttrs: {role: 'alert'},
                                    children: warning
                                }),
                                button({
                                    className: 'xh-login__submit',
                                    icon: loginInProgress
                                        ? Icon.spinner({spin: true})
                                        : Icon.login(),
                                    text: loginInProgress ? 'Logging in...' : 'Login',
                                    intent: 'primary',
                                    type: 'submit',
                                    testId: 'xh-login-btn'
                                })
                            ]
                        })
                    ]
                })
            })
        );
    }
});

const field = hoistCmp.factory({
    model: false,
    render({label: text, inputId, input}) {
        return div({
            className: 'xh-login__field',
            children: [
                label({className: 'xh-login__field-label', htmlFor: inputId, children: text}),
                input
            ]
        });
    }
});
