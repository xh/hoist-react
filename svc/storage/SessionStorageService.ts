import {BaseStorageService} from '@xh/hoist/svc/storage/BaseStorageService';

/**
 * Service to provide simple key/value access to browser session storage, appropriately namespaced
 * by application code and username.
 *
 * Relied upon by Hoist persistence mechanisms when using key 'sessionStorageKey'.
 */
export class SessionStorageService extends BaseStorageService {
    static instance: SessionStorageService;

    protected override get browserStorage(): Storage {
        return window.sessionStorage;
    }
}
