/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {ButtonTooltipConfig} from '@xh/hoist/cmp/button';
import {
    buttonTooltipOpenDelay,
    tooltipTargetHandlers
} from '@xh/hoist/cmp/button/impl/ButtonTooltip';
import type {
    HoistInputProps,
    OptionPrimitive,
    SegmentedControlNullOption,
    SegmentedControlOption
} from '@xh/hoist/cmp/input';
import {HoistInputModel, useHoistInputModel} from '@xh/hoist/cmp/input';
import {div, htmlButton, span} from '@xh/hoist/cmp/layout';
import {useInputSize} from '@xh/hoist/cmp/input/impl/InputSize';
import type {PopoverTargetProps} from '@xh/hoist/cmp/popover';
import {tooltip as tooltipCmp} from '@xh/hoist/cmp/tooltip';
import type {ComponentSize, HoistProps, Intent, LayoutProps} from '@xh/hoist/core';
import {hoistCmp} from '@xh/hoist/core';
import '@xh/hoist/desktop/register';
import {computed} from '@xh/hoist/mobx';
import {getLayoutStyle, getNonLayoutProps, isBlankNode} from '@xh/hoist/utils/react';
import {apiDeprecated, TEST_ID} from '@xh/hoist/utils/js';
import classNames from 'classnames';
import {filter, isObject, isString} from 'lodash';
import type {KeyboardEvent, ReactElement, ReactNode, Ref} from 'react';
import {useRef} from 'react';
import './SegmentedControl.scss';

export interface SegmentedControlProps extends HoistProps, HoistInputProps, LayoutProps {
    /** @deprecated Use `size: 'compact'` instead. */
    compact?: boolean;

    /**
     * True (default) to give every segment an equal share of a stretched control, whatever its
     * label length. Set false to size each segment to its label and share only the leftover space.
     * Applies only when the control stretches - see `fill`. A segment with a long label takes more
     * than its share when it needs to. Labels fade out only when they cannot all fit.
     */
    equalSegmentWidths?: boolean;

    /**
     * True (default) to stretch the control across a parent that stacks it, such as a form, a vbox
     * or a block. Its segments then share that width, as `equalSegmentWidths` sets. In a row, such
     * as a toolbar or an hbox, the control keeps its content width either way. Set false to size
     * the control to its options in any parent.
     */
    fill?: boolean;

    /**
     * Default visual intent applied to the selected option, and as a subtle text-color hint
     * to options when not selected. Serves as the default for any option that does not specify
     * its own `intent`. Defaults to `'none'`.
     */
    intent?: 'none' | Intent;

    /**
     * Array of available options. Each entry may be a SegmentedControlOption object
     * with value/label/icon/disabled properties, or a primitive value used as both
     * the value and the display label.
     */
    options: Array<SegmentedControlOption | SegmentedControlNullOption | OptionPrimitive>;

    /**
     * True (default) to render a border around the control tray. Border color follows the current
     * intent. Note this controls the tray border only - it does not remove the tray background,
     * which is governed independently by `showTrayBackground`.
     */
    outlined?: boolean;

    /**
     * True (default) to fill the control tray with a background, setting it off from the surface
     * behind it. Set false to omit that fill for a lighter presentation.
     */
    showTrayBackground?: boolean;

    /**
     * True to render dividers between options, adding internal structure to the tray. Dividers
     * are suppressed on either side of the selected option so they do not compete with it.
     * Defaults to 'auto', showing dividers only while no option is selected - the state in which
     * the tray offers no other cue that its options are separate and selectable.
     */
    showOptionDividers?: boolean | 'auto';

    /**
     * Size of the input. Defaults to the size of a compact toolbar or panel header that holds it,
     * else `standard`.
     */
    size?: ComponentSize;
}

/**
 * An input for selecting a single value from a small set of mutually exclusive options,
 * rendered as a group of toggle buttons with clear visual indication of the active
 * selection.
 *
 * Similar to ButtonGroupInput but driven by an `options` prop (like Select/RadioInput)
 * rather than Button children, and with stronger visual differentiation between selected
 * and unselected states.
 */
export const [SegmentedControl, segmentedControl] = hoistCmp.withFactory<SegmentedControlProps>({
    displayName: 'SegmentedControl',
    className: 'xh-segmented-control',
    render(props, ref) {
        apiDeprecated('compact', {
            test: props.compact,
            v: 'v94',
            msg: "Use size: 'compact' instead.",
            source: 'SegmentedControl'
        });
        const size = useInputSize(props.size ?? (props.compact ? 'compact' : null));
        return useHoistInputModel(cmp, props, ref, SegmentedControlModel, size);
    }
});
(SegmentedControl as any).hasLayoutSupport = true;

//-----------------------
// Implementation
//-----------------------

interface NormalizedOption extends SegmentedControlOption {
    label: string;
    intent?: Intent;
    testId?: string;
    _key: string;
}

class SegmentedControlModel extends HoistInputModel {
    override xhImpl = true;

    @computed
    get normalizedOptions(): NormalizedOption[] {
        const options = this.componentProps.options ?? [];
        return options.map((o: any, idx: number) => {
            const key = String(idx);
            if (isObject(o)) {
                const {label, value, icon, disabled, intent, testId, tooltip} =
                    o as SegmentedControlOption;
                return {
                    value: this.toInternal(value),
                    label: label ?? (icon ? '' : String(value)),
                    icon,
                    disabled,
                    intent,
                    testId,
                    tooltip,
                    _key: key
                };
            } else {
                return {value: this.toInternal(o), label: String(o), _key: key};
            }
        });
    }

    /**
     * Key of the option matching the current render value, or null if no option matches -
     * including whenever the bound value is itself null.
     */
    @computed
    get selectedKey(): string | null {
        const {renderValue, normalizedOptions} = this;
        return normalizedOptions.find(o => o.value === renderValue)?._key ?? null;
    }

    get enabledButtons(): HTMLButtonElement[] {
        const btns = this.domEl?.querySelectorAll('button') ?? [];
        return filter(btns, (b: HTMLButtonElement) => !b.disabled) as HTMLButtonElement[];
    }

    onValueChange = (key: string) => {
        const match = this.normalizedOptions.find(o => o._key === key);
        if (match) this.noteValueChange(match.value);
    };

    override blur() {
        this.enabledButtons.forEach(it => it.blur());
    }

    override focus() {
        this.enabledButtons[0]?.focus();
    }
}

const cmp = hoistCmp.factory<SegmentedControlModel>(({model, className, ...props}, ref) => {
    const {
        // HoistInput props - exclude from passthrough to the segments
        bind,
        disabled,
        onChange,
        onCommit,
        tabIndex,
        value,
        commitOnChange,
        // Consumed by model
        options,
        // Consumed by this component
        compact,
        size,
        equalSegmentWidths = true,
        fill = true,
        intent,
        outlined = true,
        showTrayBackground = true,
        showOptionDividers = 'auto',
        testId,
        domAttrs,
        style,
        // Remainder passed to the segments
        ...segmentProps
    } = getNonLayoutProps(props);

    // 'auto' dividers track the empty state - shown only while nothing is selected.
    const dividers = showOptionDividers === 'auto' ? model.selectedKey == null : showOptionDividers;

    // Resolve the effective intent per option (own intent wins over control-level default),
    // applied via a per-button className that our SCSS keys its solid/hint coloring off of.
    const defaultIntent = intent && intent !== 'none' ? intent : null,
        segmentOptions = model.normalizedOptions.map(opt => {
            const optIntent = opt.intent ?? defaultIntent,
                optTestId = opt.testId ?? (testId ? `${testId}-${String(opt.value)}` : null);
            return {
                value: opt._key,
                label: opt.label,
                icon: opt.icon,
                disabled: opt.disabled,
                tooltip: opt.tooltip,
                className: optIntent ? `xh-segmented-control__option--intent-${optIntent}` : null,
                ...(optTestId ? {[TEST_ID]: optTestId} : null)
            };
        });

    return div({
        className: classNames(
            className,
            fill && 'xh-segmented-control--fill',
            fill && equalSegmentWidths && 'xh-segmented-control--equal-widths',
            defaultIntent && `xh-segmented-control--${defaultIntent}`,
            outlined && 'xh-segmented-control--outlined',
            !showTrayBackground && 'xh-segmented-control--no-tray-bg',
            dividers && 'xh-segmented-control--dividers'
        ),
        ref,
        onFocus: model.onFocus,
        onBlur: model.onBlur,
        style: getLayoutStyle(props),
        [TEST_ID]: props.testId,
        ...domAttrs,
        children: segmentedControlImpl({
            ...segmentProps,
            fill,
            options: segmentOptions,
            value: model.selectedKey,
            onValueChange: model.onValueChange,
            disabled
        })
    });
});

//------------------------
// Segments
//------------------------
interface SegmentSpec {
    value: string;
    label?: ReactNode;
    icon?: ReactElement;
    disabled?: boolean;
    className?: string;
    tooltip?: string | ButtonTooltipConfig;
    [attr: string]: any;
}

interface SegmentedControlImplProps extends HoistProps {
    options: SegmentSpec[];
    value: string;
    onValueChange: (value: string) => void;
    disabled?: boolean;
    fill?: boolean;
    inline?: boolean;
    [attr: string]: any;
}

/**
 * The segments, as a radio group of buttons. Arrow keys move the selection, and only the selected
 * segment is in the tab order.
 */
const segmentedControlImpl = hoistCmp.factory<SegmentedControlImplProps>({
    displayName: 'SegmentedControlImpl',
    model: false,
    observer: false,

    render({options, value, onValueChange, disabled, fill, inline, ...rest}) {
        const groupRef = useRef<HTMLDivElement>(null),
            isAnySelected = options.some(it => it.value === value);

        const onKeyDown = (e: KeyboardEvent) => {
            const direction = ['ArrowLeft', 'ArrowUp'].includes(e.key)
                ? -1
                : ['ArrowRight', 'ArrowDown'].includes(e.key)
                  ? 1
                  : 0;
            const focused = (document.activeElement as HTMLElement)?.closest('button');
            if (!direction || !focused) return;
            const buttons = Array.from(
                    groupRef.current.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')
                ),
                idx = buttons.indexOf(focused);
            if (idx < 0) return;
            e.preventDefault();
            const next = buttons[(idx + direction + buttons.length) % buttons.length];
            next.click();
            next.focus();
        };

        return div({
            ...rest,
            ref: groupRef,
            role: 'radiogroup',
            onKeyDown,
            className: 'xh-segmented-control__options',
            children: options.map(
                (
                    {
                        value: optValue,
                        label,
                        icon,
                        disabled: optDisabled,
                        className,
                        tooltip,
                        ...attrs
                    },
                    idx
                ) => {
                    const isSelected = optValue === value,
                        isDisabled = optDisabled || disabled,
                        text = label ?? optValue,
                        tooltipConfig = isString(tooltip) ? {content: tooltip} : tooltip;

                    // Name an icon-only segment for assistive tech from its tooltip text.
                    if (
                        isBlankNode(text) &&
                        attrs['aria-label'] == null &&
                        isString(tooltipConfig?.content)
                    ) {
                        attrs['aria-label'] = tooltipConfig.content;
                    }

                    const renderButton = (targetProps?: PopoverTargetProps) =>
                        htmlButton({
                            ...attrs,
                            ...(targetProps ? tooltipTargetHandlers(targetProps, attrs) : null),
                            ref: targetProps?.ref as Ref<HTMLButtonElement>,
                            key: optValue,
                            type: 'button',
                            role: 'radio',
                            'aria-checked': isSelected,
                            tabIndex:
                                !isDisabled && (isSelected || (idx === 0 && !isAnySelected))
                                    ? 0
                                    : -1,
                            disabled: isDisabled,
                            className: classNames(
                                'xh-segmented-control__option',
                                {
                                    'xh-segmented-control__option--disabled': isDisabled,
                                    'xh-segmented-control__option--selected': isSelected
                                },
                                className
                            ),
                            onClick: () => onValueChange(optValue),
                            children: [
                                icon ?? null,
                                span({
                                    omit: text == null || text === '',
                                    className: 'xh-segmented-control__option-text',
                                    children: text
                                })
                            ]
                        });

                    if (isBlankNode(tooltipConfig?.content as ReactNode)) return renderButton();

                    return tooltipCmp({
                        key: optValue,
                        hoverOpenDelay: buttonTooltipOpenDelay(!isBlankNode(text)),
                        ...tooltipConfig,
                        renderTarget: renderButton
                    });
                }
            )
        });
    }
});
