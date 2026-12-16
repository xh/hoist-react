/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {br, fragment} from '@xh/hoist/cmp/layout';
import {isHoistException} from '@xh/hoist/exception';
import type {CallContextLike} from '@xh/hoist/core';
import {HoistBase, managed, XH} from '@xh/hoist/core';
import {Icon} from '@xh/hoist/icon';
import {action} from '@xh/hoist/mobx';
import {never, wait} from '@xh/hoist/promise';
import type {Token} from '@xh/hoist/security/Token';
import type {AccessTokenSpec, AuthMethod, TokenMap} from './Types';
import {Timer} from '@xh/hoist/utils/async';
import {MINUTES, olderThan, ONE_MINUTE, SECONDS} from '@xh/hoist/utils/datetime';
import {genRandomId, isJSON, logError, throwIf} from '@xh/hoist/utils/js';
import {
    compact,
    find,
    forEach,
    head,
    isEmpty,
    isEqual,
    isObject,
    keys,
    pickBy,
    union
} from 'lodash';

export type LoginMethod = 'REDIRECT' | 'POPUP';

/**
 * Base configuration shared by all OAuth client implementations. Extended by
 * {@link MsalClientConfig} and {@link AuthZeroClientConfig} with provider-specific options.
 *
 * See the security package README (`security/README.md`) for authentication architecture
 * and setup guidance.
 *
 * @see BaseOAuthClient
 */
export interface BaseOAuthClientConfig<S extends AccessTokenSpec> {
    /** Client ID (GUID) of your app registered with your Oauth provider. */
    clientId: string;

    /**
     * Redirect URL where authentication responses can be received by your application.
     * It must exactly match one of the redirect URIs registered in the relevant OAuth authority.
     * Default is 'APP_BASE_URL' which will be replaced with the current app's base URL.
     */
    redirectUrl?: 'APP_BASE_URL' | string;

    /**
     * Redirect URL after a successful logout.
     * Default is 'APP_BASE_URL' which will be replaced with the current app's base URL.
     */
    postLogoutRedirectUrl?: 'APP_BASE_URL' | string;

    /** The method used for logging in on desktop. Default is 'REDIRECT'. */
    loginMethodDesktop?: LoginMethod;

    /** The method used for logging in on mobile. Default is 'REDIRECT'. */
    loginMethodMobile?: LoginMethod;

    /**
     * Governs an optional refresh timer that will work to keep the tokens fresh. The timer
     * refreshes the ID token, all eager access tokens, and any lazy access tokens that have
     * already been loaded. It never requests a lazy token that the app has not asked for.
     *
     * A typical refresh will use the underlying provider cache, and should not result in
     * network activity. However, if any token would expire before the next autoRefresh,
     * this client will force a call to the underlying provider to get the token.
     *
     * In order to allow aging tokens to be replaced in a timely manner, this value should be
     * significantly shorter than both the minimum token lifetime that will be
     * returned by the underlying API.
     *
     * Default is -1, disabling this behavior.
     */
    autoRefreshSecs?: number;

    /**
     * Scopes to request - if any - beyond the core `['openid', 'email']` scopes, which
     * this client will always request.
     */
    idScopes?: string[];

    /**
     * Optional spec for access tokens to be loaded and maintained to support access to one or more
     * different back-end resources, distinct from the core Hoist auth flow via ID token.
     *
     * Map of key to a spec for an access token. The key is an arbitrary, app-determined string
     * used to retrieve the loaded token via {@link getAccessTokenAsync}. The spec is implementation
     * specific, but will typically include scopes to be loaded for the access token and potentially
     * other metadata required by the underlying provider.
     */
    accessTokens?: Record<string, S>;

    /**
     * True to allow this client to try to re-login interactively (via pop-up) if tokens begin
     * failing to load due to specific provider exceptions indicating user interaction is required.
     * This can happen, for example, if a token expires and the refresh token is expired or
     * invalidated during the lifetime of the client.  Default is false and retry will not be
     * attempted.
     */
    reloginEnabled?: boolean;

    /**
     * Maximum time for (interactive) re-login.
     *
     * Set to a reasonably fixed amount of time, to allow user to type in password and complete
     * MFA, but not so long as to allow a problematic build-up of application requests.
     * Default 60 seconds;
     */
    reloginTimeoutSecs?: number;
}

/**
 * Implementations of this class coordinate OAuth-based login and token provision. Apps can use a
 * suitable concrete implementation to power a client-side OauthService. See `MsalClient` and
 * `AuthZeroClient`
 *
 * Initialize such a service and this client within an app's primary {@link HoistAuthModel} to use
 * the tokens it acquires to authenticate with the Hoist server. (Note this requires a suitable
 * server-side `AuthenticationService` implementation to validate the token and actually resolve
 * the user.) On init, the client impl will initiate a pop-up or redirect flow as necessary.
 */
export abstract class BaseOAuthClient<
    C extends BaseOAuthClientConfig<S>,
    S extends AccessTokenSpec
> extends HoistBase {
    /** Config loaded from UI server + init method. */
    protected config: C;

    /** ID Scopes */
    protected idScopes: string[];

    /** Specifications for access tokens, from config and {@link addAccessTokenSpec}. */
    protected accessSpecs: Record<string, S>;

    /** Method of last successful authentication for this client, if any. */
    lastAuthMethod: AuthMethod = null;

    @managed private timer: Timer;
    private loadedAccessKeys = new Set<string>();
    private lastRefreshAttempt: number;
    private TIMER_INTERVAL = 2 * SECONDS;
    private pendingRelogin: Promise<void> = null;
    private lastRelogin: {started: number; completed: number};

    //------------------------
    // Public API
    //------------------------
    constructor(config: C) {
        super();
        this.config = {
            loginMethodDesktop: 'REDIRECT',
            loginMethodMobile: 'REDIRECT',
            redirectUrl: 'APP_BASE_URL',
            postLogoutRedirectUrl: 'APP_BASE_URL',
            autoRefreshSecs: -1,
            reloginEnabled: false,
            reloginTimeoutSecs: 60,
            ...config
        };
        throwIf(!config.clientId, 'Missing OAuth clientId. Please review your configuration.');

        this.idScopes = union(['openid', 'email'], config.idScopes);
        this.accessSpecs = {...this.config.accessTokens};
    }

    /**
     * Main entry point for this object.
     *
     * @param ctx - tracing context, typically the one supplied to
     *      {@link HoistAuthModel.completeAuthAsync}.
     */
    async initAsync(ctx?: CallContextLike): Promise<void> {
        try {
            const tokens = await this.doInitAsync();
            ctx?.span?.setTag('xh.auth.method', this.lastAuthMethod);
            this.logDebug('Successfully initialized with following tokens:');
            this.logTokensDebug(tokens);
            if (this.config.autoRefreshSecs > 0) {
                this.timer = Timer.create({
                    runFn: async () => this.onTimerAsync(),
                    interval: this.TIMER_INTERVAL
                });
            }
        } catch (e) {
            if (isHoistException(e)) throw e;
            throw XH.exception({
                name: 'Auth Failed',
                message: 'Authentication has failed.',
                cause: e
            });
        }
    }

    /**
     * Request an interactive login with the underlying OAuth provider.
     */
    async loginAsync(method: LoginMethod = this.loginMethod): Promise<void> {
        return method == 'REDIRECT' ? this.doLoginRedirectAsync() : this.doLoginPopupAsync();
    }

    /**
     * Request a full logout from the underlying OAuth provider.
     */
    async logoutAsync(): Promise<void> {
        this.setSelectedUsername(null);
        await this.doLogoutAsync();
    }

    /**
     * Get an ID token.
     */
    async getIdTokenAsync(): Promise<Token> {
        return this.getWithRetry(() => this.fetchIdTokenSafeAsync(true));
    }

    /**
     * Get an Access token.
     */
    async getAccessTokenAsync(key: string): Promise<Token> {
        throwIf(!this.accessSpecs[key], `No access token spec configured for key "${key}"`);

        return this.getWithRetry(() => this.loadAccessTokenAsync(key, true));
    }

    /**
     * Add an access token spec after construction, e.g. for an API the app learns about only after
     * login. Equivalent to an entry in {@link BaseOAuthClientConfig.accessTokens}, but does not
     * itself request the token - call {@link getAccessTokenAsync} with the same key to do so.
     *
     * The original login did not ask for scopes added here, so the provider may require another
     * interactive login to grant them. See "Adding Specs at Runtime" in the package README.
     *
     * @param key - key for the token. Adding an equal spec under an existing key has no effect, but
     *      a different spec throws.
     * @param spec - spec for the token, as supported by this client.
     */
    addAccessTokenSpec(key: string, spec: S): void {
        const {accessSpecs} = this,
            existing = accessSpecs[key];
        throwIf(
            existing && !isEqual(existing, spec),
            `A different access token spec is already configured for key "${key}"`
        );

        accessSpecs[key] = spec;
    }

    /**
     * Get all configured tokens.
     */
    async getAllTokensAsync(opts?: {eagerOnly?: boolean; useCache?: boolean}): Promise<TokenMap> {
        return this.getWithRetry(() => this.fetchAllTokensAsync(opts));
    }

    /**
     * The last authenticated OAuth username.
     *
     * Provided to facilitate more efficient re-login via SSO or otherwise. Cleared on logout.
     * Note: not necessarily a currently authenticated user, and not necessarily the Hoist username.
     */
    getSelectedUsername(): string {
        return this.getLocalStorage('xhOAuthSelectedUsername');
    }

    /**
     *  Set the last authenticated OAuth username.
     *  See `getSelectedUsername()`.
     */
    setSelectedUsername(username: string): void {
        this.setLocalStorage('xhOAuthSelectedUsername', username);
    }

    //------------------------------------
    // Template methods
    //-----------------------------------
    protected abstract doInitAsync(): Promise<TokenMap>;

    protected abstract doLoginPopupAsync(): Promise<void>;

    protected abstract doLoginRedirectAsync(): Promise<void>;

    protected abstract fetchIdTokenAsync(useCache: boolean): Promise<Token>;

    protected abstract fetchAccessTokenAsync(spec: S, useCache: boolean): Promise<Token>;

    protected abstract doLogoutAsync(): Promise<void>;

    protected abstract interactiveLoginNeeded(exception: unknown): boolean;

    //---------------------------------------
    // Implementation
    //---------------------------------------
    /** Record the path by which authentication completed. Call from `doInitAsync` and login impls. */
    protected noteAuthComplete(authMethod: AuthMethod) {
        this.lastAuthMethod = authMethod;
        this.logInfo(`Authenticated user '${this.getSelectedUsername()}' via ${authMethod}`);
    }

    protected get redirectUrl() {
        const url = this.config.redirectUrl;
        return url === 'APP_BASE_URL' ? this.baseUrl : url;
    }

    protected get postLogoutRedirectUrl() {
        const url = this.config.postLogoutRedirectUrl;
        return url === 'APP_BASE_URL' ? this.baseUrl : url;
    }

    protected get loginMethod(): LoginMethod {
        return XH.isDesktop ? this.config.loginMethodDesktop : this.config.loginMethodMobile;
    }

    protected get baseUrl() {
        const {origin, pathname} = window.location,
            firstSegment = head(compact(pathname.split('/')));
        return firstSegment ? `${origin}/${firstSegment}/` : `${origin}/`;
    }

    protected get blankUrl() {
        return `${window.location.origin}/public/blank.html`;
    }

    protected popupBlockerErrorMessage: String =
        'Login popup window may have been blocked. Please check your browser for a blocked popup notification ' +
        '(typically within the URL bar). Allow all popups from this site, then refresh this page ' +
        'in your browser to try again.';

    protected defaultErrorMsg: String =
        'We are unable to authenticate you. Please ensure any pop-up windows or alternate ' +
        'browser tabs with this app open are fully closed, then refresh this tab in your browser ' +
        'to reload the application and try again.';

    /**
     * Call before redirect flow to snapshot any URL-based routing state that should be restored
     * after redirect
     *
     * @returns key - key for re-accessing this state, to be round-tripped with redirect.
     */
    protected captureRedirectState(): string {
        const {pathname, search} = window.location,
            key = genRandomId(),
            state = {
                key,
                pathname,
                search,
                timestamp: Date.now()
            };

        const recs = this.getLocalStorage('xhOAuthState', []).filter(
            r => !olderThan(r.timestamp, 5 * MINUTES)
        );

        recs.push(state);
        this.setLocalStorage('xhOAuthState', recs);
        return state.key;
    }

    /**
     * Call after redirect flow to rehydrate URL-based routing state.
     *
     * @param key - key for re-accessing this state, as round-tripped with redirect.
     */
    protected restoreRedirectState(key: string) {
        const state = find(this.getLocalStorage('xhOAuthState', []), {key});
        throwIf(!state, 'Failure in OAuth, no redirect state located.');

        this.logDebug('Restoring Redirect State', state);
        const {search, pathname} = state;
        window.history.replaceState(null, '', pathname + search);
    }

    /** Call after requesting the provider library redirect the user away for auth. */
    protected async maskAfterRedirectAsync() {
        // We expect the tab to unload momentarily and be redirected to the provider's login page.
        // Wait here to ensure we mask the app while the browser processes the redirect...
        await wait(10 * SECONDS);

        // ...but also handle an observed edge case where the browser decided to open a new tab
        // instead of redirecting the current one (https://github.com/xh/hoist-react/issues/3899).
        // Show message below if/when user swaps back to the original tab, vs. endless spinner.
        await XH.alert({
            title: 'Auth / Redirect Error',
            message: fragment(
                'Authentication did not complete as expected / tab was not redirected.',
                br(),
                br(),
                'Please click below or refresh this tab in your browser to try again.'
            ),
            confirmProps: {text: 'Reload', icon: Icon.refresh(), intent: 'primary', minimal: false}
        });

        XH.reloadApp();

        // Ensure stale init does not progress - this tab should *really* be on its way out now!
        await never();
    }

    protected async fetchAllTokensAsync(opts?: {
        eagerOnly?: boolean;
        useCache?: boolean;
    }): Promise<TokenMap> {
        const eagerOnly = opts?.eagerOnly ?? false,
            useCache = opts?.useCache ?? true,
            accessSpecs = eagerOnly
                ? pickBy(this.accessSpecs, spec => spec.fetchMode !== 'lazy') // specs are eager by default - opt-in to lazy
                : this.accessSpecs;

        return this.fetchTokensAsync(keys(accessSpecs), useCache);
    }

    protected getLocalStorage(key: string, defaultValue: any = null): any {
        const val = window.localStorage.getItem(key);
        if (!val) return defaultValue;
        return isJSON(val) ? JSON.parse(val) : val;
    }

    protected setLocalStorage(key: string, value: any) {
        if (value == null) {
            window.localStorage.removeItem(key);
            return;
        }
        if (isObject(value)) value = JSON.stringify(value);
        window.localStorage.setItem(key, value);
    }

    //-------------------
    // Implementation
    //-------------------
    private async fetchTokensAsync(accessKeys: string[], useCache: boolean): Promise<TokenMap> {
        const ret: TokenMap = {};

        await Promise.allSettled(
            accessKeys.map(async key => {
                try {
                    ret[key] = await this.loadAccessTokenAsync(key, useCache);
                } catch (e) {
                    XH.handleException(e, {logOnServer: true, showAlert: false});
                }
            })
        );

        // Do this after getting any access tokens --which can also populate the idToken cache!
        ret.id = await this.fetchIdTokenSafeAsync(useCache);

        return ret;
    }

    private async loadAccessTokenAsync(key: string, useCache: boolean): Promise<Token> {
        const ret = await this.fetchAccessTokenAsync(this.accessSpecs[key], useCache);
        this.loadedAccessKeys.add(key);
        return ret;
    }

    /** Keys of tokens to keep fresh - all eager tokens, plus any lazy tokens already loaded. */
    private get refreshKeys(): string[] {
        const {accessSpecs, loadedAccessKeys} = this;
        return keys(accessSpecs).filter(
            key => accessSpecs[key].fetchMode !== 'lazy' || loadedAccessKeys.has(key)
        );
    }

    private async fetchIdTokenSafeAsync(useCache: boolean): Promise<Token> {
        // Client libraries can apparently return expired id tokens when using local cache.
        // See: https://github.com/auth0/auth0-spa-js/issues/1089 and
        // https://github.com/AzureAD/microsoft-authentication-library-for-js/issues/4206
        // Protect ourselves from this, without losing benefits of local cache.
        let ret = await this.fetchIdTokenAsync(useCache);
        if (useCache && ret.expiresWithin(1 * MINUTES)) {
            this.logDebug('Stale ID Token loaded from the cache, reloading without cache.');
            ret = await this.fetchIdTokenAsync(false);
        }

        // Paranoia -- we don't expect this after workaround above to skip cache
        throwIf(ret.expiresWithin(ONE_MINUTE), 'Cannot get valid ID Token from provider.');
        return ret;
    }

    private async getWithRetry<V>(fn: () => Promise<V>): Promise<V> {
        const {reloginEnabled} = this.config,
            {lastRelogin, pendingRelogin} = this;

        // 0) Simple case: either no relogin possible, OR we are already working on a relogin,
        // and will take just a single shot when it completes.
        if (!reloginEnabled || !olderThan(lastRelogin?.completed, 1 * MINUTES) || pendingRelogin) {
            await pendingRelogin;
            return fn().catch(e => this.rethrowWrapped(e));
        }

        // 1) Complex case:  Take potentially two tries.
        try {
            return await fn();
        } catch (e) {
            if (!this.interactiveLoginNeeded(e)) throw e;
            // Be sure to create and join on just a single shared loginTask.
            this.pendingRelogin ??= this.getLoginTask().finally(() => (this.pendingRelogin = null));
            await this.pendingRelogin;
            return fn().catch(e => this.rethrowWrapped(e));
        }
    }

    private rethrowWrapped(e: unknown): never {
        if (!this.interactiveLoginNeeded(e)) throw e;

        throw XH.exception({
            name: 'Auth Expired',
            message: 'Your authentication has expired. Please reload the app to login again.',
            cause: e
        });
    }

    // Return a highly managed task that will attempt to relogin the user, and never throw.
    private getLoginTask(): Promise<void> {
        let started: number = Date.now(),
            completed: number;
        return this.doLoginPopupAsync()
            .timeout(this.config.reloginTimeoutSecs * SECONDS)
            .finally(() => {
                completed = Date.now();
                this.lastRelogin = XH.appContainerModel.lastRelogin = {started, completed};
            })
            .then(() => {
                this.noteAuthComplete('loginPopup');
                XH.track({
                    category: 'App',
                    message: 'Interactive reauthentication succeeded',
                    elapsed: completed - started
                });
            })
            .catch(e => {
                // Should there be a non-auth requiring way to communicate this to server?
                logError('Failed to reauthenticate', e);
            });
    }

    @action
    private async onTimerAsync(): Promise<void> {
        const {config, lastRefreshAttempt, refreshKeys} = this,
            refreshSecs = config.autoRefreshSecs * SECONDS,
            skipCacheSecs = refreshSecs + 5 * SECONDS;

        if (olderThan(lastRefreshAttempt, refreshSecs)) {
            this.lastRefreshAttempt = Date.now();
            try {
                this.logDebug('Refreshing tokens:');
                let tokens = await this.fetchTokensAsync(refreshKeys, true),
                    aging = pickBy(tokens, v => v.expiresWithin(skipCacheSecs));
                if (!isEmpty(aging)) {
                    this.logDebug(
                        `Tokens [${keys(aging).join(', ')}] have < ${skipCacheSecs}s remaining, reloading without cache.`
                    );
                    tokens = await this.fetchTokensAsync(refreshKeys, false);
                }
                this.logTokensDebug(tokens);
            } catch (e) {
                XH.handleException(e, {showAlert: false, logOnServer: false});
            }
        }
    }

    private logTokensDebug(tokens: TokenMap) {
        forEach(tokens, (token, key) => {
            this.logDebug(`Token '${key}'`, token.formattedExpiry);
        });
    }
}
