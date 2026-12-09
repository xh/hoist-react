/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {isEmpty, isFunction, isNil, isObject, isString} from 'lodash';
import {
    type ContextMenuSpec,
    type HoistModel,
    isMenuHeading,
    isMenuItem,
    type MenuContext,
    type MenuItemLike,
    PersistableState,
    PersistenceProvider,
    type PersistOptions,
    persistOptions,
    XH
} from '@xh/hoist/core';
import {Store, type StoreConfig} from '@xh/hoist/data';
import {Icon} from '@xh/hoist/icon';
import {bindMenuHeadingContext} from '@xh/hoist/cmp/menu/impl/Menus';
import type {
    ChartContextMenuSpec,
    ChartMenuContext,
    ChartMenuToken
} from '@xh/hoist/cmp/chart/Types';

/** A chart model that offers the 'resetZoom' and 'restoreDefaults' menu items. @internal */
export interface ChartMenuOwner extends HoistModel {
    resetZoom?(): void;
    restoreDefaults(): void;
}

/**
 * Tokens for the context menu of a {@link ChartMenuOwner}: those of {@link ChartMenuToken}, plus
 * 'resetZoom' and 'restoreDefaults'.
 * @internal
 */
export type ChartMenuOwnerToken = ChartMenuToken | 'resetZoom' | 'restoreDefaults';

/** Context passed to the context menu items of a {@link ChartMenuOwner}. @internal */
export interface ChartMenuOwnerContext<M extends HoistModel> extends MenuContext {
    /** The chart model. */
    model: M;
    /** The point closest to the mouse, or null. */
    point: any;
    /** Points hovered in each series. */
    points: any[];
}

/** Context menu spec of a {@link ChartMenuOwner}. @internal */
export type ChartMenuOwnerContextMenuSpec<M extends HoistModel> = ContextMenuSpec<
    ChartMenuOwnerToken,
    ChartMenuOwnerContext<M>
>;

/**
 * Use a Store as given, or create one from a config. A created store gets a generated id for
 * each row when its config has no `idSpec`, since chart rows often have no id field.
 * @internal
 */
export function parseChartStore(owner: HoistModel, store: Store | StoreConfig): Store {
    if (store instanceof Store) return store;
    const config = store ?? {},
        ret = new Store({
            xhName: owner.childXhName('store'),
            ...config,
            idSpec: config.idSpec ?? (() => XH.genId())
        });
    ret.xhImpl = owner.xhImpl;
    return owner.markManaged(ret);
}

/**
 * Build the context menu of a chart model's internal `ChartModel`. A function spec and every
 * custom item get the chart model, never the internal one. 'resetZoom' and 'restoreDefaults'
 * act on the chart model, and the standard tokens act on the rendered chart.
 * @internal
 */
export function buildChartModelContextMenu<M extends ChartMenuOwner>(
    spec: ChartMenuOwnerContextMenuSpec<M>,
    model: M,
    defaults: ChartMenuOwnerToken[]
): ChartContextMenuSpec {
    if (spec === false) return false;
    if (isNil(spec) || spec === true) spec = defaults;

    return (e, internalCtx: ChartMenuContext) => {
        const ctx: ChartMenuOwnerContext<M> = {
                contextMenuEvent: e,
                model,
                point: internalCtx?.point ?? null,
                points: internalCtx?.points ?? []
            },
            items = isFunction(spec) ? spec(e, ctx) : (spec as MenuItemLike<any, any>[]);
        return (items ?? []).map(it => bindItem(it, ctx, model)) as any;
    };
}

/** One state value of a chart model to persist. @internal */
export interface ChartPersistEntry {
    /** True, false or PersistOptions for this entry, as given in the model's `persistWith`. */
    enabled: boolean | PersistOptions;
    path: string;
    get: () => any;
    set: (value: any) => void;
}

/**
 * Create one persistence provider per enabled entry, as `GridModel` does. Call once the model's
 * default state is set, and before it adds reactions to that state.
 * @internal
 */
export function initChartPersist(
    owner: HoistModel,
    rootPersistWith: PersistOptions,
    entries: ChartPersistEntry[]
) {
    entries
        .filter(it => it.enabled)
        .forEach(({enabled, path, get, set}) => {
            PersistenceProvider.create({
                persistOptions: persistOptions(
                    {path},
                    rootPersistWith,
                    isObject(enabled) ? enabled : null
                ),
                target: {
                    getPersistableState: () => new PersistableState(get()),
                    setPersistableState: ({value}) => set(value)
                },
                owner
            });
        });
}

//------------------
// Implementation
//------------------
function bindItem<M extends ChartMenuOwner>(
    item: MenuItemLike<any, any>,
    ctx: ChartMenuOwnerContext<M>,
    model: M
): MenuItemLike<any, any> {
    if (isString(item)) return parseToken(item, model);
    if (isMenuHeading(item)) return bindMenuHeadingContext(item, ctx);
    if (isMenuItem(item)) {
        const ret = {...item};
        if (!isEmpty(item.items)) ret.items = item.items.map(it => bindItem(it, ctx, model));
        if (item.actionFn) ret.actionFn = e => item.actionFn(e, ctx);
        if (item.prepareFn) ret.prepareFn = me => item.prepareFn(me, ctx);
        return ret;
    }
    return item;
}

function parseToken(token: string, model: ChartMenuOwner): MenuItemLike<any, any> {
    switch (token) {
        case 'resetZoom':
            return {
                text: 'Reset zoom',
                icon: Icon.zoomOut(),
                hidden: !model.resetZoom,
                actionFn: () => model.resetZoom()
            };
        case 'restoreDefaults':
            return {
                text: 'Restore defaults',
                icon: Icon.reset(),
                actionFn: () => model.restoreDefaults()
            };
        default:
            // Standard tokens, resolved by the internal ChartModel against the rendered chart.
            return token;
    }
}
