/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {ComponentSize, Intent} from '@xh/hoist/core';
import {createContext} from 'react';

/** The props a ButtonGroup applies to each Button within it. */
export interface ButtonGroupContextValue {
    intent?: Intent;
    minimal?: boolean;
    outlined?: boolean;
    size?: ComponentSize;
}

/**
 * Carries a ButtonGroup's `intent`, `minimal`, `outlined` and `size` to every Button rendered within it,
 * including those inside wrappers such as RefreshButton or RecordActionButton. Popover content
 * resets it, so a group does not restyle the buttons in a menu or popover opened from it.
 * @internal
 */
export const ButtonGroupContext = createContext<ButtonGroupContextValue>(null);
