/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {
    addCommasWhileEditing,
    getCaretSkippingCommas,
    setCaretSkippingCommas,
    skipCommaOnDelete
} from '@xh/hoist/cmp/input/impl/LiveCommas';
import type {ComponentSize, HoistProps, LayoutProps, StyleProps} from '@xh/hoist/core';
import {hoistCmp, XH} from '@xh/hoist/core';
import type {NumericPrecision, Precision, ZeroPad} from '@xh/hoist/format';
import {fmtNumber, parseNumber} from '@xh/hoist/format';
import {wait} from '@xh/hoist/promise';
import {TEST_ID, throwIf, withDefault} from '@xh/hoist/utils/js';
import {getLayoutStyle, useComposedRefs, useOnMount} from '@xh/hoist/utils/react';
import {clamp, debounce, isNaN, isNil, isNumber, round} from 'lodash';
import type {CSSProperties, KeyboardEventHandler, ReactElement, ReactNode, Ref} from 'react';
import {useLayoutEffect} from 'react';
import {HoistInputModel, useHoistInputModel} from './HoistInputModel';
import type {HoistInputProps, PasswordManagerSupportProps} from './HoistInputProps';
import {getPasswordManagerAttrs} from './HoistInputProps';
import {numericInput} from './impl/NumericInput';
import {useInputSize} from './impl/InputSize';

export interface NumberInputProps
    extends HoistProps, LayoutProps, StyleProps, HoistInputProps, PasswordManagerSupportProps {
    value?: number;

    /**
     * Size of the input. Defaults to the size of a compact toolbar or panel header that holds it,
     * else `standard`. Desktop only: mobile inputs have one size.
     */
    size?: ComponentSize;

    /** True to focus the control on render. */
    autoFocus?: boolean;

    /** True to commit on every change/keystroke, default false. */
    commitOnChange?: boolean;

    /**
     * Insert commas in displayed value - 'whenBlurred' (or true) to show them only when the input
     * does not have focus, 'always' to also show them while the user types.
     */
    displayWithCommas?: boolean | 'always' | 'whenBlurred';

    /** True to convert entries suffixed with k/m/b to thousands/millions/billions. */
    enableShorthandUnits?: boolean;

    /** Ref handler that receives HTML <input> element backing this component. */
    inputRef?: Ref<HTMLInputElement>;

    /** Icon to display inline on the left side of the input. */
    leftIcon?: ReactElement;

    /**
     * Minimum value. Note that this will govern the smallest value that this control can produce
     * via user input. Smaller values passed to it via props or a bound model will still be displayed.
     */
    min?: number;

    /**
     * Maximum value. Note that this will govern the largest value that this control can produce
     * via user input. Larger values passed to it via props or a bound model will still be displayed.
     */
    max?: number;

    /** Minor step size for increment/decrement handling. */
    minorStepSize?: number;

    /** Major step size for increment/decrement handling. */
    majorStepSize?: number;

    /** Callback for normalized keydown event. */
    onKeyDown?: KeyboardEventHandler<HTMLInputElement>;

    /** Text to display when control is empty. */
    placeholder?: string;

    /** Max decimal precision of the value, defaults to 4. Set to null for full, unrestricted precision. */
    precision?: NumericPrecision;

    /** Element to display inline on the right side of the input. */
    rightElement?: ReactNode;

    /**
     * Scale factor to apply when converting between the internal and external value. Useful for
     * cases such as handling a percentage value where the user would expect to see or input 20 but
     * the external value the input is bound to should be 0.2. Must be a factor of 10.
     * Defaults to 1 (no scaling applied).
     */
    scaleFactor?: number;

    /** True to select contents when control receives focus. */
    selectOnFocus?: boolean;

    /** Standard step size for increment/decrement handling. */
    stepSize?: number;

    /** Alignment of entry text within control, default 'right'. */
    textAlign?: CSSProperties['textAlign'];

    /**
     * Text appended to the rendered value within control when not editing.
     * Can be used to append e.g. "%" or a unit without need for an external right label.
     */
    valueLabel?: string;

    /** @see NumberFormatOptions.zeroPad */
    zeroPad?: ZeroPad;
}

/**
 * Number input, with optional support for formatting of display value, shorthand units, and more.
 *
 * Users can use the following keys to increment/decrement, based on the three stepSize props:
 *
 *      ↑/↓           by one step
 *      Shift + ↑/↓   by one major step
 *      Alt + ↑/↓     by one minor step
 *
 * Set the corresponding stepSize prop(s) to null to disable this feature.
 *
 * Fills a parent that stacks it, such as a FormField, and takes its natural width in a row, such as
 * a toolbar.
 * Mobile apps show a decimal keyboard, or a text keyboard when `enableShorthandUnits` is set.
 */
export const [NumberInput, numberInput] = hoistCmp.withFactory<NumberInputProps>({
    displayName: 'NumberInput',
    className: 'xh-number-input',
    render(props, ref) {
        return useHoistInputModel(cmp, props, ref, NumberInputModel, useInputSize(props.size));
    }
});
(NumberInput as any).hasLayoutSupport = true;

//-----------------------
// Implementation
//-----------------------
class NumberInputModel extends HoistInputModel {
    override xhImpl = true;

    override onLinked() {
        throwIf(Math.log10(this.scaleFactor) % 1 !== 0, 'scaleFactor must be a factor of 10');
    }

    override get commitOnChange(): boolean {
        return withDefault(this.componentProps.commitOnChange, false);
    }

    get precision(): number {
        return withDefault(this.componentProps.precision, 4);
    }

    get scaleFactor(): number {
        return withDefault(this.componentProps.scaleFactor, 1);
    }

    get commasWhileEditing(): boolean {
        return this.componentProps.displayWithCommas === 'always';
    }

    // Caret position to restore after a reformat while editing, as a count of non-comma chars.
    caretPos: number = null;

    onValueChange = (val, valAsString) => {
        if (this.commasWhileEditing)
            this.caretPos = getCaretSkippingCommas(this.inputEl as HTMLInputElement);
        this.noteValueChange(valAsString);
    };

    /** TODO: Completely remove the debounce, or find and verify a reason why we need it set to 250. */
    override doCommitOnChangeInternal() {
        debounce(
            () => super.doCommitOnChangeInternal(),
            withDefault(this.componentProps.commitOnChangeDebounce, 250)
        )();
    }

    override toInternal(val: number): number {
        if (isNaN(val)) return val;
        if (isNil(val)) return null;
        return val * this.scaleFactor;
    }

    override toExternal(val: number): number {
        val = this.parseValue(val);
        if (isNaN(val)) return val;
        if (isNil(val)) return null;

        val = val / this.scaleFactor;

        // Round to scale corrected precision
        let {precision} = this;
        if (!isNil(precision)) {
            precision = precision + Math.log10(this.scaleFactor);
            val = round(val, precision);
        }
        return val;
    }

    override isValid(val: number): boolean {
        const {min, max} = this.componentProps;

        if (isNaN(val)) return false;
        if (val === null) return true;

        // Hoist owns min/max, checking the parsed value - see clampSteppedValue().
        if (!isNil(min) && val < min) return false;
        if (!isNil(max) && val > max) return false;

        return true;
    }

    onKeyDown: KeyboardEventHandler<HTMLInputElement> = ev => {
        if (ev.key === 'Enter') this.doCommit();
        if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') this.clampSteppedValue();
        this.componentProps.onKeyDown?.(ev);
    };

    override select() {
        // Focus first, and wait a tick for the unformatted value to reach the input.
        this.focus();
        wait().then(() => super.select());
    }

    onBeforeInput = (ev: InputEvent) => {
        if (this.commasWhileEditing) skipCommaOnDelete(ev);
    };

    // The arrow keys step the value without applying min/max - clamp the stepped value.
    private clampSteppedValue() {
        const {min, max} = this.componentProps,
            val = this.toExternal(this.internalValue);
        if (!isNumber(val) || isNaN(val)) return;

        const clamped = clamp(val, min ?? -Infinity, max ?? Infinity);
        if (clamped !== val) this.noteValueChange(this.toInternal(clamped));
    }

    formatRenderValue(value: number) {
        const {componentProps, precision} = this;

        if (value == null) return '';

        if (this.hasFocus) {
            const ret = isNumber(value) && !isNil(precision) ? round(value, precision) : value;
            return this.commasWhileEditing
                ? addCommasWhileEditing(ret.toString())
                : ret?.toString();
        }

        const {valueLabel, displayWithCommas} = componentProps,
            zeroPad = withDefault(componentProps.zeroPad, false),
            formattedVal = fmtNumber(value, {
                precision: precision as Precision,
                zeroPad,
                label: valueLabel,
                labelCls: null,
                asHtml: true
            }) as string;

        return displayWithCommas ? formattedVal : formattedVal.replace(/,/g, '');
    }

    parseValue(value: number) {
        return parseNumber(value);
    }

    override noteFocused() {
        super.noteFocused();
        if (this.componentProps.selectOnFocus) {
            // Deferred to allow any value conversion to complete and flush into input. Select only
            // if still focused - `select()` also takes focus, so a stale call would pull focus
            // back from another input and can loop with that input's own deferred select.
            wait().then(() => {
                const {inputEl} = this;
                if (this.hasFocus && inputEl && document.activeElement === inputEl) {
                    inputEl.select();
                }
            });
        }
    }
}

// Note: we don't use the `ref` here, but the presence of a second argument is required.
const cmp = hoistCmp.factory<NumberInputModel>(({model, className, ...props}, ref) => {
    const renderValue = model.formatRenderValue(model.renderValue);

    // Restore the caret after a reformat while editing moved it.
    useLayoutEffect(() => {
        const input = model.inputEl as HTMLInputElement;
        if (!input || model.caretPos == null) return;
        setCaretSkippingCommas(input, model.caretPos);
        model.caretPos = null;
    });

    // Native listener, as React's onBeforeInput does not fire for deletes.
    useOnMount(() => model.inputEl?.addEventListener('beforeinput', model.onBeforeInput));

    // Alt + arrow keys step by minorStepSize, which also sets the precision of stepped values.
    // Default it from the `precision` prop, so stepping keeps the value's decimal places.
    const {precision} = model,
        majorStepSize = props.majorStepSize,
        minorStepSize = precision
            ? withDefault(props.minorStepSize, round(Math.pow(10, -precision), precision))
            : null;

    return numericInput({
        value: renderValue,
        allowNumericCharactersOnly: !props.enableShorthandUnits && !props.displayWithCommas,
        disabled: props.disabled,
        // Type 'text' supports shorthand units and formatted values. The keyboard comes from
        // `inputMode`, and Hoist's parsing enforces numbers.
        inputMode: XH.isMobileApp ? (props.enableShorthandUnits ? 'text' : 'decimal') : null,
        inputRef: useComposedRefs(model.inputRef as Ref<HTMLInputElement>, props.inputRef),
        leftIcon: props.leftIcon,
        // Parses a comma-formatted value when stepping with the arrow keys.
        locale: model.commasWhileEditing ? 'en-US' : undefined,
        minorStepSize,
        majorStepSize,
        placeholder: props.placeholder,
        rightElement: props.rightElement,
        spellCheck: false,
        stepSize: props.stepSize,
        tabIndex: props.tabIndex,
        autoFocus: props.autoFocus,

        id: props.id,
        className,
        // The root takes `style` and the layout props, which win over it. Its default width comes
        // from CSS.
        rootStyle: getLayoutStyle(props),
        style: {textAlign: withDefault(props.textAlign, 'right')},
        [TEST_ID]: props.testId,
        ...getPasswordManagerAttrs(props.enablePasswordManagers),
        ...props.domAttrs,
        onBlur: model.onBlur,
        onFocus: model.onFocus,
        onKeyDown: model.onKeyDown,
        onValueChange: model.onValueChange
    });
});
