/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {ButtonProps} from '@xh/hoist/cmp/button';
import {button} from '@xh/hoist/cmp/button';
import type {HoistInputProps} from '@xh/hoist/cmp/input';
import {HoistInputModel, textInput, useHoistInputModel} from '@xh/hoist/cmp/input';
import {useInputSize} from '@xh/hoist/cmp/input/impl/InputSize';
import {div, input, span} from '@xh/hoist/cmp/layout';
import {popover} from '@xh/hoist/cmp/popover';
import type {
    ComponentSize,
    HoistProps,
    ColorGroup,
    ColorInfo,
    ColorName,
    LayoutProps,
    StyleProps
} from '@xh/hoist/core';
import {hoistCmp, Colors} from '@xh/hoist/core';
import {colorRegistry, isHexColor} from '@xh/hoist/core/color/impl/ColorRegistry';
import '@xh/hoist/desktop/register';
import {Icon} from '@xh/hoist/icon';
import {action, observable} from '@xh/hoist/mobx';
import {getTestId, TEST_ID, withDefault} from '@xh/hoist/utils/js';
import {getLayoutStyle} from '@xh/hoist/utils/react';
import classNames from 'classnames';
import {groupBy, map} from 'lodash';
import {swatch} from './impl/Swatch';
import './ColorInput.scss';

export interface ColorInputProps extends HoistProps, HoistInputProps, LayoutProps, StyleProps {
    /** Props forwarded to the trigger button - see {@link ButtonProps}. */
    buttonProps?: Partial<ButtonProps>;

    /** True to offer a custom color: the browser's color picker and a hex field. Default true. */
    enableCustom?: boolean;

    /** True to offer None, which sets the value to null. Default false. */
    enableClear?: boolean;

    /** Registry groups to offer, in order. Default every group, semantic first. */
    groups?: ColorGroup[];

    /** Color names to offer, in this order, in place of `groups`. */
    colors?: ColorName[];

    /** Text shown on the trigger when no color is selected. Default 'Select color...'. */
    placeholder?: string;

    /** Placement of the popover relative to the trigger. Default 'bottom-left'. */
    popoverPosition?: string;

    /** True to show the selected color's label or hex beside its swatch. Default true. */
    showName?: boolean;

    /**
     * Size of the trigger and its swatches. Defaults to the size of a compact toolbar or panel
     * header that holds it, else `standard`.
     */
    size?: ComponentSize;
}

/**
 * An input for choosing a color, as a trigger button that opens the registered colors as swatches.
 *
 * The value is a {@link ColorName}: a registered name such as `'negative'`, `'teal'` or an app's
 * own color, or a hex color when `enableCustom` is set. It is the value every `color` prop takes,
 * so it plugs into `chip({color})` as it is, or into a style through {@link Colors.resolve}. The place that uses the color picks
 * the member to draw, such as its text color or a tint, so a choice reads well in both themes.
 *
 * Swatches come from {@link Colors.list}, by group: semantic aliases first, then intents, the named
 * colors, and the app's own. Each group's heading is its label - see {@link Colors.registerGroup}.
 */
export const [ColorInput, colorInput] = hoistCmp.withFactory<ColorInputProps>({
    displayName: 'ColorInput',
    className: 'xh-color-input',
    render(props, ref) {
        return useHoistInputModel(cmp, props, ref, ColorInputModel, useInputSize(props.size));
    }
});
(ColorInput as any).hasLayoutSupport = true;

//-----------------------
// Implementation
//-----------------------
class ColorInputModel extends HoistInputModel {
    override xhImpl = true;

    @observable accessor popoverIsOpen = false;
    @observable accessor hexValue: string = '';

    /** The offered colors by group. Read on open, as apps can register colors at any time. */
    get colorGroups(): [string, ColorInfo[]][] {
        const {groups, colors} = this.componentProps,
            list = Colors.list({groups, names: colors});
        return Object.entries(groupBy(list, 'group'));
    }

    get isCustom(): boolean {
        return isHexColor(this.renderValue);
    }

    displayName(value: ColorName): string {
        if (value == null) return null;
        if (isHexColor(value)) return value.toUpperCase();
        return Colors.list({names: [value]})[0]?.label ?? value;
    }

    override focus() {
        this.domEl?.focus();
    }

    override blur() {
        this.domEl?.blur();
    }

    @action
    openPopover() {
        this.popoverIsOpen = true;
        this.hexValue = this.isCustom ? this.renderValue.toUpperCase() : '';
    }

    @action
    closePopover() {
        this.popoverIsOpen = false;
    }

    onPopoverInteraction(nextOpen: boolean) {
        nextOpen ? this.openPopover() : this.closePopover();
    }

    onSwatchClick(value: ColorName) {
        this.noteValueChange(value);
        this.closePopover();
    }

    /** The hex field commits each complete hex as typed, and keeps the popover open. */
    @action
    onHexChange(value: string) {
        this.hexValue = value;
        const hex = value?.startsWith('#') ? value : `#${value}`;
        if (isHexColor(hex)) this.noteValueChange(hex.toLowerCase());
    }
}

const cmp = hoistCmp.factory<ColorInputModel>(({model, className, ...props}, ref) => {
    return div({
        className: classNames(
            className,
            props.size === 'compact' && 'xh-color-input--compact',
            !withDefault(props.showName, true) && 'xh-color-input--swatch-only'
        ),
        style: getLayoutStyle(props),
        [TEST_ID]: props.testId,
        children: popover({
            targetTagName: 'div',
            isOpen: model.popoverIsOpen,
            onInteraction: nextOpen => model.onPopoverInteraction(nextOpen),
            position: withDefault(props.popoverPosition, 'bottom-left'),
            popoverClassName: 'xh-color-input__popover',
            children: triggerButton({model, props, ref}),
            content: colorMenu({model, props})
        })
    });
});

const triggerButton = hoistCmp.factory<ColorInputModel>(({model, props}, ref) => {
    const {renderValue} = model,
        btnProps = props.buttonProps ?? {},
        showName = withDefault(props.showName, true),
        colorVars = colorRegistry.getStyleVars(renderValue);

    return button({
        minimal: true,
        rightIcon: Icon.chevronDown(),
        size: props.size,
        ...btnProps,
        ref,
        className: classNames(
            'xh-color-input__trigger',
            'xh-button--as-input',
            renderValue == null && 'xh-color-input__trigger--empty',
            btnProps.className
        ),
        icon: span({
            className: classNames(
                'xh-color-input__fill',
                !colorVars && 'xh-color-input__fill--none'
            ),
            style: colorVars
        }),
        text: showName
            ? (model.displayName(renderValue) ?? withDefault(props.placeholder, 'Select color...'))
            : null,
        disabled: props.disabled,
        active: model.popoverIsOpen,
        tabIndex: props.tabIndex,
        onFocus: model.onFocus,
        onBlur: model.onBlur,
        [TEST_ID]: getTestId(props, 'trigger'),
        ...props.domAttrs,
        onClick: () => (model.popoverIsOpen ? model.closePopover() : model.openPopover())
    });
});

const colorMenu = hoistCmp.factory<ColorInputModel>(({model, props}) => {
    const {renderValue} = model,
        swatchFor = (color: ColorName, name: string, showName = false) =>
            swatch({
                key: color ?? 'none',
                color,
                name,
                showName,
                selected: renderValue === color,
                onClick: () => model.onSwatchClick(color),
                testId: getTestId(props, color ?? 'none')
            });

    return div({
        className: 'xh-color-input__menu',
        children: [
            div({
                omit: !props.enableClear,
                className: 'xh-color-input__row',
                children: swatchFor(null, 'None', true)
            }),
            ...model.colorGroups.map(([group, colors]) =>
                div({
                    key: group,
                    className: 'xh-color-input__group',
                    children: [
                        div({
                            className: 'xh-color-input__group-label',
                            children: Colors.getGroupLabel(group)
                        }),
                        div({
                            className: 'xh-color-input__row',
                            children: map(colors, it =>
                                swatchFor(it.name, it.label, group === 'semantic')
                            )
                        })
                    ]
                })
            ),
            customRow({omit: props.enableCustom === false, model, props})
        ]
    });
});

const customRow = hoistCmp.factory<ColorInputModel>(({model, props}) => {
    const value = model.isCustom ? model.renderValue : '#3d7ab8';
    return div({
        className: 'xh-color-input__group',
        children: [
            div({className: 'xh-color-input__group-label', children: 'Custom'}),
            div({
                className: 'xh-color-input__custom',
                children: [
                    // No Hoist input wraps the browser's color picker.
                    input({
                        type: 'color',
                        className: 'xh-color-input__native',
                        value: expandHex(value),
                        'aria-label': 'Pick a custom color',
                        onChange: e => model.onHexChange(e.target.value),
                        [TEST_ID]: getTestId(props, 'native')
                    }),
                    textInput({
                        value: model.hexValue,
                        commitOnChange: true,
                        onChange: v => model.onHexChange(v),
                        placeholder: '#RRGGBB',
                        size: props.size,
                        width: 100,
                        testId: getTestId(props, 'hex')
                    })
                ]
            })
        ]
    });
});

function expandHex(hex: string): string {
    return hex.length === 4 ? '#' + [...hex.slice(1)].map(c => c + c).join('') : hex;
}
