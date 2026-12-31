/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {HoistRoute} from '../core';
import {HoistModel} from '../core';
import {action, observableRef} from '@xh/hoist/mobx';
import {mergeDeep} from '@xh/hoist/utils/js';
import {isOmitted} from '@xh/hoist/utils/impl';
import type {Router, State} from 'router5';
import {createRouter} from 'router5';
import browserPlugin from 'router5-plugin-browser';
// Required so downstream consumers pick up Router TS augmentation (buildUrl, etc.).
import 'router5-plugin-browser';
import {OverlayBackStack} from './OverlayBackStack';

/**
 * Top-level model for managing application routing in Hoist.
 *
 * This observable model uses Router5 (https://router5.js.org/) to manage the
 * underlying routes, presenting them to the application as a set of MobX observables.
 */
export class RouterModel extends HoistModel {
    override xhName = 'routerModel';

    /** Router5 state object representing the current state. */
    @observableRef accessor currentState: State;

    /**
     * Closes open overlays on browser Back in a mobile app.
     * @internal
     */
    overlayBackStack = new OverlayBackStack();

    /** Underlying Router5 Router object implementing the routing state. */
    router: Router = this.createRouter();

    /**
     * Does a route exist with the given fully qualified name, such as `default.grids`?
     * Check before calling `router.buildPath()` or `buildUrl()` with a name that may not be
     * registered, as both throw for an unknown route. Apps typically call `XH.hasRoute()`.
     */
    hasRoute(routeName: string): boolean {
        const flatNames = this.getRouteNames(this.router.rootNode);
        return flatNames.includes(routeName);
    }

    /**
     * Add routes to the router.
     *
     * @param routes - collection of {@link HoistRoute} specs. In addition to the standard Router5
     *      route config, each spec supports an `omit` keyword to allow declarative exclusion.
     *      Otherwise these are Router5 configs to be passed directly to the Router5 API.
     */
    addRoutes(routes: HoistRoute[]) {
        this.router.add(this.preprocessRoutes(routes));
    }

    /**
     * Add a routeName to the current route, preserving params
     * @param routeName - the routeName to append
     * @param newParams - additional params for this routeName to be merged with existing params.
     */
    appendRoute(routeName: string, newParams: object = {}) {
        const {name, params} = this.currentState;
        return this.router.navigate(`${name}.${routeName}`, mergeDeep({}, params, newParams));
    }

    /**
     * Remove last routeName from the current route, preserving params
     */
    popRoute() {
        const {name, params} = this.currentState,
            match = name.match(/.*(?=\.)/);
        if (!match) return;
        return this.router.navigate(match[0], params);
    }

    override destroy() {
        this.overlayBackStack.destroy();
        super.destroy();
    }

    //-------------------------
    // Implementation
    //-------------------------
    @action
    private setCurrentState(state) {
        this.currentState = state;
    }

    private getRouteNames(node) {
        const name = node.name,
            ret = [];

        node.children.forEach(child => {
            this.getRouteNames(child).forEach(it => {
                ret.push(name ? name + '.' + it : it);
            });
        });

        if (name) ret.push(name);
        return ret;
    }

    private createRouter() {
        const ret = createRouter(),
            {matchPath} = ret;
        // router5 fails to match `/a/?x=1` with an undeclared query param on a route with children.
        ret.matchPath = (path, source) => matchPath(stripSlashBeforeQuery(path), source);
        ret.usePlugin(browserPlugin());
        ret.subscribe(ev => {
            this.overlayBackStack.noteRouteChange();
            this.setCurrentState(ev.route);
        });
        return ret;
    }

    private preprocessRoutes(routes: HoistRoute[]): HoistRoute[] {
        const ret = routes.filter(r => !isOmitted(r));
        ret.forEach(r => {
            if (r.children) r.children = this.preprocessRoutes(r.children);
        });
        return ret;
    }
}

function stripSlashBeforeQuery(path: string): string {
    const i = path?.indexOf('?') ?? -1;
    return i > 1 && path[i - 1] === '/' ? path.slice(0, i - 1) + path.slice(i) : path;
}
