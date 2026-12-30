/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {Persistable, PersistOptions} from '@xh/hoist/core';
import {HoistModel, PersistableState, PersistenceProvider} from '@xh/hoist/core';
import {action, bindable, computed, observable, observableRef, runInAction} from '@xh/hoist/mobx';
import {observeResize, throwIf} from '@xh/hoist/utils/js';
import {createObservableRef} from '@xh/hoist/utils/react';
import {clamp, invokeMap} from 'lodash';
import type {MouseEvent, PointerEvent} from 'react';

/**
 * Configuration for a {@link DialogModel}. With no config, a dialog behaves as it does without
 * a model: fixed in size and centered.
 */
export interface DialogConfig {
    /** True to let the user resize the dialog by dragging its edges and corners. */
    resizable?: boolean;

    /** True to let the user move the dialog by dragging its title bar. */
    draggable?: boolean;

    /** True to add a title bar button that maximizes the dialog to fill the window. */
    maximizable?: boolean;

    /** Options to persist the dialog's size, position and maximized state, as enabled. */
    persistWith?: PersistOptions;

    /** @internal */
    xhImpl?: boolean;

    /** See {@link HoistBase.xhName}. */
    xhName?: string;
}

export interface DialogPersistState {
    width?: number;
    height?: number;
    x?: number;
    y?: number;
    maximized?: boolean;
}

/** An edge or corner of the dialog, by compass point. */
export type DialogResizeHandle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

/**
 * Optional model for a {@link Dialog}, to let the user resize, move and maximize it. A dialog
 * creates a default model when not given one, with all three disabled.
 *
 * The user's size, in px, wins over the dialog's `width` and `height` props. Its `minWidth`,
 * `maxWidth`, `minHeight` and `maxHeight` props still apply, and limit the resize.
 */
export class DialogModel extends HoistModel implements Persistable<DialogPersistState> {
    declare config: DialogConfig;

    //-----------------------
    // Immutable Properties
    //-----------------------
    readonly resizable: boolean;
    readonly draggable: boolean;
    readonly maximizable: boolean;

    //---------------------
    // Observable State
    //---------------------
    /** Width set by the user, in px. Null for the dialog's own width. */
    @bindable accessor width: number = null;

    /** Height set by the user, in px. Null for the dialog's own height. */
    @bindable accessor height: number = null;

    /**
     * Distance from the left of the window set by the user, in px. Null for centered. The dialog
     * always renders within the window, but a smaller window does not change this value. The dialog
     * returns to it when there is room again.
     */
    @bindable accessor x: number = null;

    /** Distance from the top of the window set by the user, in px. Null for centered. See `x`. */
    @bindable accessor y: number = null;

    /** True while the dialog fills the window. */
    @observable accessor maximized: boolean = false;

    constructor({
        resizable = false,
        draggable = false,
        maximizable = false,
        persistWith = null,
        xhName = null,
        xhImpl = false
    }: DialogConfig = {}) {
        super();
        this.xhImpl = xhImpl;
        this.xhName = xhName;
        this.resizable = resizable;
        this.draggable = draggable;
        this.maximizable = maximizable;

        if (draggable || resizable) {
            // Measure the room to move while open, as the content or the window changes size. End
            // any gesture cut short by a close.
            this.addReaction({
                track: () => this.ref.current,
                run: el => {
                    this.gesture = null;
                    this.unwatchSize();
                    if (!el) return;
                    this.updateRoom();
                    this.resizeObservers = [el, getContainer(el)].map(it =>
                        observeResize(this.updateRoom, it)
                    );
                }
            });
        }

        if (persistWith) {
            PersistenceProvider.create({
                persistOptions: {path: 'dialog', ...persistWith},
                target: this
            });
        }
    }

    override destroy() {
        this.unwatchSize();
        super.destroy();
    }

    //-----------------
    // Actions
    //-----------------
    @action
    setMaximized(maximized: boolean) {
        throwIf(maximized && !this.maximizable, 'Dialog does not support maximizing.');
        // Maximizing removes the resize handles, so one in use never gets its pointer up.
        this.gesture = null;
        this.maximized = maximized;
    }

    toggleMaximized() {
        this.setMaximized(!this.maximized);
    }

    /** Restore the dialog's own size and centered position. */
    @action
    reset() {
        this.width = this.height = this.x = this.y = null;
        this.maximized = false;
    }

    //---------------------------------------------
    // Persistable Interface
    //---------------------------------------------
    getPersistableState(): PersistableState<DialogPersistState> {
        const {width, height, x, y, maximized} = this,
            ret: DialogPersistState = {};
        if (this.resizable) Object.assign(ret, {width, height});
        if (this.draggable) Object.assign(ret, {x, y});
        if (this.maximizable) ret.maximized = maximized;
        return new PersistableState(ret);
    }

    @action
    setPersistableState(state: PersistableState<DialogPersistState>) {
        const {width, height, x, y, maximized} = state.value;
        if (this.resizable) Object.assign(this, {width: width ?? null, height: height ?? null});
        if (this.draggable) Object.assign(this, {x: x ?? null, y: y ?? null});
        if (this.maximizable) this.maximized = maximized ?? false;
    }

    //---------------------------------------------
    // Implementation (for Dialog)
    //---------------------------------------------
    /** The dialog element, while open. @internal */
    ref = createObservableRef<HTMLDivElement>();

    /** Rendered `x`, kept within the window. Null for centered. @internal */
    @computed
    get left(): number {
        return keepWithin(this.x, this.room?.x);
    }

    /** Rendered `y`, kept within the window. Null for centered. @internal */
    @computed
    get top(): number {
        return keepWithin(this.y, this.room?.y);
    }

    /** Start a move from the title bar. @internal */
    onHeaderPointerDown = (e: PointerEvent) => {
        if (!this.draggable || !isTitleBarEvent(e)) return;
        this.startGesture(e, null);
    };

    /** Toggle maximized on a double-click on the title bar. @internal */
    onHeaderDoubleClick = (e: MouseEvent) => {
        if (this.maximizable && isTitleBarEvent(e)) this.toggleMaximized();
    };

    /** Start a resize from an edge or corner. @internal */
    onHandlePointerDown(e: PointerEvent, handle: DialogResizeHandle) {
        this.startGesture(e, handle);
    }

    /**
     * Restore the dialog's own size on a double-click on an edge or corner. Center it too if not
     * draggable, as the user has no other way to undo the position set by a resize.
     * @internal
     */
    onHandleDoubleClick = () => {
        runInAction(() => {
            this.width = this.height = null;
            if (!this.draggable) this.x = this.y = null;
        });
    };

    /** @internal */
    onPointerMove = (e: PointerEvent) => {
        const g = this.gesture;
        if (!g) return;

        const dx = e.clientX - g.pointerX,
            dy = e.clientY - g.pointerY,
            {el, handle, area} = g;

        // Ignore the small movement of a click, which would otherwise set the position.
        if (!g.started && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
        g.started = true;

        runInAction(() => {
            if (!handle) {
                this.x = keepWithin(g.x + dx, this.room.x);
                this.y = keepWithin(g.y + dy, this.room.y);
                return;
            }

            // Set the position too, so a centered dialog stays put as it changes size. Grow no
            // further than the window. A resize from the left or top holds the opposite edge.
            this.x = g.x;
            this.y = g.y;
            if (handle.includes('e')) {
                this.width = applySize(el, 'width', g.width + dx, area.width - g.x);
            }
            if (handle.includes('w')) {
                const right = g.x + g.width;
                this.width = applySize(el, 'width', g.width - dx, right);
                this.x = right - this.width;
            }
            if (handle.includes('s')) {
                this.height = applySize(el, 'height', g.height + dy, area.height - g.y);
            }
            if (handle.includes('n')) {
                const bottom = g.y + g.height;
                this.height = applySize(el, 'height', g.height - dy, bottom);
                this.y = bottom - this.height;
            }
            this.updateRoom();
        });
    };

    /** @internal */
    onPointerUp = () => {
        this.gesture = null;
    };

    //-----------------
    // Implementation
    //-----------------
    // State of an in-progress move or resize, with the dialog's size and position at its start.
    private gesture: {
        handle: DialogResizeHandle;
        el: HTMLElement;
        area: Bounds;
        pointerX: number;
        pointerY: number;
        // True once the pointer has moved far enough to be a drag, not a click.
        started: boolean;
    } & Bounds = null;

    // Greatest `x` and `y` that keep the open dialog in the window.
    @observableRef private accessor room: {x: number; y: number} = null;

    private resizeObservers: ResizeObserver[] = [];

    private unwatchSize() {
        invokeMap(this.resizeObservers, 'disconnect');
        this.resizeObservers = [];
    }

    private startGesture(e: PointerEvent, handle: DialogResizeHandle) {
        const el = this.ref.current;
        if (e.button !== 0 || this.maximized || !el) return;

        // Stop text selection while dragging.
        e.preventDefault();
        (e.currentTarget as Element).setPointerCapture(e.pointerId);

        // Start from where the dialog is, which for a smaller window is not at its own `x` and `y`.
        const area = getArea(el),
            {left, top, width, height} = el.getBoundingClientRect();
        this.gesture = {
            handle,
            el,
            area,
            pointerX: e.clientX,
            pointerY: e.clientY,
            started: false,
            x: Math.round(left - area.x),
            y: Math.round(top - area.y),
            width,
            height
        };
    }

    private updateRoom = () => {
        const el = this.ref.current;
        // A maximized dialog has no room. Keep the last value, for when it is restored.
        if (!el || this.maximized) return;
        const area = getArea(el),
            {width, height} = el.getBoundingClientRect();
        runInAction(() => (this.room = {x: area.width - width, y: area.height - height}));
    };
}

/** Distance in px that the pointer must move, while pressed, to start a move or resize. */
const DRAG_THRESHOLD = 3;

interface Bounds {
    x: number;
    y: number;
    width: number;
    height: number;
}

function getContainer(el: HTMLElement): HTMLElement {
    return el.closest('.xh-dialog__container');
}

/** The area a dialog can use - its container, which fills the window, less any safe area insets. */
function getArea(el: HTMLElement): Bounds {
    const container = getContainer(el),
        {left, top, width, height} = container.getBoundingClientRect(),
        style = window.getComputedStyle(container),
        [pt, pr, pb, pl] = [
            style.paddingTop,
            style.paddingRight,
            style.paddingBottom,
            style.paddingLeft
        ].map(it => parseFloat(it) || 0);
    return {x: left + pl, y: top + pt, width: width - pl - pr, height: height - pt - pb};
}

/**
 * Limit a position to the room for it. A dialog larger than the window keeps its start - and so its
 * title bar - in view.
 */
function keepWithin(pos: number, room: number): number {
    if (pos == null || room == null) return pos;
    return Math.max(0, Math.min(pos, room));
}

/**
 * True for an event on the title bar itself. A control in the title keeps its own events, as does
 * a menu or popover opened from one. Those render in a portal, but React still bubbles their events
 * to the title bar.
 */
function isTitleBarEvent(e: MouseEvent): boolean {
    const target = e.target as Element;
    return e.currentTarget.contains(target) && !target.closest(TITLE_CONTROLS);
}

const TITLE_CONTROLS = 'button, a[href], input, select, textarea, label, [role=button], .xh-input';

/** Size the dialog element, and return the size it takes within its min and max limits. */
function applySize(el: HTMLElement, dim: 'width' | 'height', size: number, limit: number): number {
    // CSS ignores a negative size, which would leave the last one in place.
    el.style[dim] = clamp(size, 0, limit) + 'px';
    const ret = dim === 'width' ? el.offsetWidth : el.offsetHeight;
    // Leave the size taken on the element, as React skips a style it has already rendered.
    el.style[dim] = ret + 'px';
    return ret;
}
