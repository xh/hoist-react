/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {ElementFactory} from '@xh/hoist/core';
import {elementFactory} from '@xh/hoist/core';
import {createElement} from 'react';

import {DragDropProvider} from '@dnd-kit/react';
import type {DragDropProviderProps} from './DndDefaults';
import {DND_PLUGINS, DND_SENSORS} from './DndDefaults';

export {DragDropProvider};
export {useDroppable} from '@dnd-kit/react';
export {isSortable, useSortable} from '@dnd-kit/react/sortable';
export type {UseSortableInput} from '@dnd-kit/react/sortable';
export {
    Accessibility,
    AutoScroller,
    Feedback,
    KeyboardSensor,
    PointerActivationConstraints,
    PointerSensor
} from '@dnd-kit/dom';
export type {DragDropManager, DragEndEvent, DragOverEvent, DragStartEvent} from '@dnd-kit/dom';
export {Plugin} from '@dnd-kit/abstract';
export {RestrictToHorizontalAxis, RestrictToVerticalAxis} from '@dnd-kit/abstract/modifiers';

export * from './DndDefaults';
export * from './DndUtils';

/**
 * dnd-kit's provider with Hoist's sensors and plugins - `DND_SENSORS` and `DND_PLUGINS` - unless
 * the caller passes its own.
 */
function HoistDragDropProvider({
    sensors = DND_SENSORS,
    plugins = DND_PLUGINS,
    ...rest
}: DragDropProviderProps) {
    return createElement(DragDropProvider, {sensors, plugins, ...rest});
}

export const dragDropProvider: ElementFactory<DragDropProviderProps> =
    elementFactory<DragDropProviderProps>(HoistDragDropProvider);
