/**
 * Open delay for a button's tooltip. Shorter on an icon-only button, where it is the only label.
 * @internal
 */
export function buttonTooltipOpenDelay(hasText: boolean): number {
    return hasText ? 500 : 200;
}
