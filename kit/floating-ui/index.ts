/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {FloatingFocusManager, FloatingNode, FloatingPortal, FloatingTree} from '@floating-ui/react';
import {elementFactory} from '@xh/hoist/core';

export const floatingFocusManager = elementFactory(FloatingFocusManager),
    floatingNode = elementFactory(FloatingNode),
    floatingPortal = elementFactory(FloatingPortal),
    floatingTree = elementFactory(FloatingTree);
