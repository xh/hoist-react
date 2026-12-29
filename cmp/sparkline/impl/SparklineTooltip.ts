/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {tooltip as tooltipCmp} from '@xh/hoist/cmp/tooltip';
import {TOOLTIP_OPEN_DELAY} from '@xh/hoist/cmp/tooltip/impl/TooltipUtils';
import type {HoistProps} from '@xh/hoist/core';
import {hoistCmp} from '@xh/hoist/core';
import type {HTMLAttributes, ReactElement, Ref} from 'react';
import {useRef, useState} from 'react';

/** Props for the element that shows the tooltip, to spread onto it. */
export type SparklineTooltipTargetProps = HTMLAttributes<HTMLElement> & {ref?: Ref<HTMLElement>};

interface SparklineTooltipProps extends HoistProps {
    /** Builds the content. Called only once the sparkline has been hovered. */
    getContent: () => ReactElement | string;

    /** Renders the sparkline itself, with props the tooltip needs on it. */
    renderTarget: (targetProps: SparklineTooltipTargetProps) => ReactElement;
}

/**
 * A Sparkline's tooltip, on desktop.
 *
 * Sparklines often render in every row of a grid, so this mounts no tooltip until the pointer
 * first rests on the sparkline. Until then it renders the sparkline with two mouse handlers. On
 * the first hover it swaps in a tooltip, opened, which then handles later hovers itself.
 * @internal
 */
export const sparklineTooltip = hoistCmp.factory<SparklineTooltipProps>({
    displayName: 'SparklineTooltip',
    model: false,
    observer: false,

    render({getContent, renderTarget}) {
        const [hasTooltip, setHasTooltip] = useState(false),
            timerId = useRef<number>(null),
            cancel = () => window.clearTimeout(timerId.current);

        if (!hasTooltip) {
            return renderTarget({
                onMouseEnter: () => {
                    cancel();
                    // Wait the Tooltip default, so the first open feels like every later one.
                    timerId.current = window.setTimeout(() => {
                        // Add no tooltip while there is no content, so a later hover tries again.
                        if (contentOf(getContent) != null) setHasTooltip(true);
                    }, TOOLTIP_OPEN_DELAY);
                },
                onMouseLeave: cancel
            });
        } else {
            // Once added, keep the tooltip even if its content goes empty. The tooltip then shows
            // nothing, and a remount would open it again while the pointer is elsewhere.
            return tooltipCmp({
                content: contentOf(getContent),
                defaultIsOpen: true,
                // Close on leave, so it does not linger over the next row of a grid.
                interactionKind: 'hover-target',
                openOnTargetFocus: false,
                renderTarget: ({isOpen, ...targetProps}) => renderTarget(targetProps)
            });
        }
    }
});

function contentOf(getContent: () => ReactElement | string): ReactElement | string {
    const content = getContent();
    return content === '' ? null : content;
}
