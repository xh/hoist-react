/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
/**
 * Open delay for a button's tooltip. Shorter on an icon-only button, where it is the only label.
 * @internal
 */
export function buttonTooltipOpenDelay(hasText: boolean): number {
    return hasText ? 500 : 200;
}
