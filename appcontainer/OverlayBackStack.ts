/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {last, pull} from 'lodash';

interface Layer {
    close: () => void;
}

/** Key in `history.state` that marks a guard entry, and holds its position among the guards. */
const DEPTH_KEY = 'xhOverlayDepth';

/** Time for a layer to close, or refuse to, before a guard entry is restored for it. */
const RESYNC_MS = 100;

/**
 * Closes the topmost open overlay on browser Back in a mobile app, before the router sees the event.
 *
 * Each open layer is backed by a guard: a history entry with the URL of the current page. Back then
 * leaves a guard, not the page.
 *
 * A layer closed any other way, such as by its own button, leaves its guard behind. Removing it
 * would take an async `history.back()`, which races with a route change made as the layer closes.
 * A guard left behind is instead reused by the next layer, replaced by the next route change, as
 * router5 replaces any entry without a route in its state, or skipped by the next Back.
 *
 * Free of other Hoist imports, as it depends only on browser history.
 * @internal
 */
export class OverlayBackStack {
    private layers: Layer[] = [];
    /** Number of guards on top of the current page's own history entry. */
    private depth = 0;
    private guardedUrl: string = null;
    private isListening = false;
    private resyncTimer: number = null;

    /**
     * Add a layer that has just opened on top of any others.
     * @param close - asks the layer to close. It can stay open, e.g. to confirm unsaved changes.
     * @returns function to remove the layer once closed.
     */
    add(close: () => void): () => void {
        const layer = {close};
        this.layers.push(layer);
        if (!this.isListening) {
            // Capture, to run before router5's listener on the same target.
            window.addEventListener('popstate', this.onPopState, {capture: true});
            this.isListening = true;
        }
        this.sync();
        return () => pull(this.layers, layer);
    }

    /** Call when the router has changed route, and so written to the current history entry. */
    noteRouteChange() {
        this.depth = getDepth(window.history.state);
        if (this.layers.length) this.scheduleSync();
    }

    destroy() {
        window.clearTimeout(this.resyncTimer);
        window.removeEventListener('popstate', this.onPopState, {capture: true});
    }

    //------------------------
    // Implementation
    //------------------------
    /** Add guards until there is one for each open layer. */
    private sync() {
        const {history, location} = window;
        while (this.depth < this.layers.length) {
            this.depth++;
            this.guardedUrl = location.href;
            history.pushState({[DEPTH_KEY]: this.depth}, '', location.href);
        }
    }

    private scheduleSync() {
        window.clearTimeout(this.resyncTimer);
        this.resyncTimer = window.setTimeout(() => this.sync(), RESYNC_MS);
    }

    private onPopState = (e: PopStateEvent) => {
        const {depth, layers} = this,
            newDepth = getDepth(e.state),
            leftGuards = depth > 0 && window.location.href === this.guardedUrl;

        // A move between pages. Leave it to the router.
        if (newDepth === 0 && !leftGuards) {
            this.depth = 0;
            return;
        }

        e.stopImmediatePropagation();

        // Returned from a skipped guard above. See below.
        if (newDepth === depth) return;

        // Arrived on a guard left behind, from a later page or by Forward. Pass over it.
        if (newDepth > depth) {
            window.history.back();
            return;
        }

        this.depth = newDepth;
        if (newDepth < layers.length) {
            last(layers).close();
            this.scheduleSync();
        } else {
            // Left a guard whose layer had already closed. Go on to what the user meant to leave.
            window.history.back();
        }
    };
}

function getDepth(state: any): number {
    return state?.[DEPTH_KEY] ?? 0;
}
