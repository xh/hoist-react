import type {DashViewModel} from '@xh/hoist/desktop/cmp/dash'; // Import type only
import {throwIf} from '@xh/hoist/utils/js';
import type {PersistenceProviderConfig} from '../PersistenceProvider';
import {PersistenceProvider} from '../PersistenceProvider';

/**
 * PersistenceProvider that stores state within a DashViewModel.
 */
export class DashViewProvider<S> extends PersistenceProvider<S> {
    readonly dashViewModel: DashViewModel;

    constructor(cfg: PersistenceProviderConfig<S>) {
        super(cfg);
        const {dashViewModel} = cfg.persistOptions;
        throwIf(!dashViewModel, `DashViewProvider requires a 'dashViewModel'.`);
        this.dashViewModel = dashViewModel;
        dashViewModel.registerProvider(this);
    }

    //----------------
    // Implementation
    //----------------
    override readRaw() {
        const {viewState} = this.dashViewModel;
        return viewState ?? {};
    }

    override writeRaw(data) {
        this.dashViewModel.viewState = data;
    }

    override destroy() {
        this.dashViewModel?.unregisterProvider(this);
        super.destroy();
    }
}
