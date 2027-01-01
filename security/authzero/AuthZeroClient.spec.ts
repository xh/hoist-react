/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type * as Auth0 from '@auth0/auth0-spa-js';
import {Auth0Client, GenericError} from '@auth0/auth0-spa-js';
import {Token} from '@xh/hoist/security';
import type {AuthZeroClientConfig} from '@xh/hoist/security/authzero';
import {AuthZeroClient} from '@xh/hoist/security/authzero';
import {initTestAppAsync} from '@xh/hoist/test-support';
import {MINUTES, SECONDS} from '@xh/hoist/utils/datetime';
import {afterEach, beforeAll, describe, expect, it, onTestFinished, vi} from 'vitest';

// Replace only Auth0's client - the errors it throws stay real.
vi.mock('@auth0/auth0-spa-js', async importOriginal => ({
    ...(await importOriginal<typeof Auth0>()),
    Auth0Client: vi.fn()
}));

/**
 * What AuthZeroClient asks Auth0 for. A scope missing from a login request only shows up against a
 * real tenant, as a token that the app can never get.
 */
describe('AuthZeroClient', () => {
    beforeAll(async () => {
        await initTestAppAsync();
    });

    afterEach(() => localStorage.clear());

    describe('addAccessTokenSpec', () => {
        const spec = {scopes: ['read:reports'], audience: 'https://api.example.com'};

        it('requests the token with the scopes and audience of the added spec', async () => {
            const auth0 = fakeAuth0(),
                client = createClient();
            await client.initAsync();

            client.addAccessTokenSpec('reports', spec);

            expect(await client.getAccessTokenAsync('reports')).toBeInstanceOf(Token);
            expect(auth0.getTokenSilently.mock.lastCall[0].authorizationParams).toEqual({
                scope: 'read:reports',
                audience: 'https://api.example.com'
            });
        });

        it('logs in again with the added scopes when the token needs interaction', async () => {
            const auth0 = fakeAuth0(),
                client = createClient({
                    reloginEnabled: true,
                    accessTokens: {trades: {...spec, scopes: ['read:trades']}}
                });
            await client.initAsync();
            let granted = false;
            auth0.getTokenSilently.mockImplementation(async ({authorizationParams}) => {
                if (authorizationParams.scope === 'read:reports' && !granted) {
                    throw new GenericError('login_required', 'Login required');
                }
                return jwt(60 * MINUTES);
            });
            auth0.loginWithPopup.mockImplementation(async () => {
                granted = true;
            });

            client.addAccessTokenSpec('reports', spec);

            expect(await client.getAccessTokenAsync('reports')).toBeInstanceOf(Token);
            expect(auth0.loginWithPopup).toHaveBeenCalledExactlyOnceWith({
                authorizationParams: {scope: 'openid email read:trades read:reports'}
            });
        });
    });
});

function createClient(config: Partial<AuthZeroClientConfig> = {}): AuthZeroClient {
    const ret = new AuthZeroClient({
        clientId: 'test-client-id',
        domain: 'tenant.auth0.com',
        audience: 'https://api.example.com',
        ...config
    });
    onTestFinished(() => ret.destroy());
    return ret;
}

/** Install a fake Auth0 client for a user who is already logged in. */
function fakeAuth0() {
    const ret = {
        isAuthenticated: vi.fn(async () => true),
        getUser: vi.fn(async () => ({email: 'jdoe@example.com'})),
        getTokenSilently: vi.fn(async (opts: PlainRequest): Promise<any> => {
            const token = jwt(60 * MINUTES);
            return opts.detailedResponse ? {id_token: token} : token;
        }),
        loginWithPopup: vi.fn(async (_opts: PlainRequest) => {})
    };
    // A regular function, as AuthZeroClient calls this with `new`.
    vi.mocked(Auth0Client).mockImplementation(function () {
        return ret as unknown as Auth0Client;
    });
    return ret;
}

type PlainRequest = Record<string, any>;

/** An unsigned JWT that expires the given number of ms from now. */
function jwt(expiresInMs: number): string {
    const encode = (obj: object) =>
            btoa(JSON.stringify(obj)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_'),
        exp = Math.floor((Date.now() + expiresInMs) / SECONDS);
    return `${encode({alg: 'none'})}.${encode({sub: 'jdoe', exp})}.sig`;
}
