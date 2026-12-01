/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {createContext} from 'react';
import {elementFactory} from '../elem';
import type {ComponentSize} from '../types/Types';

/**
 * The size a row gives the sized components in it, such as buttons and inputs. A compact Toolbar
 * and a compact panel header provide `'compact'`. A component's own `size` wins over it. Popover
 * and dialog content reset it to null, so a component there keeps its own size.
 * @internal
 */
export const ComponentSizeContext = createContext<ComponentSize>(null);

/** @internal */
export const componentSizeProvider = elementFactory(ComponentSizeContext.Provider);
