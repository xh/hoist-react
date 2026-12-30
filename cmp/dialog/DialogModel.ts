/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {Persistable, PersistOptions} from '@xh/hoist/core';
import {HoistModel, PersistableState, PersistenceProvider} from '@xh/hoist/core';
import {action, bindable, observable, runInAction} from '@xh/hoist/mobx';
import {observeResize, throwIf} from '@xh/hoist/utils/js';
import {createObservableRef} from '@xh/hoist/utils/react';
import {clamp} from 'lodash';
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
    offsetX?: number;
    offsetY?: number;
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

    /** Horizontal offset from the centered position, in px. */
    @bindable accessor offsetX: number = 0;

    /** Vertical offset from the centered position, in px. */
    @bindable accessor offsetY: number = 0;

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
            // Keep the open dialog in the window: on open, perhaps from a larger persisted window,
            // as its content grows and as the window shrinks. End any gesture cut short by a close.
            this.addReaction({
                track: () => this.ref.current,
                run: el => {
                    this.gesture = null;
                    this.unwatchSize();
                    if (!el) return;
                    this.clampPosition();
                    this.resizeObserver = observeResize(this.clampPosition, el);
                    window.addEventListener('resize', this.clampPosition);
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
        this.width = this.height = null;
        this.offsetX = this.offsetY = 0;
        this.maximized = false;
    }

    //---------------------------------------------
    // Persistable Interface
    //---------------------------------------------
    getPersistableState(): PersistableState<DialogPersistState> {
        const {width, height, offsetX, offsetY, maximized} = this,
            ret: DialogPersistState = {};
        if (this.resizable) Object.assign(ret, {width, height});
        if (this.draggable) Object.assign(ret, {offsetX, offsetY});
        if (this.maximizable) ret.maximized = maximized;
        return new PersistableState(ret);
    }

    @action
    setPersistableState(state: PersistableState<DialogPersistState>) {
        const {width, height, offsetX, offsetY, maximized} = state.value;
        if (this.resizable) Object.assign(this, {width: width ?? null, height: height ?? null});
        if (this.draggable) Object.assign(this, {offsetX: offsetX ?? 0, offsetY: offsetY ?? 0});
        if (this.maximizable) this.maximized = maximized ?? false;
    }

    //---------------------------------------------
    // Implementation (for Dialog)
    //---------------------------------------------
    /** The dialog element, while open. @internal */
    ref = createObservableRef<HTMLDivElement>();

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
     * draggable, as the user has no other way to undo the offset left by a resize.
     * @internal
     */
    onHandleDoubleClick = () => {
        runInAction(() => {
            this.width = this.height = null;
            if (!this.draggable) this.offsetX = this.offsetY = 0;
        });
    };

    /** @internal */
    onPointerMove = (e: PointerEvent) => {
        const g = this.gesture;
        if (!g) return;

        const dx = e.clientX - g.pointerX,
            dy = e.clientY - g.pointerY,
            {rect, handle} = g;

        runInAction(() => {
            if (!handle) {
                this.offsetX = clampOffset(
                    g.offsetX + dx,
                    rect.left - g.offsetX,
                    rect.width,
                    window.innerWidth
                );
                this.offsetY = clampOffset(
                    g.offsetY + dy,
                    rect.top - g.offsetY,
                    rect.height,
                    window.innerHeight
                );
                return;
            }

            // The dialog is centered, so it grows on both sides. Move it by half of each change
            // in size, to keep the edge opposite the handle in place. Grow no further than the
            // window, and read back the size the dialog takes within its min and max limits.
            if (handle.includes('e') || handle.includes('w')) {
                const sign = handle.includes('e') ? 1 : -1,
                    room = sign > 0 ? window.innerWidth - rect.left : rect.right;
                this.width = applySize(g.el, 'width', rect.width + sign * dx, room);
                this.offsetX = g.offsetX + (sign * (this.width - rect.width)) / 2;
            }
            if (handle.includes('s') || handle.includes('n')) {
                const sign = handle.includes('s') ? 1 : -1,
                    room = sign > 0 ? window.innerHeight - rect.top : rect.bottom;
                this.height = applySize(g.el, 'height', rect.height + sign * dy, room);
                this.offsetY = g.offsetY + (sign * (this.height - rect.height)) / 2;
            }
        });
    };

    /** @internal */
    onPointerUp = () => {
        if (!this.gesture) return;
        this.gesture = null;
        // The content may have grown during the gesture.
        this.clampPosition();
    };

    //-----------------
    // Implementation
    //-----------------
    // State of an in-progress move or resize.
    private gesture: {
        handle: DialogResizeHandle;
        el: HTMLElement;
        rect: DOMRect;
        pointerX: number;
        pointerY: number;
        offsetX: number;
        offsetY: number;
    } = null;

    private resizeObserver: ResizeObserver = null;

    private unwatchSize() {
        this.resizeObserver?.disconnect();
        this.resizeObserver = null;
        window.removeEventListener('resize', this.clampPosition);
    }

    private startGesture(e: PointerEvent, handle: DialogResizeHandle) {
        const el = this.ref.current;
        if (e.button !== 0 || this.maximized || !el) return;

        // Stop text selection while dragging.
        e.preventDefault();
        (e.currentTarget as Element).setPointerCapture(e.pointerId);
        this.gesture = {
            handle,
            el,
            rect: el.getBoundingClientRect(),
            pointerX: e.clientX,
            pointerY: e.clientY,
            offsetX: this.offsetX,
            offsetY: this.offsetY
        };
    }

    private clampPosition = () => {
        const el = this.ref.current;
        // A gesture keeps itself in the window.
        if (!el || this.maximized || this.gesture) return;
        const rect = el.getBoundingClientRect();
        runInAction(() => {
            this.offsetX = clampOffset(
                this.offsetX,
                rect.left - this.offsetX,
                rect.width,
                window.innerWidth
            );
            this.offsetY = clampOffset(
                this.offsetY,
                rect.top - this.offsetY,
                rect.height,
                window.innerHeight
            );
        });
    };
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

/**
 * Clamp an offset to keep the dialog in the window, given where the dialog starts with no offset.
 * A dialog larger than the window keeps its start - and so its title bar - in view.
 */
function clampOffset(offset: number, base: number, size: number, limit: number): number {
    return Math.max(-base, Math.min(offset, limit - size - base));
}
