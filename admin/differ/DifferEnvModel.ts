/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {trimEnd} from 'lodash';

import type {CallContext, Intent, LoadSpec, PlainObject} from '@xh/hoist/core';
import {HoistModel, XH} from '@xh/hoist/core';
import {action, observable, observableRef} from '@xh/hoist/mobx';

import {SECONDS} from '@xh/hoist/utils/datetime';

import type {DifferInstance, DifferOperation, DifferSnapshot} from './Types';

/**
 * Where an environment's records come from:
 *  - `local` - the environment this Admin Console runs in.
 *  - `remote` - another running environment, read and written directly from the browser.
 *  - `snapshot` - records exported from an environment earlier. Read-only.
 */
export type DifferEnvKind = 'local' | 'remote' | 'snapshot';

/**
 * Outcome of the last attempt to load an environment:
 *  - `ready` - records loaded.
 *  - `unreachable` - no response from the URL. The server is down, the URL is wrong, or it does
 *    not allow requests from this origin.
 *  - `wrongApp` - the URL serves a different application.
 *  - `unauthenticated` - the browser has no session with the environment.
 *  - `forbidden` - the user is signed in there, but lacks the `HOIST_ADMIN_READER` role.
 *  - `error` - any other failure.
 */
export type DifferEnvStatus =
    'ready' | 'unreachable' | 'wrongApp' | 'unauthenticated' | 'forbidden' | 'error';

/** What an environment reports about itself and the user's session there. */
export interface DifferEnvInfo {
    appEnvironment?: string;
    appVersion?: string;
    username?: string;
    /** True if the user holds the `HOIST_ADMIN` role there, so can write. */
    isAdmin?: boolean;
}

export interface DifferEnvConfig {
    kind: DifferEnvKind;
    /** Singular name of the entity to load, as used in its endpoints. */
    entityName: string;
    /** For a `remote` environment. */
    instance?: DifferInstance;
    /** For a `snapshot` environment. */
    snapshot?: DifferSnapshot;
}

/**
 * One environment within the Admin Console's cross-environment comparison. Loads the records of
 * an entity from that environment, reports whether it is reachable and what access the user has
 * there, and writes changes to it.
 *
 * The browser calls a remote environment directly, with the user's own session there. A remote
 * environment thus needs no credentials for any other, and enforces its own roles.
 *
 * @internal
 */
export class DifferEnvModel extends HoistModel {
    override xhImpl = true;

    readonly id: string;
    readonly kind: DifferEnvKind;
    readonly entityName: string;
    /** Root URL of the app in this environment. Null for the local environment. */
    readonly url: string;

    /** Null until the first load completes. */
    @observable accessor status: DifferEnvStatus = null;
    @observableRef accessor info: DifferEnvInfo = {};
    @observableRef accessor records: PlainObject[] = [];
    /** Epoch millis at which `records` were read from the environment. */
    @observable accessor timestamp: number = null;

    private readonly configuredName: string;

    get name(): string {
        return (
            this.configuredName ?? this.info.appEnvironment ?? (this.isLocal ? 'Local' : this.host)
        );
    }

    /** Host of the URL, or the URL as given if it does not parse. */
    private get host(): string {
        try {
            return new URL(this.url).host;
        } catch (ignored) {
            return this.url;
        }
    }

    get isLocal(): boolean {
        return this.kind === 'local';
    }

    get isSnapshot(): boolean {
        return this.kind === 'snapshot';
    }

    get isReady(): boolean {
        return this.status === 'ready';
    }

    get isProduction(): boolean {
        return this.info.appEnvironment === 'Production';
    }

    /** True if changes can be applied to this environment. */
    get canWrite(): boolean {
        return this.isReady && !this.isSnapshot && !!this.info.isAdmin;
    }

    /** Short description of the current status. */
    get statusText(): string {
        const {status, isSnapshot, canWrite} = this;
        if (!status) return 'Connecting...';
        if (isSnapshot) return 'Snapshot';
        if (status === 'ready') return canWrite ? 'Connected' : 'Read-only';
        return STATUS_TEXT[status];
    }

    get statusIntent(): Intent {
        const {status} = this;
        if (!status) return null;
        if (status === 'ready') return this.isSnapshot ? 'primary' : 'success';
        return status === 'unauthenticated' || status === 'forbidden' ? 'warning' : 'danger';
    }

    constructor({kind, entityName, instance, snapshot}: DifferEnvConfig) {
        super();
        this.kind = kind;
        this.entityName = entityName;

        switch (kind) {
            case 'local':
                this.id = 'local';
                this.url = null;
                break;
            case 'remote':
                this.url = trimEnd(instance.url, '/');
                this.id = this.url;
                this.configuredName = instance.name;
                break;
            case 'snapshot':
                this.url = snapshot.url;
                this.id = `snapshot-${XH.genId()}`;
                this.configuredName = `${snapshot.environment ?? 'Snapshot'} (snapshot)`;
                this.setLoaded(
                    snapshot.data,
                    {appEnvironment: snapshot.environment},
                    snapshot.timestamp
                );
                break;
        }
    }

    override async doLoadAsync(loadSpec: LoadSpec) {
        if (this.isSnapshot) return;

        await this.runner({loadSpec})
            .span('load')
            .run(async ctx => {
                const applyResult = await (this.isLocal
                    ? this.loadLocalAsync(ctx)
                    : this.loadRemoteAsync(ctx));
                // A newer load has started - its result wins, whichever returns last.
                if (!loadSpec.isStale) applyResult();
            });
    }

    /** Read the current records of this environment, without updating this model. */
    async fetchRecordsAsync(ctx?: CallContext): Promise<PlainObject[]> {
        const {entityName} = this,
            {data} = await XH.fetchJson(
                {url: this.apiUrl(`${entityName}DiffAdmin/${entityName}s`)},
                ctx
            );
        return data;
    }

    /**
     * Write the given creates, updates and deletes to this environment, in one transaction. This
     * environment audits them, and names the source of each.
     */
    async applyAsync(operations: Array<DifferOperation & {source: string}>, ctx?: CallContext) {
        const records = operations.map(({match, record, source}) => ({
            ...match,
            remoteValue: record,
            source
        }));
        await XH.fetchJson(
            {
                url: this.apiUrl(`${this.entityName}DiffAdmin/applyRemoteValues`),
                method: 'POST',
                params: {records: JSON.stringify(records)}
            },
            ctx
        );
    }

    /** Export the loaded records, to compare against later or from another environment. */
    createSnapshot(): DifferSnapshot {
        return {
            appCode: XH.appCode,
            entityName: this.entityName,
            environment: this.info.appEnvironment ?? this.name,
            url: this.url ?? window.location.origin,
            timestamp: this.timestamp,
            data: this.records
        };
    }

    //------------------------
    // Implementation
    //------------------------
    private async loadLocalAsync(ctx: CallContext): Promise<() => void> {
        try {
            const records = await this.fetchRecordsAsync(ctx),
                {environmentService} = XH;
            return () =>
                this.setLoaded(records, {
                    appEnvironment: environmentService.get('appEnvironment'),
                    appVersion: environmentService.get('appVersion'),
                    username: XH.getUsername(),
                    isAdmin: XH.getUser().isHoistAdmin
                });
        } catch (e) {
            this.logError('Failed to load records', e);
            return () => this.setFailed('error');
        }
    }

    private async loadRemoteAsync(ctx: CallContext): Promise<() => void> {
        // 1) A public endpoint tells us if the server is up, and that it serves this app.
        try {
            const version = await XH.fetchJson(
                {url: this.apiUrl('xh/version'), timeout: 10 * SECONDS},
                ctx
            );
            if (version.appCode !== XH.appCode) {
                return () => this.setFailed('wrongApp');
            }
        } catch (e) {
            return () => this.setFailed('unreachable');
        }

        // 2) Who the user is in that environment. The server rejects this call with no session.
        let info: DifferEnvInfo;
        try {
            const [auth, env] = await Promise.all([
                XH.fetchJson({url: this.apiUrl('xh/authStatus')}, ctx),
                XH.fetchJson({url: this.apiUrl('xh/environment')}, ctx)
            ]);
            // While the user impersonates another there, the server acts as that user.
            const {identity} = auth,
                user = identity?.apparentUser ?? identity?.user,
                roles = identity?.apparentUserRoles ?? identity?.roles;
            info = {
                appEnvironment: env.appEnvironment,
                appVersion: env.appVersion,
                username: user?.username,
                isAdmin: !!roles?.includes('HOIST_ADMIN')
            };
        } catch (e) {
            const status = e.httpStatus === 401 ? 'unauthenticated' : 'error';
            return () => this.setFailed(status);
        }

        // 3) The records, which require an admin role.
        try {
            const records = await this.fetchRecordsAsync(ctx);
            return () => this.setLoaded(records, info);
        } catch (e) {
            const status = e.httpStatus === 403 ? 'forbidden' : 'error';
            return () => this.setFailed(status, info);
        }
    }

    @action
    private setLoaded(records: PlainObject[], info: DifferEnvInfo, timestamp = Date.now()) {
        this.records = records;
        this.info = info;
        this.timestamp = timestamp;
        this.status = 'ready';
    }

    @action
    private setFailed(status: DifferEnvStatus, info: DifferEnvInfo = {}) {
        this.records = [];
        this.info = info;
        this.timestamp = null;
        this.status = status;
    }

    /** URL of an endpoint in this environment. Remote apps serve their API at the same path. */
    private apiUrl(path: string): string {
        if (this.isLocal) return path;

        // In local development the base URL can name the local server, so assume the default.
        const apiPath = XH.isDevelopmentMode ? '/api/' : XH.baseUrl;
        return `${this.url}${apiPath}${path}`;
    }
}

//------------------------
// Implementation
//------------------------
const STATUS_TEXT: Partial<Record<DifferEnvStatus, string>> = {
    unreachable: 'Unreachable',
    wrongApp: 'Different app',
    unauthenticated: 'Not signed in',
    forbidden: 'No admin access',
    error: 'Failed to load'
};
