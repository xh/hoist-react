/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {Plugin} from '@dnd-kit/abstract';
import type {DragDropManager} from '@dnd-kit/dom';
import {
    Accessibility,
    AutoScroller,
    Feedback,
    KeyboardSensor,
    PointerActivationConstraints,
    PointerSensor
} from '@dnd-kit/dom';
import type {DragDropProvider} from '@dnd-kit/react';
import {isSortable} from '@dnd-kit/react/sortable';
import type {ComponentProps} from 'react';
import type {SetOptional} from 'type-fest';
import './Dnd.scss';

export type DragDropProviderProps = SetOptional<
    ComponentProps<typeof DragDropProvider>,
    'children'
>;

// Hoist's drag-and-drop defaults, shared by `SortableList` and the components and apps that use
// dnd-kit directly. `dragDropProvider` applies `DND_SENSORS` and `DND_PLUGINS` unless given its
// own. Announcements read each sortable's `data.label` and `data.count`.

/** Pass as `transition` to `useSortable`, so items settle as they do in a `SortableList`. */
export const DND_TRANSITION = {duration: 180, easing: 'cubic-bezier(0.2, 0, 0, 1)'};

// A drag starts on a 200ms hold - the lifted item is the cue that it's held - or, for a mouse, as
// soon as it moves 4px, whichever comes first. Touch waits for the hold so a finger can scroll.
const hold = () => new PointerActivationConstraints.Delay({value: 200, tolerance: 5}),
    move = () => new PointerActivationConstraints.Distance({value: 4});

const POINTER_SENSOR = PointerSensor.configure({
    activationConstraints: (e: PointerEvent) =>
        e.pointerType === 'touch' ? [hold()] : [hold(), move()]
});

// For a handle that is also clicked, a mouse drag waits for movement, so a slow click still clicks.
const CLICKABLE_POINTER_SENSOR = PointerSensor.configure({
    activationConstraints: (e: PointerEvent) => [e.pointerType === 'touch' ? hold() : move()]
});

/** Hoist's default sensors, for items grabbed by a handle. */
export const DND_SENSORS: DragDropProviderProps['sensors'] = [POINTER_SENSOR, KeyboardSensor];

/** For lists whose whole item is the handle, and may also be clicked. */
export const DND_CLICKABLE_SENSORS: DragDropProviderProps['sensors'] = [
    CLICKABLE_POINTER_SENSOR,
    KeyboardSensor
];

/** For clickable items whose Enter key has its own job, such as tabs - only Space lifts them. */
export const DND_SPACE_LIFT_SENSORS: DragDropProviderProps['sensors'] = [
    CLICKABLE_POINTER_SENSOR,
    KeyboardSensor.configure({
        keyboardCodes: {...KeyboardSensor.defaults.keyboardCodes, start: ['Space']}
    })
];

/** Hoist's auto-scroll speed - below dnd-kit's default of 25. */
const DND_SCROLL_ACCELERATION = 15;

/** Screen reader instructions for a handle that lifts and drops on Space or Enter. */
export const DND_INSTRUCTIONS =
    'To pick up the item, press Space or Enter. Use the arrow keys to move it, then press Space ' +
    'or Enter to drop it, or Escape to cancel.';

/**
 * Hoist's plugins for a `dragDropProvider`.
 * @param instructions - read to screen reader users on a handle. Name only the keys the consumer
 *      supports.
 */
export function dndPlugins({
    instructions = DND_INSTRUCTIONS
}: {instructions?: string} = {}): DragDropProviderProps['plugins'] {
    return [
        accessibility(instructions),
        AutoScroller.configure({acceleration: DND_SCROLL_ACCELERATION}),
        ...REST
    ];
}

/**
 * Clears any text selection while a drag is in progress, and during a pointer drag marks the
 * dragged item's container with `xh-dnd-pointer-drag`, which shows the grabbing cursor and blocks
 * selection within it. Stands in for dnd-kit's Cursor and PreventSelection plugins, which add and
 * remove a page-wide `*` style rule on every drag, making the browser restyle and lay out the
 * whole page as the drag starts.
 */
export class ScopedDragStyles extends Plugin<DragDropManager> {
    private scope: Element = null;

    constructor(manager: DragDropManager) {
        super(manager);
        const {monitor} = manager,
            offStart = monitor.addEventListener('dragstart', ({operation, nativeEvent}) => {
                if (this.isDisabled()) return;
                this.clearSelection();
                document.addEventListener('selectionchange', this.clearSelection, true);
                if (nativeEvent instanceof KeyboardEvent) return;
                this.scope = operation.source?.element?.parentElement;
                this.scope?.classList.add(POINTER_DRAG_CLS);
            }),
            offEnd = monitor.addEventListener('dragend', () => this.end());
        this.registerEffect(() => () => {
            offStart();
            offEnd();
        });
    }

    override destroy() {
        this.end();
        super.destroy();
    }

    private clearSelection = () => document.getSelection()?.removeAllRanges();

    private end() {
        document.removeEventListener('selectionchange', this.clearSelection, true);
        this.scope?.classList.remove(POINTER_DRAG_CLS);
        this.scope = null;
    }
}

const POINTER_DRAG_CLS = 'xh-dnd-pointer-drag';

/**
 * Cancels a pointer drag on Escape, wherever focus is. PointerSensor hears Escape only once it
 * bubbles to the body, and a Hoist overlay - a popover, a dialog - stops it first and closes.
 */
export class CancelOnEscape extends Plugin<DragDropManager> {
    constructor(manager: DragDropManager) {
        super(manager);
        const onKeyDown = (event: KeyboardEvent) => {
                if (event.key !== 'Escape') return;
                event.preventDefault();
                event.stopPropagation();
                manager.actions.stop({event, canceled: true});
            },
            stopListening = () => window.removeEventListener('keydown', onKeyDown, true),
            offStart = manager.monitor.addEventListener('dragstart', ({nativeEvent}) => {
                if (this.isDisabled() || nativeEvent instanceof KeyboardEvent) return;
                window.addEventListener('keydown', onKeyDown, true);
            }),
            offEnd = manager.monitor.addEventListener('dragend', stopListening);
        this.registerEffect(() => () => {
            offStart();
            offEnd();
            stopListening();
        });
    }
}

const accessibility = (draggable: string) =>
        Accessibility.configure({
            announcements: {
                dragstart: ({operation: {source}}) =>
                    isSortable(source)
                        ? `Picked up ${source.data.label}, position ${source.index + 1} of ${source.data.count}.`
                        : undefined,
                dragover: ({operation: {source}}) =>
                    isSortable(source)
                        ? `${source.data.label}, position ${source.index + 1} of ${source.data.count}.`
                        : undefined,
                dragend: ({operation: {source}, canceled}) => {
                    if (!isSortable(source)) return undefined;
                    const {label, count} = source.data;
                    return canceled
                        ? `Cancelled. ${label} returned to position ${source.initialIndex + 1}.`
                        : `Dropped ${label} at position ${source.index + 1} of ${count}.`;
                }
            },
            screenReaderInstructions: {draggable}
        }),
    REST = [Feedback.configure({dropAnimation: DND_TRANSITION}), ScopedDragStyles, CancelOnEscape];

/** Hoist's default plugins. */
export const DND_PLUGINS = dndPlugins();
