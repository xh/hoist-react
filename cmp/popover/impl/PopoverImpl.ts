/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {
    arrow,
    autoPlacement,
    autoUpdate,
    type Boundary,
    flip,
    type Middleware,
    type MiddlewareState,
    offset,
    type Placement,
    safePolygon,
    type SideObject,
    shift,
    size,
    useClick,
    useDismiss,
    useFloating,
    useFloatingNodeId,
    useFloatingParentNodeId,
    useFloatingTree,
    useInteractions,
    useMergeRefs
} from '@floating-ui/react';
import {ButtonGroupContext} from '@xh/hoist/cmp/button/impl/ButtonGroupContext';
import {layoutProvider} from '@xh/hoist/core/impl/LayoutContext';
import {div, span} from '@xh/hoist/cmp/layout';
import {createElement, elementFactory, hoistCmp, XH} from '@xh/hoist/core';
import type {Rect} from '@xh/hoist/core';
import {
    floatingFocusManager,
    floatingNode,
    floatingPortal,
    floatingTree
} from '@xh/hoist/kit/floating-ui';
import {reaction} from '@xh/hoist/mobx';
import {TEST_ID} from '@xh/hoist/utils/js';
import {elementFromContent, usePortalContainer} from '@xh/hoist/utils/react';
import classNames from 'classnames';
import {clamp, isEmpty, isFinite, isFunction, isNil, isString} from 'lodash';
import type {
    FocusEvent,
    HTMLAttributes,
    KeyboardEvent,
    MouseEvent,
    ReactElement,
    ReactNode,
    RefObject,
    SyntheticEvent
} from 'react';
import {
    Children,
    cloneElement,
    Fragment,
    isValidElement,
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState
} from 'react';
import type {PopoverBoundary, PopoverPosition, PopoverProps} from '../Types';
import {popoverArrow, POPOVER_ARROW_SIZE} from './PopoverArrow';

/**
 * Gap kept between a popover and each edge of its boundary as it flips, shifts and sizes. It is
 * twice `--xh-spacing`, but never more than the target's own distance from that edge of the
 * window. A menu can then still line up with a button that sits close to the edge.
 */
function getEdgeGap(state: MiddlewareState): SideObject {
    // The browser returns `--xh-spacing-double` as unresolved calc() text, so read the base value.
    const spacing = parseFloat(
            window.getComputedStyle(state.elements.floating).getPropertyValue('--xh-spacing')
        ),
        gap = 2 * (isFinite(spacing) ? spacing : 10),
        target = state.elements.reference.getBoundingClientRect(),
        {clientWidth, clientHeight} = document.documentElement,
        cap = (distance: number) => clamp(distance, 0, gap);
    return {
        top: cap(target.top),
        right: cap(clientWidth - target.right),
        bottom: cap(clientHeight - target.bottom),
        left: cap(target.left)
    };
}

/** Elements whose click closes the popover that holds them. */
const DISMISS_SELECTOR = '.xh-popover-dismiss';

const buttonGroupContextProvider = elementFactory(ButtonGroupContext.Provider);

/** Options for Hoist's own components built on the popover, beyond the public `PopoverProps`. */
export interface PopoverImplProps extends PopoverProps {
    /** Props for the backdrop, when `hasBackdrop` is set. */
    backdropProps?: HTMLAttributes<HTMLDivElement>;

    /** ARIA role of the popup - e.g. `tooltip`. */
    popupRole?: string;

    /** CSS position of the popover. Default `absolute`. */
    strategy?: 'absolute' | 'fixed';
}

/** Nests each popover in a Floating UI tree, so nested popovers dismiss in the right order. */
export const popoverImpl = hoistCmp.factory<PopoverImplProps>({
    displayName: 'PopoverImpl',
    model: false,
    observer: false,

    render(props) {
        const parentId = useFloatingParentNodeId(),
            impl = popoverInner(props);
        return parentId == null ? floatingTree(impl) : impl;
    }
});

const popoverInner = hoistCmp.factory<PopoverImplProps>({
    displayName: 'PopoverInner',
    model: false,
    observer: false,

    render(props) {
        const {
                anchor,
                backdrop = false,
                backdropProps,
                popupRole,
                renderTarget: renderTargetFn,
                autoFocus,
                boundary = 'clippingParents',
                canEscapeKeyClose = true,
                children,
                className,
                defaultIsOpen = false,
                disabled = false,
                hasBackdrop: hasBackdropProp = false,
                hoverCloseDelay = 300,
                hoverOpenDelay = 150,
                interactionKind = 'click',
                isOpen,
                matchTargetWidth = false,
                minimal = false,
                onClose,
                onClosed,
                onClosing,
                onInteraction,
                onOpened,
                onOpening,
                openOnTargetFocus = true,
                popoverClassName,
                popoverRef,
                position = 'auto',
                shouldReturnFocusOnClose = false,
                strategy = 'absolute',
                targetTagName = 'span',
                testId,
                usePortal = true
            } = props,
            hasOffset = !!props.offset,
            offsetMain = props.offset?.mainAxis,
            offsetCross = props.offset?.crossAxis;

        const content = toContentNode(props.content),
            hasBackdrop = hasBackdropProp || backdrop,
            contextContainer = usePortalContainer(),
            // Floating UI treats a null root as one not yet mounted, and renders nothing - so pass
            // undefined, for `document.body`, when no container is set.
            portalContainer = props.portalContainer ?? contextContainer ?? undefined,
            isControlled = isOpen !== undefined,
            isHover = interactionKind === 'hover' || interactionKind === 'hover-target',
            isContentEmpty = isNil(content) || content === '';

        //------------------------
        // Open state
        //------------------------
        const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultIsOpen),
            open = !disabled && !isContentEmpty && (isControlled ? isOpen : uncontrolledOpen),
            timer = useRef<number>(null),
            targetEl = useRef<HTMLElement>(null),
            // True while the popover hands focus back to its target, which must not reopen it.
            returningFocus = useRef(false),
            // True once a tooltip's target is pressed, until the pointer leaves it.
            pressed = useRef(false);

        const clearTimer = () => {
            if (timer.current) window.clearTimeout(timer.current);
            timer.current = null;
        };

        const setOpen = useCallback(
            (next: boolean, e?: SyntheticEvent | Event, delay?: number) => {
                clearTimer();
                if (delay > 0) {
                    timer.current = window.setTimeout(() => setOpen(next, e), delay);
                    return;
                }
                if (isControlled) {
                    onInteraction?.(next, e);
                } else {
                    setUncontrolledOpen(next);
                    onInteraction?.(next, e);
                }
                if (!next) {
                    // Keyboard users closing with Escape get focus back on the target.
                    if ((e as KeyboardEvent)?.key === 'Escape') {
                        focusTarget(targetEl.current, returningFocus);
                    }
                    onClose?.(e);
                }
            },
            [isControlled, onInteraction, onClose]
        );

        useEffect(() => clearTimer, []);

        // Close on a route change, such as from the browser's back button, so the app does not
        // navigate underneath an open popover.
        useEffect(() => {
            if (!open) return;
            return reaction(
                () => XH.routerState,
                () => setOpen(false)
            );
        }, [open, setOpen]);

        // Close an uncontrolled popover if it becomes disabled.
        useEffect(() => {
            if (disabled && !isControlled && uncontrolledOpen) setUncontrolledOpen(false);
        }, [disabled, isControlled, uncontrolledOpen]);

        //------------------------
        // Positioning
        //------------------------
        const arrowRef = useRef<HTMLDivElement>(null),
            placement = toPlacement(position),
            middleware = useMemo(
                () =>
                    buildMiddleware({
                        placement,
                        boundary,
                        minimal,
                        matchTargetWidth,
                        arrowRef,
                        offsetOpts: hasOffset
                            ? {mainAxis: offsetMain, crossAxis: offsetCross}
                            : null
                    }),
                [placement, boundary, minimal, matchTargetWidth, hasOffset, offsetMain, offsetCross]
            );

        const nodeId = useFloatingNodeId(),
            floating = useFloating({
                nodeId,
                open,
                onOpenChange: (next, e) => setOpen(next, e),
                placement,
                middleware,
                strategy,
                whileElementsMounted: autoUpdate
            }),
            {context, refs, floatingStyles, middlewareData} = floating;

        //------------------------
        // Interactions
        //------------------------
        const click = useClick(context, {enabled: !isHover && !disabled, keyboardHandlers: false}),
            dismiss = useDismiss(context, {
                // `onFloatingKeyDown` handles Escape, so it can stop propagation to any enclosing
                // overlay and close only the innermost popover per keystroke.
                escapeKey: false,
                // With a backdrop, close on the click it receives, so the press cannot reach what
                // lies beneath, and a right-click reaches the backdrop's `onContextMenu`.
                outsidePressEvent: hasBackdrop ? 'click' : 'pointerdown',
                outsidePress:
                    interactionKind === 'click'
                        ? (e: globalThis.MouseEvent) =>
                              !isInLaterLayer(e.target as Element, refs.floating.current)
                        : false
            }),
            {getReferenceProps, getFloatingProps} = useInteractions([click, dismiss]);

        const onFloatingKeyDown = (e: KeyboardEvent<HTMLElement>) => {
            if (e.key === 'Escape' && canEscapeKeyClose && open) {
                e.stopPropagation();
                setOpen(false, e);
            }
        };

        // A click on a dismiss-classed element within this popover's own content closes it.
        const panelRef = useRef<HTMLDivElement>(null),
            onFloatingClick = (e: MouseEvent) => {
                const target = e.target as Element,
                    dismissEl = target.closest(DISMISS_SELECTOR),
                    isDisabled = target.closest(
                        ':disabled, [aria-disabled=true], .xh-control--disabled, .xh-input-group--disabled, .xh-slider__body--disabled'
                    );
                if (!dismissEl || isDisabled) return;
                // Return focus to the target now, before the popover unmounts, so a dialog the click
                // opens returns focus to the target when it closes.
                if (e.currentTarget.contains(document.activeElement)) {
                    getFocusable(targetEl.current)?.focus();
                }
                setOpen(false, e);
            };

        // Hover handling. For `hover-target`, only the target counts. A `hover` popover stays open
        // while the pointer heads from the target toward it, using Floating UI's safe polygon, and
        // closes as soon as the pointer turns elsewhere or leaves it.
        // A press on a tooltip's target closes it, and keeps it closed until the pointer leaves -
        // so it does not sit beside whatever the press opens, nor reopen as the target takes focus.
        // A `hover-target` popover holds nothing to click, so it acts as a tooltip too.
        const isTooltip = popupRole === 'tooltip' || interactionKind === 'hover-target',
            canHoverOpen = () => !disabled && !pressed.current,
            tree = useFloatingTree(),
            // Set while safe polygon tracking runs: the handler it passes moves to, and its stop.
            trackMove = useRef<(e: globalThis.MouseEvent) => void>(null),
            stopTracking = useRef<() => void>(null),
            // True while the pointer is over the popup.
            overFloating = useRef(false),
            endTracking = () => {
                stopTracking.current?.();
                stopTracking.current = null;
                trackMove.current = null;
            },
            closeOnLeave = (e: MouseEvent) => {
                endTracking();
                const ctx = context.dataRef.current.floatingContext;
                if (interactionKind !== 'hover' || !open || !ctx) {
                    setOpen(false, e, hoverCloseDelay);
                    return;
                }
                // The polygon can close on a timer after its last move, so ignore a close that comes
                // once tracking has ended, as when the pointer returns to the target.
                let tracking = true;
                const onClose = () => {
                        if (!tracking) return;
                        endTracking();
                        setOpen(false, e, hoverCloseDelay);
                    },
                    onMove = safePolygon()({
                        ...ctx,
                        tree,
                        x: e.clientX,
                        y: e.clientY,
                        onClose
                    });
                document.addEventListener('mousemove', onMove);
                trackMove.current = onMove;
                stopTracking.current = () => {
                    tracking = false;
                    document.removeEventListener('mousemove', onMove);
                };
                // Check the leave itself, which closes at once if it heads away from the popover.
                onMove(toMouseLeave(e));
            };
        useEffect(() => {
            if (!open) endTracking();
        }, [open]);
        useEffect(() => endTracking, []);

        const hoverHandlers: HTMLAttributes<HTMLElement> = isHover
            ? {
                  onMouseEnter: e => {
                      endTracking();
                      if (canHoverOpen()) setOpen(true, e, hoverOpenDelay);
                  },
                  onMouseLeave: e => {
                      pressed.current = false;
                      closeOnLeave(e);
                  },
                  ...(isTooltip
                      ? {
                            onPointerDown: e => {
                                pressed.current = true;
                                clearTimer();
                                if (open) setOpen(false, e);
                            }
                        }
                      : {}),
                  ...(openOnTargetFocus
                      ? {
                            onFocus: e =>
                                !returningFocus.current &&
                                canHoverOpen() &&
                                setOpen(true, e, hoverOpenDelay),
                            // A press in the popup blurs the target first, so the pointer leaving the
                            // popup closes it instead.
                            onBlur: e => {
                                const toFloating = refs.floating.current?.contains(
                                    e.relatedTarget as Node
                                );
                                if (!overFloating.current && !toFloating) {
                                    setOpen(false, e, hoverCloseDelay);
                                }
                            }
                        }
                      : {})
              }
            : {};
        // Pointer tracking that began at the target carries on over the popover, and gets the leave
        // to decide if it closes. Without tracking, leaving closes it. Either way, a move back to the
        // target keeps it open.
        const floatingHoverHandlers =
            interactionKind === 'hover'
                ? {
                      onMouseEnter: () => {
                          overFloating.current = true;
                          clearTimer();
                      },
                      onMouseLeave: (e: MouseEvent) => {
                          overFloating.current = false;
                          const toTarget = targetEl.current?.contains(
                              e.nativeEvent.relatedTarget as Node
                          );
                          if (toTarget) return;
                          if (trackMove.current) {
                              trackMove.current(toMouseLeave(e));
                          } else {
                              setOpen(false, e, hoverCloseDelay);
                          }
                      }
                  }
                : {};
        useEffect(() => {
            if (!open) overFloating.current = false;
        }, [open]);

        // React events from the popup bubble to the popover's React ancestors, past the portal. A
        // tooltip often sits inside its target's own clickable element, so keep a click on its
        // content from also acting on that element.
        const stopTooltipClick = (e: MouseEvent) => {
            if (isTooltip) e.stopPropagation();
        };

        //------------------------
        // Lifecycle callbacks
        //------------------------
        // The portal mounts the popup a render after `open` turns true, so wait for its element.
        const wasOpen = useRef(false),
            lastFloatingEl = useRef<HTMLElement>(null),
            floatingEl = floating.elements.floating as HTMLElement,
            hasFocus = useRef(false);
        useEffect(() => {
            if (open && floatingEl && !wasOpen.current) {
                wasOpen.current = true;
                lastFloatingEl.current = floatingEl;
                onOpening?.(floatingEl);
                onOpened?.(floatingEl);
            } else if (!open && wasOpen.current) {
                wasOpen.current = false;
                // Focus inside a popover is lost to the page when it unmounts, however it closed.
                // Return it to the target, so keyboard users keep their place.
                if (hasFocus.current) {
                    hasFocus.current = false;
                    focusTarget(targetEl.current, returningFocus);
                }
                onClosing?.(lastFloatingEl.current);
                onClosed?.(lastFloatingEl.current);
            }
        }, [open, floatingEl]); // eslint-disable-line react-hooks/exhaustive-deps

        //------------------------
        // Render
        //------------------------
        const mergedPanelRef = useMergeRefs([panelRef, popoverRef]),
            side = floating.placement.split('-')[0];

        // Anchored at a point or box - position against a virtual element there. Clear it once the
        // anchor is dropped, as it takes precedence over a target.
        const {left, top, width = 0, height = 0} = (anchor ?? {}) as Partial<Rect>;
        useLayoutEffect(() => {
            if (!anchor) {
                refs.setPositionReference(null);
                return;
            }
            refs.setPositionReference({
                getBoundingClientRect: () => ({
                    x: left,
                    y: top,
                    left,
                    top,
                    right: left + width,
                    bottom: top + height,
                    width,
                    height
                })
            });
        }, [left, top, width, height]); // eslint-disable-line react-hooks/exhaustive-deps

        const target = anchor
            ? null
            : renderTarget({
                  children,
                  className,
                  disabled,
                  isControlled,
                  isHover,
                  isTooltip,
                  open,
                  openOnTargetFocus,
                  renderTargetFn,
                  targetTagName,
                  testId,
                  wrapperProps: {
                      ref: (el: HTMLElement) => {
                          targetEl.current = el;
                          refs.setReference(el);
                      },
                      ...hoverHandlers,
                      ...(isHover ? {} : getReferenceProps({onKeyDown: onTargetKeyDown}))
                  }
              });

        let popup: ReactNode = null;
        if (open) {
            const panel = div({
                ref: refs.setFloating,
                className: classNames('xh-popover__floating', {
                    'xh-popover__floating--hover-target': interactionKind === 'hover-target'
                }),
                style: floatingStyles,
                ...getFloatingProps({
                    onKeyDown: onFloatingKeyDown,
                    onClick: (e: MouseEvent) => {
                        onFloatingClick(e);
                        stopTooltipClick(e);
                    },
                    onAuxClick: stopTooltipClick,
                    onDoubleClick: stopTooltipClick,
                    onContextMenu: stopTooltipClick,
                    onFocus: () => (hasFocus.current = true),
                    onBlur: (e: FocusEvent) => {
                        hasFocus.current = e.currentTarget.contains(e.relatedTarget as Node);
                    }
                }),
                ...floatingHoverHandlers,
                children: div({
                    ref: mergedPanelRef,
                    role: popupRole,
                    className: classNames(
                        'xh-popover__content-wrapper',
                        `xh-popover__content-wrapper--${side}`,
                        {
                            'xh-popover__content-wrapper--minimal': minimal,
                            'xh-popover__content-wrapper--match-target-width': matchTargetWidth
                        },
                        popoverClassName
                    ),
                    children: [
                        minimal
                            ? null
                            : popoverArrow(arrowRef, floating.placement, middlewareData.arrow),
                        // Buttons and inputs in popover content keep their own look, not that of a
                        // group or toolbar the target sits in.
                        div({
                            className: 'xh-popover__content',
                            children: buttonGroupContextProvider({
                                value: null,
                                children: layoutProvider({reset: true, children: content})
                            })
                        })
                    ]
                })
            });

            const layer = div({
                className: 'xh-popover__layer',
                children: [
                    div({
                        omit: !hasBackdrop,
                        ...backdropProps,
                        className: classNames(
                            'xh-popover__content-overlay',
                            {'xh-popover__content-overlay--backdrop': backdrop},
                            backdropProps?.className
                        )
                    }),
                    floatingFocusManager({
                        context,
                        modal: false,
                        disabled: isHover || autoFocus === false,
                        initialFocus: refs.floating,
                        returnFocus: shouldReturnFocusOnClose,
                        closeOnFocusOut: false,
                        children: panel
                    })
                ]
            });

            popup = usePortal ? floatingPortal({root: portalContainer, children: layer}) : layer;
        }

        return floatingNode({id: nodeId, children: [target, popup]});
    }
});

// A component or function given as content renders as an element.
function toContentNode(content: PopoverProps['content']): ReactNode {
    return isFunction(content) || (content as any)?.isHoistComponent
        ? elementFromContent(content as any)
        : (content as ReactNode);
}

//------------------------
// Target
//------------------------
function renderTarget({
    children,
    className,
    disabled,
    isControlled,
    isHover,
    isTooltip,
    open,
    openOnTargetFocus,
    renderTargetFn,
    targetTagName,
    testId,
    wrapperProps
}): ReactElement {
    // Marks a button-like target as pressed while its uncontrolled click popover is open.
    const isActive = open && !isControlled && !isHover,
        ariaProps = {
            // A tooltip is not a popup the user opens.
            'aria-haspopup': isTooltip ? undefined : 'menu',
            ...(isHover ? {} : {'aria-expanded': open})
        },
        // A hover popover that opens on focus needs a target that can take focus.
        tabIndex = isHover && openOnTargetFocus && !disabled ? 0 : undefined;

    // The element the user presses carries `xh-popover__target`. A rendered target is both that
    // element and the wrapper, so it carries both classes.
    if (renderTargetFn) {
        return renderTargetFn({
            ...wrapperProps,
            ...ariaProps,
            tabIndex,
            className: classNames(className, 'xh-popover__target-wrapper', 'xh-popover__target', {
                'xh-popover__target-wrapper--open': open,
                'xh-popover__target--active': isActive
            }),
            isOpen: open
        });
    }

    let child = Children.toArray(children)[0];
    if (child == null) return null;
    // A fragment cannot take the target props - target its single child, or wrap its children.
    if (isValidElement(child) && child.type === Fragment) {
        const fragChildren = Children.toArray((child.props as {children?: ReactNode}).children);
        child = fragChildren.length === 1 ? fragChildren[0] : span({children: fragChildren});
    }
    if (!isValidElement(child)) child = span({children: child});
    const el = child as ReactElement<any>;

    return createElement(targetTagName, {
        ...wrapperProps,
        className: classNames(className, 'xh-popover__target-wrapper', {
            'xh-popover__target-wrapper--open': open
        }),
        [TEST_ID]: testId,
        // A disabled popover stays closed but leaves its target alone - a validation tooltip on a
        // valid field is disabled, and its input must stay usable.
        children: cloneElement(el, {
            ...ariaProps,
            tabIndex: el.props.tabIndex ?? tabIndex,
            className: classNames(el.props.className, 'xh-popover__target', {
                'xh-popover__target--active': isActive
            })
        })
    });
}

// Keyboard activation for non-button targets. Buttons and links fire their own click.
function onTargetKeyDown(e: KeyboardEvent<HTMLElement>) {
    if ((e.key !== 'Enter' && e.key !== ' ') || e.repeat) return;
    const t = e.target as HTMLElement;
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.isContentEditable) return;
    if (e.key === ' ') {
        if (t.closest('button')) return;
        e.preventDefault();
    } else if (t.closest('button, a')) {
        return;
    }
    e.currentTarget.click();
}

function getFocusable(el: HTMLElement): HTMLElement {
    return el?.matches('button, a[href], input, [tabindex]')
        ? el
        : el?.querySelector<HTMLElement>('button, a[href], input, [tabindex]:not([tabindex="-1"])');
}

/**
 * A leave as Floating UI's safe polygon expects it. React reports a leave with the `mouseout` or
 * `pointerout` event behind it, which the polygon would take for a move.
 */
function toMouseLeave(e: MouseEvent): globalThis.MouseEvent {
    return new globalThis.MouseEvent('mouseleave', {
        clientX: e.clientX,
        clientY: e.clientY,
        relatedTarget: e.nativeEvent.relatedTarget
    });
}

function focusTarget(el: HTMLElement, returningFocus: RefObject<boolean>) {
    const focusable = getFocusable(el);
    if (!focusable) return;
    // Deferred until the popover has unmounted, so its focus manager does not reclaim focus. Skipped
    // if focus has gone elsewhere since, such as into a dialog the popover's action opened.
    // The flag is set while focus moves, so the target's focus handler does not reopen a hover
    // popover the user just left.
    window.setTimeout(() => {
        const {activeElement} = document;
        if (activeElement && activeElement !== document.body) return;
        returningFocus.current = true;
        try {
            focusable.focus();
        } finally {
            returningFocus.current = false;
        }
    }, 0);
}

//------------------------
// Positioning
//------------------------
/** Map a Hoist position to a Floating UI placement - undefined for the `auto` positions. */
export function toPlacement(position: PopoverPosition): Placement {
    if (isEmpty(position) || position.startsWith('auto')) return undefined;
    const [side, align] = position.split('-');
    if (!align) return side as Placement;
    const isStart = align === 'left' || align === 'top';
    return `${side}-${isStart ? 'start' : 'end'}` as Placement;
}

function buildMiddleware({
    placement,
    boundary,
    minimal,
    matchTargetWidth,
    arrowRef,
    offsetOpts
}): Middleware[] {
    const bounds = (state: MiddlewareState) => ({
            boundary: toBoundary(boundary),
            padding: getEdgeGap(state)
        }),
        ret: Middleware[] = [];
    if (offsetOpts) {
        ret.push(offset(offsetOpts));
    } else if (!minimal) {
        ret.push(offset({mainAxis: POPOVER_ARROW_SIZE / 2}));
    }
    ret.push(placement ? flip(bounds) : autoPlacement(bounds));
    ret.push(shift(bounds));
    ret.push(
        size(state => ({
            ...bounds(state),
            apply({availableHeight, rects, elements}) {
                const {style} = elements.floating;
                // Publish the height left on the popover's side of its target, so content such as
                // a long menu can cap its height and scroll instead of running off the window.
                style.setProperty(
                    '--xh-popover-available-height',
                    `${Math.max(0, Math.floor(availableHeight))}px`
                );
                if (matchTargetWidth) {
                    const width = `${rects.reference.width}px`,
                        isMin = matchTargetWidth === 'min';
                    style.width = isMin ? '' : width;
                    style.minWidth = isMin ? width : '';
                }
            }
        }))
    );
    if (!minimal) ret.push(arrow({element: arrowRef}));
    return ret;
}

function toBoundary(boundary: PopoverBoundary): Boundary {
    return isString(boundary) ? 'clippingAncestors' : boundary;
}

//------------------------
// Overlay stacking
//------------------------
/**
 * True if `target` is in a top-level layer of the document mounted after the popover's own - an
 * overlay opened from within it, such as a nested popover, a select dropdown, an AG Grid popup or
 * a dialog. A press there must not dismiss the popover. This works across overlay
 * libraries, since each mounts its layer as a later child of the document body. Floating UI makes
 * the same check only while its focus manager is active, so this covers `autoFocus: false` too.
 */
function isInLaterLayer(target: Element, floatingEl: Element): boolean {
    if (!target || !floatingEl) return false;
    const mine = topLayerOf(floatingEl),
        theirs = topLayerOf(target);
    return (
        mine !== theirs &&
        !!(mine.compareDocumentPosition(theirs) & Node.DOCUMENT_POSITION_FOLLOWING)
    );
}

function topLayerOf(el: Element): Element {
    const body = el.ownerDocument.body;
    let ret = el;
    while (ret.parentElement && ret.parentElement !== body) ret = ret.parentElement;
    return ret;
}
