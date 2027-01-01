import {createContext, useContext} from 'react';

/**
 * Holds the element that Hoist popovers and other overlays portal into - set by Hoist's internal
 * `portalContainerProvider`, e.g. for the popped-out Inspector.
 * @internal
 */
export const PortalContainerContext = createContext<HTMLElement>(null);

/**
 * The container set by the nearest `portalContainerProvider`, or null for `document.body`.
 * @internal
 */
export function usePortalContainer(): HTMLElement {
    return useContext(PortalContainerContext);
}
