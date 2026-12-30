/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {HoistInputProps} from '@xh/hoist/cmp/input';
import {HoistInputModel, useHoistInputModel} from '@xh/hoist/cmp/input';
import {useInputSize} from '@xh/hoist/cmp/input/impl/InputSize';
import {div, filler, hbox, span, vbox} from '@xh/hoist/cmp/layout';
import {textInput} from '@xh/hoist/cmp/input';
import {popover} from '@xh/hoist/cmp/popover';
import type {
    ComponentSize,
    HoistProps,
    LayoutProps,
    SelectOption,
    StyleProps,
    Thunkable
} from '@xh/hoist/core';
import {elementFactory, hoistCmp} from '@xh/hoist/core';
import '@xh/hoist/desktop/register';
import type {ButtonProps} from '@xh/hoist/cmp/button';
import {button} from '@xh/hoist/cmp/button';
import {Icon} from '@xh/hoist/icon';
import {action, bindable, observable, bindableRef} from '@xh/hoist/mobx';
import {
    apiDeprecated,
    executeIfFunction,
    getTestId,
    pluralize,
    TEST_ID,
    withDefault
} from '@xh/hoist/utils/js';
import {getLayoutStyle} from '@xh/hoist/utils/react';
import classNames from 'classnames';
import {capitalize, castArray, isEmpty, isEqual, isPlainObject} from 'lodash';
import type {ReactNode} from 'react';
import {List} from 'react-window';
import './Picker.scss';

const reactWindowList = elementFactory(List);

export interface PickerProps extends HoistProps, HoistInputProps, LayoutProps, StyleProps {
    /**
     * Preset list of options for selection. Elements can be either a primitive or an object.
     * Primitives will be displayed via toString().
     * Objects must have a `label` property for display and a `value` property.
     * The `labelField` and `valueField` props can customize which fields are used.
     */
    options?: Array<SelectOption | any>;

    /** Field on provided options for sourcing each option's display text (default `label`). */
    labelField?: string;

    /** Field on provided options for sourcing each option's value (default `value`). */
    valueField?: string;

    /** True to allow entry/selection of multiple values. */
    enableMulti?: boolean;

    /**
     * Value to use when the input is empty. Defaults to `[]` when `enableMulti` is true,
     * and `null` otherwise.
     */
    emptyValue?: any;

    /**
     * True to allow clearing the current selection. In multi-select mode, shows a "Clear"
     * action in the popover footer. In single-select mode, clicking the already-selected
     * option deselects it.
     */
    enableClear?: boolean;

    /**
     * True to show a "Select All" action in the multi-select popover footer.
     * Only effective when `enableMulti` is true. Defaults to false.
     */
    enableSelectAll?: boolean;

    /**
     * True to include a text filter input at the top of the popover to narrow the options list.
     * Defaults to true when the option count exceeds `filterThreshold`.
     */
    enableFilter?: boolean;

    /** Number of options above which the filter input is shown by default. Defaults to 8. */
    filterThreshold?: number;

    /**
     * Singular noun describing each option (e.g. "state", "region"). When set, used in the
     * default multi-select button text (e.g. "3 states", "All regions") and the popover
     * footer count. Automatically pluralized as needed via {@link pluralize}.
     */
    displayNoun?: string;

    /**
     * Controls how multiple selected values are rendered on the trigger button.
     * - `'summary'` (default) - shows a compact summary, e.g. "3 states", "All regions",
     *   or the single selected label when only one is selected.
     * - `'values'` - shows the selected option labels joined by commas, overflowing with an
     *   ellipsis when too long for the button width.
     *
     * Only relevant when `enableMulti` is true. Has no effect when a custom
     * `buttonTextRenderer` is supplied. App-wide default settable via `Picker.defaults`.
     */
    multiSelectButtonStyle?: 'summary' | 'values';

    /**
     * True to render a small selection-count badge to the left of the trigger button text in
     * multi-select mode. Particularly useful with `multiSelectButtonStyle: 'values'` to convey
     * the total selection count even when the inline labels are truncated. Has no effect in
     * single-select mode or when a custom `buttonTextRenderer` is supplied.
     * App-wide default settable via `Picker.defaults`.
     */
    multiSelectShowCount?: boolean;

    /**
     * Text shown on the trigger button when no value is selected. Defaults to a
     * pluralized form of `displayNoun` if provided (e.g. "States..."), or 'Select...'
     */
    placeholder?: string;

    /**
     * True (default) to style trigger button background and borders to match inputs. False to draw
     * a plain button, which sizes to its content in a row, such as a toolbar.
     */
    styleButtonAsInput?: boolean;

    /** @deprecated Use `size: 'compact'` instead. */
    compact?: boolean;

    /**
     * Size of the trigger and its popover. Defaults to the size of a compact toolbar or panel
     * header that holds it, else `standard`. A compact popover has shorter options.
     */
    size?: ComponentSize;

    /**
     * Props forwarded to the trigger button. Use this to customize the button's appearance,
     * including `icon`, `rightIcon`, `intent`, `minimal`, `outlined`, `tooltip`, and any other
     * {@link ButtonProps}.
     *
     * Defaults to `{minimal: true, outlined: true, rightIcon: Icon.chevronDown()}`.
     */
    buttonProps?: Partial<ButtonProps>;

    /**
     * True (default for single mode) to close the popover after a selection.
     * Defaults to false in multi mode.
     */
    closeOnSelect?: boolean;

    /** Placement of the popover relative to the trigger. Defaults to 'bottom-left'. */
    popoverPosition?: string;

    /**
     * True to render a minimal popover without an arrow or visual separation from the trigger.
     * Defaults to false, displaying the popover with an arrow and slight offset.
     */
    popoverMinimal?: boolean;

    /** Width of the popover content in pixels. */
    popoverWidth?: number;

    /** True to render borders between option rows. Defaults to false. */
    rowBorders?: boolean;

    /** True to use alternating backgrounds for option rows. Defaults to false. */
    stripeRows?: boolean;

    /** Maximum height of the options list before scrolling. Defaults to 300. */
    maxMenuHeight?: number;

    /**
     * Height of each option row in pixels. Used for virtual scrolling when rendering large
     * option lists. Must match the rendered height of each option row.
     * Defaults to 24 in compact mode, 30 otherwise.
     */
    optionHeight?: number;

    /**
     * True to use virtualized (windowed) rendering for the options list via react-window.
     * This significantly improves performance for large option sets by only rendering visible
     * rows. Defaults to true when the option count exceeds 100.
     */
    enableVirtual?: Thunkable<boolean>;

    /**
     * Function to render the text displayed on the trigger button for the current selection.
     * Receives an array of selected option objects, the full list of option objects, and the
     * configured `displayNoun` (if any). Return a ReactNode for display. Overrides the default
     * button text, including any `displayNoun`-based summary. Does not replace the button
     * itself - use `buttonProps` to customize the button's icon, intent, or other properties.
     */
    buttonTextRenderer?: (
        selectedOpts: SelectOption[],
        allOpts: SelectOption[],
        displayNoun: string
    ) => ReactNode;

    /**
     * Function to render each option row in the popover list.
     * Receives the option object and whether it is currently selected.
     * Should return a ReactNode.
     */
    optionRenderer?: (opt: SelectOption, isSelected: boolean) => ReactNode;
}

/** App-wide overridable defaults for {@link Picker} - settable via `Picker.defaults`. */
export interface PickerDefaults {
    multiSelectButtonStyle?: 'summary' | 'values';
    multiSelectShowCount?: boolean;
}

/**
 * An input control that presents its options in a popover dropdown, triggered by a button
 * displaying the current value or a summary. Supports single and multi-select modes.
 *
 * Designed for space-constrained areas such as toolbars, where a traditional Select component
 * (especially in multi-select "tag picker" mode) is too large. In multi mode, this component
 * displays a compact summary (e.g. "3 selected") rather than concatenating all selected labels.
 *
 * This component does not use react-select. It renders a simple, scrollable list of options
 * with check indicators, making it lightweight and easy to style.
 */
export const [Picker, picker] = hoistCmp.withFactory<PickerProps, PickerDefaults>({
    displayName: 'Picker',
    className: 'xh-picker',
    defaults: {
        multiSelectButtonStyle: 'summary',
        multiSelectShowCount: false
    },
    render(props, ref) {
        apiDeprecated('compact', {
            test: props.compact,
            v: 'v94',
            msg: "Use size: 'compact' instead.",
            source: 'Picker'
        });
        const size = useInputSize(props.size ?? (props.compact ? 'compact' : null));
        return useHoistInputModel(cmp, props, ref, PickerModel, size);
    }
});
(Picker as any).hasLayoutSupport = true;

//-----------------------
// Implementation
//-----------------------
class PickerModel extends HoistInputModel {
    override xhImpl = true;

    @bindableRef accessor internalOptions: SelectOption[] = [];
    @observable accessor popoverIsOpen: boolean = false;
    @bindable accessor filterValue: string = '';

    get multiMode(): boolean {
        return !!this.componentProps.enableMulti;
    }

    get emptyValue(): any {
        const {emptyValue, enableMulti} = this.componentProps;
        if (emptyValue !== undefined) return emptyValue;
        return enableMulti ? [] : null;
    }

    get closeOnSelect(): boolean {
        return this.componentProps.closeOnSelect ?? !this.multiMode;
    }

    get enableFilter(): boolean {
        const {enableFilter, filterThreshold} = this.componentProps;
        if (enableFilter != null) return enableFilter;
        return this.internalOptions.length > withDefault(filterThreshold, 8);
    }

    override onLinked() {
        this.addReaction({
            track: () => this.componentProps.options,
            run: opts => {
                this.internalOptions = this.normalizeOptions(opts);
            },
            fireImmediately: true
        });
    }

    @action
    openPopover() {
        this.popoverIsOpen = true;
        this.filterValue = '';
    }

    @action
    closePopover() {
        this.popoverIsOpen = false;
        this.filterValue = '';
    }

    @action
    onPopoverInteraction(nextOpen: boolean) {
        if (nextOpen) {
            this.openPopover();
        } else {
            this.closePopover();
        }
    }

    @action
    setFilterValue(val: string) {
        this.filterValue = val;
    }

    get filteredOptions(): SelectOption[] {
        const {filterValue, internalOptions} = this;
        if (!filterValue) return internalOptions;
        const term = filterValue.toLowerCase();
        return internalOptions.filter(opt => {
            const label = opt.label ?? '';
            return label.toLowerCase().includes(term);
        });
    }

    onOptionClick(optValue: any) {
        if (this.multiMode) {
            const current = this.getSelectedValues();
            const isSelected = current.some(v => isEqual(v, optValue));
            const next = isSelected
                ? current.filter(v => !isEqual(v, optValue))
                : [...current, optValue];
            this.noteValueChange(isEmpty(next) ? this.emptyValue : next);
        } else {
            const shouldClear = this.componentProps.enableClear && this.isSelected(optValue);
            this.noteValueChange(shouldClear ? this.emptyValue : optValue);
        }

        if (this.closeOnSelect) {
            this.closePopover();
        }
    }

    selectAll() {
        this.noteValueChange(this.internalOptions.map(o => o.value));
    }

    clearAll() {
        this.noteValueChange(this.emptyValue);
    }

    getSelectedValues(): any[] {
        const ext = this.externalValue;
        if (ext == null || isEqual(ext, this.emptyValue)) return [];
        return this.multiMode ? castArray(ext) : [ext];
    }

    isSelected(optValue: any): boolean {
        return this.getSelectedValues().some(v => isEqual(v, optValue));
    }

    getSelectedOptions(): SelectOption[] {
        const selected = this.getSelectedValues();
        return this.internalOptions.filter(opt => selected.some(v => isEqual(v, opt.value)));
    }

    getButtonText(): ReactNode {
        const {componentProps, internalOptions} = this,
            {defaults} = Picker,
            {
                buttonTextRenderer,
                placeholder,
                displayNoun,
                multiSelectButtonStyle = defaults.multiSelectButtonStyle,
                multiSelectShowCount = defaults.multiSelectShowCount
            } = componentProps,
            selectedOpts = this.getSelectedOptions();

        if (buttonTextRenderer) {
            return buttonTextRenderer(selectedOpts, internalOptions, displayNoun);
        }

        if (isEmpty(selectedOpts)) {
            if (placeholder) return placeholder;
            if (displayNoun) return `${capitalize(pluralize(displayNoun))}...`;
            return 'Select...';
        }

        if (!this.multiMode) {
            return selectedOpts[0].label;
        }

        // Multi mode body text - either inline values or summary
        let text: string;
        if (multiSelectButtonStyle === 'values') {
            text = selectedOpts.map(o => o.label).join(', ');
        } else {
            const selCount = selectedOpts.length,
                totalCount = internalOptions.length;
            if (selCount === totalCount) {
                text = displayNoun ? `All ${pluralize(displayNoun)}` : 'All selected';
            } else if (selCount === 1) {
                text = selectedOpts[0].label;
            } else {
                text = displayNoun
                    ? `${selCount} ${pluralize(displayNoun)}`
                    : `${selCount} selected`;
            }
        }

        if (multiSelectShowCount) {
            return hbox({
                className: 'xh-picker__multi-text',
                alignItems: 'center',
                children: [
                    div({
                        className: 'xh-picker__count',
                        children: selectedOpts.length.toString()
                    }),
                    span({className: 'xh-picker__multi-text-label', children: text})
                ]
            });
        }
        return text;
    }

    //-------------------------------
    // Option normalization
    //-------------------------------
    private normalizeOptions(options: any[]): SelectOption[] {
        options = options || [];
        return options.map(it => this.toOption(it));
    }

    private toOption(src: any): SelectOption {
        if (isPlainObject(src)) return this.objectToOption(src);
        return {label: src != null ? src.toString() : '-null-', value: src};
    }

    private objectToOption(src: any): SelectOption {
        const {componentProps} = this,
            labelField = withDefault(componentProps.labelField, 'label'),
            valueField = withDefault(componentProps.valueField, 'value');

        return {
            ...src,
            label: withDefault(src[labelField], src[valueField]?.toString()),
            value: src[valueField]
        };
    }
}

//---------------------------------------------
// Inner render component
//---------------------------------------------
const cmp = hoistCmp.factory<PickerModel>(({model, className, ...props}, ref) => {
    const hasSelection = !isEmpty(model.getSelectedValues()),
        nothingSelected = !hasSelection,
        compact = props.size === 'compact',
        styleAsInput = withDefault(props.styleButtonAsInput, true);

    // The root takes the layout props and `style`. The popover target and the trigger fill it.
    return div({
        className: classNames(
            className,
            compact && 'xh-picker--compact',
            !styleAsInput && 'xh-picker--as-button'
        ),
        style: getLayoutStyle(props),
        [TEST_ID]: props.testId,
        children: popover({
            targetTagName: 'div',
            isOpen: model.popoverIsOpen,
            onInteraction: nextOpen => model.onPopoverInteraction(nextOpen),
            minimal: withDefault(props.popoverMinimal, false),
            position: withDefault(props.popoverPosition, 'bottom-left'),
            popoverClassName: classNames(
                'xh-picker__popover',
                compact && 'xh-picker__popover--compact'
            ),
            // The menu is at least as wide as the trigger, and grows to fit its options.
            matchTargetWidth: props.popoverWidth ? false : 'min',
            children: triggerButton({model, props, nothingSelected, ref}),
            content: optionsList({model, props})
        })
    });
});

//---------------------------------------------
// Trigger button
//---------------------------------------------
const triggerButton = hoistCmp.factory<PickerModel>(({model, props, nothingSelected}, ref) => {
    const btnProps = props.buttonProps ?? {},
        styleAsInput = withDefault(props.styleButtonAsInput, true);

    return button({
        minimal: true,
        outlined: !styleAsInput,
        rightIcon: Icon.chevronDown(),
        // Drawn as an input, the trigger takes its height, font and insets from the input tokens.
        size: props.size,
        ...btnProps,
        ref,
        className: classNames(
            'xh-picker__trigger',
            styleAsInput && 'xh-picker__trigger--as-input xh-button--as-input',
            nothingSelected && 'xh-picker__trigger--empty',
            btnProps.className
        ),
        text: model.getButtonText(),
        disabled: props.disabled,
        active: model.popoverIsOpen,
        [TEST_ID]: getTestId(props, 'trigger'),
        ...props.domAttrs,
        onClick: () => {
            if (model.popoverIsOpen) {
                model.closePopover();
            } else {
                model.openPopover();
            }
        }
    });
});

//---------------------------------------------
// Options list (popover content)
//---------------------------------------------
const optionsList = hoistCmp.factory<PickerModel>(({model, props}) => {
    const {filteredOptions, enableFilter} = model,
        compact = props.size === 'compact',
        maxMenuHeight = withDefault(props.maxMenuHeight, 300),
        optionHeight = withDefault(props.optionHeight, compact ? 24 : 30),
        popoverWidth = props.popoverWidth,
        widthStyle = popoverWidth ? {width: popoverWidth} : undefined,
        {enableMulti, enableVirtual} = props,
        useVirtual =
            enableVirtual != null ? executeIfFunction(enableVirtual) : filteredOptions.length > 100;

    // Read selection state so observer re-renders on changes - needed for virtual mode
    // where option rows are not individually observed.
    if (useVirtual) model.getSelectedValues();

    return vbox({
        className: 'xh-picker__menu',
        style: widthStyle,
        children: [
            enableFilter ? filterInput({model, props}) : null,
            useVirtual
                ? virtualOptionsList({model, props, filteredOptions, maxMenuHeight, optionHeight})
                : div({
                      className: 'xh-picker__options',
                      style: {maxHeight: maxMenuHeight, overflowY: 'auto'},
                      children: isEmpty(filteredOptions)
                          ? div({
                                className: 'xh-picker__no-results',
                                children: 'No matches found.'
                            })
                          : filteredOptions.map((opt, index) =>
                                optionItem({model, opt, props, index})
                            )
                  }),
            enableMulti ? menuFooter({model, props}) : null
        ]
    });
});

//---------------------------------------------
// Filter text input inside popover
//---------------------------------------------
const filterInput = hoistCmp.factory<PickerModel>(({model, props}) => {
    return div({
        className: 'xh-picker__filter',
        children: textInput({
            model,
            bind: 'filterValue',
            commitOnChange: true,
            leftIcon: Icon.filter(),
            enableClear: true,
            placeholder: 'Filter...',
            autoFocus: true,
            width: '100%',
            testId: getTestId(props, 'filter')
        })
    });
});

//---------------------------------------------
// Virtualized options list (for large option sets)
//---------------------------------------------
const virtualOptionsList = hoistCmp.factory<PickerModel>(
    ({model, props, filteredOptions, maxMenuHeight, optionHeight}) => {
        const listHeight = Math.min(filteredOptions.length * optionHeight, maxMenuHeight);

        return reactWindowList({
            rowCount: filteredOptions.length,
            rowHeight: optionHeight,
            rowComponent: virtualRow,
            rowProps: {model, filteredOptions, props},
            className: 'xh-picker__options',
            style: {height: listHeight}
        });
    }
);

function virtualRow({index, style, model, filteredOptions, props}: any) {
    return renderOption(model, filteredOptions[index], props, index, style);
}

//---------------------------------------------
// Menu footer with count, select all, and clear
//---------------------------------------------
const menuFooter = hoistCmp.factory<PickerModel>(({model, props}) => {
    const selCount = model.getSelectedValues().length,
        totalCount = model.internalOptions.length,
        {displayNoun, enableClear, enableSelectAll} = props,
        noneSelected = selCount === 0,
        allSelected = selCount === totalCount;

    let countText: string;
    if (noneSelected) {
        countText = displayNoun ? `No ${pluralize(displayNoun)} selected` : 'None selected';
    } else {
        countText = displayNoun ? pluralize(displayNoun, selCount, true) : `${selCount} selected`;
    }

    const actions = [];
    if (enableSelectAll) {
        actions.push(
            div({
                className: classNames(
                    'xh-picker__footer-action',
                    allSelected && 'xh-picker__footer-action--disabled'
                ),
                children: 'All',
                [TEST_ID]: getTestId(props, 'select-all-btn'),
                onClick: e => {
                    e.stopPropagation();
                    if (!allSelected) model.selectAll();
                }
            })
        );
    }
    if (enableClear) {
        if (actions.length > 0) {
            actions.push(span({className: 'xh-picker__footer-separator', children: '\u00b7'}));
        }
        actions.push(
            div({
                className: classNames(
                    'xh-picker__footer-action',
                    noneSelected && 'xh-picker__footer-action--disabled'
                ),
                children: 'Clear',
                [TEST_ID]: getTestId(props, 'clear-btn'),
                onClick: e => {
                    e.stopPropagation();
                    if (!noneSelected) model.clearAll();
                }
            })
        );
    }

    return hbox({
        className: 'xh-picker__footer',
        children: [
            div({className: 'xh-picker__footer-count', children: countText}),
            filler(),
            ...actions
        ]
    });
});

//---------------------------------------------
// Single option item
//---------------------------------------------
const optionItem = hoistCmp.factory<PickerModel>(({model, opt, props, index}) => {
    return renderOption(model, opt, props, index);
});

//---------------------------------------------
// Shared option rendering
//---------------------------------------------
function renderOption(
    model: PickerModel,
    opt: SelectOption,
    props: Record<string, any>,
    index: number,
    style?: any
) {
    const isSelected = model.isSelected(opt.value),
        {optionRenderer, stripeRows, rowBorders} = props;

    return div({
        className: classNames(
            'xh-picker__option',
            isSelected && 'xh-picker__option--selected',
            stripeRows && index % 2 === 1 && 'xh-picker__option--striped',
            rowBorders && index > 0 && 'xh-picker__option--border-top'
        ),
        style,
        onClick: (e: any) => {
            e.stopPropagation();
            model.onOptionClick(opt.value);
        },
        children: optionRenderer
            ? optionRenderer(opt, isSelected)
            : [
                  div({
                      className: 'xh-picker__option-check',
                      children: isSelected ? Icon.check({size: 'sm'}) : null
                  }),
                  div({
                      className: 'xh-picker__option-label',
                      children: opt.label
                  })
              ]
    });
}
