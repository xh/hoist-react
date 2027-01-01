import {FloatingFocusManager, FloatingNode, FloatingPortal, FloatingTree} from '@floating-ui/react';
import {elementFactory} from '@xh/hoist/core';

export const floatingFocusManager = elementFactory(FloatingFocusManager),
    floatingNode = elementFactory(FloatingNode),
    floatingPortal = elementFactory(FloatingPortal),
    floatingTree = elementFactory(FloatingTree);
