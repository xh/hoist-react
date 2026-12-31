/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {button} from '@xh/hoist/cmp/button';
import {box, div, fragment, hbox, span} from '@xh/hoist/cmp/layout';
import {tooltip} from '@xh/hoist/cmp/tooltip';
import type {
    Awaitable,
    ComponentSize,
    HoistProps,
    LayoutProps,
    PlainObject,
    SelectOption,
    StyleProps
} from '@xh/hoist/core';
import {createElement, hoistCmp, XH} from '@xh/hoist/core';
import {useCloseOnBack} from '@xh/hoist/core/impl/UseCloseOnBack';
import {Icon} from '@xh/hoist/icon';
import type {ReactSelectProps} from '@xh/hoist/kit/react-select';
import {
    reactAsyncCreatableSelect,
    reactAsyncSelect,
    reactCreatableSelect,
    reactSelect
} from '@xh/hoist/kit/react-select';
import {action, bindable, bindableRef, observable} from '@xh/hoist/mobx';
import {debouncePromise, wait, waitFor} from '@xh/hoist/promise';
import {elemWithin, getTestId, mergeDeep, TEST_ID, throwIf, withDefault} from '@xh/hoist/utils/js';
import {createObservableRef, getLayoutProps, getLayoutStyle} from '@xh/hoist/utils/react';
import classNames from 'classnames';
import {castArray, escapeRegExp, isEmpty, isEqual, isNil, isPlainObject, noop} from 'lodash';
import type {ReactElement, ReactNode} from 'react';
import {createPortal} from 'react-dom';
import {components} from 'react-select';
import {HoistInputModel, useHoistInputModel} from './HoistInputModel';
import type {HoistInputProps} from './HoistInputProps';
import {calcWindowedMenuWidth} from './impl/CalcWindowedMenuWidth';
import {useInputSize} from './impl/InputSize';
import {countOptions, WindowedMenuList, WINDOWED_OPTION_THRESHOLD} from './impl/WindowedMenuList';
import './Select.scss';

export const MENU_PORTAL_ID = 'xh-select-input-portal';
const FULLSCREEN_PORTAL_ID = 'xh-select-input-fullscreen-portal';

export interface SelectProps extends HoistProps, HoistInputProps, LayoutProps, StyleProps {
    /** True to focus the control on render. */
    autoFocus?: boolean;

    /**
     * Function to return a "create a new option" string prompt. Requires `enableCreate` true.
     * Passed current query input.
     */
    createMessageFn?: (query: string) => string;

    /** True (default) to close the menu after each selection. */
    closeMenuOnSelect?: boolean;

    /**
     * Value to use when the input is empty (default `null`).
     * Recommended usage is `[]` when `enableMulti` is true to ensure value is always an array.
     */
    emptyValue?: any;

    /** True to show a "clear" button at the right of the control. */
    enableClear?: boolean;

    /** True to accept and commit input values not present in options or returned by a query. */
    enableCreate?: boolean;

    /**
     * True to enable type-to-search keyboard input. False to disable keyboard input, showing the
     * dropdown menu on click. Defaults to true on desktop and false on mobile, where keyboard input
     * opens the on-screen keyboard. On mobile, consider `enableFullscreen` with it.
     */
    enableFilter?: boolean;

    /**
     * True to render the select in a full-screen view when focused, with a header that shows
     * `fullscreenTitle` and a button to close it. Intended for mobile with `enableFilter` or
     * `enableCreate`, as it keeps the control in the top half of the viewport, above the on-screen
     * keyboard.
     */
    enableFullscreen?: boolean;

    /** True to allow entry/selection of multiple values - "tag picker" style. */
    enableMulti?: boolean;

    /**
     * True to enable tooltips on selected values. Enable when the space available to the
     * component might not support showing the value's full text. Ignored on mobile, which shows
     * no tooltips.
     */
    enableTooltips?: boolean;

    /**
     * True to render only the visible options of a large option list, for improved performance.
     * Takes effect once the list has 100 or more options - a shorter list renders as usual. The
     * menu is sized to its widest option, as a windowed menu cannot auto-size via CSS.
     *
     * Currently only supported when the enableCreate and queryFn props are not specified.
     *
     * Applications should use this option with care.
     */
    enableWindowed?: boolean;

    /**
     * True to constrain the value to the current `options` - any selected value not found there is
     * removed whenever the value or the list changes. Enforced only once `options` is non-null, so
     * pass null (not `[]`) while options load - `[]` means "no valid choices" and clears the value.
     * Throws if combined with `enableCreate` or `queryFn`.
     */
    enforceValueInOptions?: boolean;

    /**
     * Function called to filter available options for a given query string input.
     * Used for filtering of options provided by `options` prop when `enableFilter` is true.
     * Not to be confused with `queryFn` prop, used in asynchronous mode.
     *
     * Provided function should take an option and a query value and return a boolean.
     * Defaults to a case-insensitive match on word starts.
     */
    filterFn?: (opt: SelectOption, inputVal: string) => boolean;

    /** Text to display in the header of the full-screen view. See `enableFullscreen`. */
    fullscreenTitle?: string;

    /**
     * z-index of the full-screen view, for a select with `enableFullscreen` inside a component
     * with a higher z-index.
     */
    fullscreenZIndex?: number;

    /**
     * True to hide the dropdown indicator, i.e. the down-facing arrow at the right of the Select.
     * Defaults to true in a desktop app on a tablet, else false.
     */
    hideDropdownIndicator?: boolean;

    /** True to suppress the default check icon rendered for the currently selected option. */
    hideSelectedOptionCheck?: boolean;

    /**
     * True to hide options in the drop-down menu if they have been selected.
     * Defaults to same as enableMulti.
     */
    hideSelectedOptions?: boolean;

    /** Field on provided options for sourcing each option's display text (default `label`). */
    labelField?: string;

    /** Icon to display inline on the left side of the input. */
    leftIcon?: ReactElement;

    /** Function to return loading message during an async query. Passed current query input. */
    loadingMessageFn?: (query: string) => ReactNode;

    /** Maximum height of the menu before scrolling. Defaults to 300px. */
    maxMenuHeight?: number;

    /** Placement of the dropdown menu relative to the input control. */
    menuPlacement?: 'auto' | 'top' | 'bottom';

    /** Width in pixels for the dropdown menu - if unspecified, defaults to control width. */
    menuWidth?: number;

    /** Function to return message indicating no options loaded. Passed current query input. */
    noOptionsMessageFn?: (query: string) => ReactNode;

    /** True to auto-open the dropdown menu on input focus. */
    openMenuOnFocus?: boolean;

    /**
     * Function to render options in the dropdown list. Called for each option object (which
     * will contain at minimum a value and label field, as well as any other fields present in
     * the source objects).
     */
    optionRenderer?: (opt: SelectOption) => ReactNode;

    /**
     * Renderer for the selected value within the control itself, called with the option matching
     * the current value. Defaults to displaying the option's `label`.
     */
    valueRenderer?: (opt: SelectOption) => ReactNode;

    /**
     * Preset list of options for selection. Elements can be either a primitive or an object.
     * Primitives will be displayed via toString().
     * Objects must have either:
     *      + A `label` property for display and a `value` property
     *      + A `label` property and an `options` property containing an array of sub-options
     *        to be grouped beneath the option. These sub-options must be either primitives or
     *        `label`:`value` pairs. Deeper nesting is unsupported.
     *
     * See also `queryFn` to  supply options via an async query (i.e. from the server) instead
     * of up-front in this prop.
     */
    options?: Array<SelectOption | any>;

    /** Text to display when control is empty. */
    placeholder?: string;

    /**
     * Delay (in ms) to buffer calls to the async queryFn. Defaults to 300.
     */
    queryBuffer?: number;

    /**
     * Async function to return a list of options for a given query string input.
     * Replaces the `options` prop - use one or the other.
     *
     * For providing external (e.g. server-side) options based on user inputs. Not to be
     * confused with `filterFn`, which should be used to filter through local options when
     * not in async mode.
     */
    queryFn?: (query: string) => Awaitable<Array<SelectOption | any>>;

    /**
     * Escape-hatch props passed directly to react-select. Use with care - not all props
     * in the react-select API are guaranteed to be supported by this Hoist component,
     * and providing them directly can interfere with the implementation of this class.
     * Typed for any option type, so a custom component can type its own options.
     */
    rsOptions?: Partial<ReactSelectProps<any>>;

    /** True to select contents when control receives focus. */
    selectOnFocus?: boolean;

    /**
     * Size of the input. Defaults to the size of a compact toolbar or panel header that holds it,
     * else `standard`. Desktop only: mobile inputs have one size.
     */
    size?: ComponentSize;

    /** Field on provided options for sourcing each option's value (default `value`). */
    valueField?: string;

    /**
     * Fallback function to look up the `SelectOption` for a (non-null) selected value that is not
     * present in the current options. Return null to accept the default value-as-label behavior.
     *
     * Intended for values that already exist but whose option is simply out of view - e.g. an
     * initial value on a `queryFn`-based select, where the control is bound to the value alone and
     * no query has yet run to supply its label. Useful where value-as-label would never be
     * meaningful to the user, such as an object select that should always render the object's name
     * rather than its id value.
     *
     * Note this is not capable of "creating" new values via `enableCreate`.
     */
    generateOptionFn?: (value: any) => SelectOption;
}

/**
 * A combobox for choosing one or more values from a dropdown list of options, with type-ahead
 * filtering.
 *
 * Supports advanced options such as:
 *      + Asynchronous queries
 *      + Multiple selection
 *      + Custom dropdown option renderers
 *      + User-created ad-hoc entries
 *      + Windowed rendering of large option lists, for improved performance.
 *      + A full-screen view, for entry above the mobile keyboard.
 *
 * Built on {@link https://react-select.com|react-select}.
 */
export const [Select, select] = hoistCmp.withFactory<SelectProps>({
    displayName: 'Select',
    className: 'xh-select',
    render(props, ref) {
        return useHoistInputModel(cmp, props, ref, SelectInputModel, useInputSize(props.size));
    }
});
(Select as any).hasLayoutSupport = true;

//-----------------------
// Implementation
//-----------------------
class SelectInputModel extends HoistInputModel {
    override xhImpl = true;

    // Normalized collection of selectable options. Passed directly to synchronous select.
    // Maintained for (but not passed to) async select to resolve value string <> option objects.
    @bindableRef accessor internalOptions = [];

    @observable accessor windowedMenuWidth: number = null;

    // True while the full-screen view is showing. See `enableFullscreen`.
    @bindable accessor fullscreen = false;

    // Prop-backed convenience getters
    get asyncMode(): boolean {
        return !!this.componentProps.queryFn;
    }

    get creatableMode(): boolean {
        return !!this.componentProps.enableCreate;
    }

    get windowedMode(): boolean {
        return !!this.componentProps.enableWindowed;
    }

    get multiMode(): boolean {
        return !!this.componentProps.enableMulti;
    }

    get emptyValue(): any {
        return this.componentProps.emptyValue ?? null;
    }

    get filterMode(): boolean {
        return this.componentProps.enableFilter ?? !XH.isMobileApp;
    }

    get fullscreenMode(): boolean {
        return !!this.componentProps.enableFullscreen;
    }

    get tooltipsMode(): boolean {
        return !!this.componentProps.enableTooltips && !XH.isMobileApp;
    }

    get selectOnFocus(): boolean {
        return (
            this.componentProps.selectOnFocus ??
            (!this.multiMode && (this.filterMode || this.creatableMode))
        );
    }

    get hideDropdownIndicator(): boolean {
        return this.componentProps.hideDropdownIndicator ?? (XH.isTablet && !XH.isMobileApp);
    }

    get hideSelectedOptions(): boolean {
        return this.componentProps.hideSelectedOptions ?? this.multiMode;
    }

    get hideSelectedOptionCheck(): boolean {
        return this.componentProps.hideSelectedOptionCheck || this.hideSelectedOptions;
    }

    // Managed value for underlying text input under certain conditions
    // This is a workaround for rs-select issue described in hoist-react #880
    @observable accessor inputValue: string = null;
    inputValueChangedSinceSelect = false;
    get manageInputValue(): boolean {
        return this.filterMode && !this.multiMode;
    }

    override onLinked() {
        const queryBuffer = withDefault(this.componentProps.queryBuffer, 300);
        if (queryBuffer) this.doQueryAsync = debouncePromise(this.doQueryAsync, queryBuffer);

        this.addReaction({
            track: () => this.componentProps.options,
            run: opts => {
                opts = this.normalizeOptions(opts);
                this.internalOptions = opts;
                // A given `menuWidth` wins over the measured width, so skip measuring.
                if (this.windowedMode && this.componentProps.menuWidth == null) {
                    this.windowedMenuWidth = calcWindowedMenuWidth(
                        opts,
                        o => this.formatOptionLabel(o, {context: 'menu'}),
                        this.getOrCreatePortalDiv()
                    );
                }
            },
            fireImmediately: true
        });

        if (this.componentProps.enforceValueInOptions) {
            throwIf(
                this.creatableMode || this.asyncMode,
                '`enforceValueInOptions` is not supported with `enableCreate` or `queryFn`.'
            );
            this.addReaction({
                track: () => [this.externalValue, this.internalOptions],
                run: () => this.pruneValueToOptions(),
                fireImmediately: true
            });
        }

        if (this.fullscreenMode) {
            // Focus the control once it renders in the full-screen view.
            this.addReaction({
                track: () => this.fullscreen,
                run: fullscreen => {
                    if (fullscreen) this.focus();
                },
                delay: 1
            });
        }
    }

    reactSelectRef = createObservableRef<any>();

    get reactSelect() {
        return this.reactSelectRef.current;
    }

    override blur() {
        this.reactSelect?.blur();
    }

    override focus() {
        this.reactSelect?.focus();
    }

    override select() {
        this.selectText();
    }

    getSelectFactory() {
        const {creatableMode, asyncMode, windowedMode} = this;
        if (windowedMode) {
            throwIf(creatableMode, 'Windowed mode not available when enableCreate is true');
            throwIf(asyncMode, 'Windowed mode not available when queryFn is set');
            return reactSelect;
        }
        return asyncMode
            ? creatableMode
                ? reactAsyncCreatableSelect
                : reactAsyncSelect
            : creatableMode
              ? reactCreatableSelect
              : reactSelect;
    }

    @action
    onSelectChange = opt => {
        if (this.manageInputValue) {
            this.inputValue = opt ? opt.label : null;
            this.inputValueChangedSinceSelect = false;
        }
        this.noteValueChange(opt);
        // A multi-select stays full-screen for more picks, until its header button closes it.
        if (!this.multiMode) this.fullscreen = false;
    };

    // Scroll selected option into view on open - react-select's own does not fire for portalled
    // menus. Poll from the next tick (menuIsOpen not yet committed), stop if menu closes/unmounts.
    onMenuOpen = () => {
        let selected: Element;
        wait()
            .then(() =>
                waitFor(() => {
                    if (this.isDestroyed || !this.reactSelect?.props.menuIsOpen) return true;
                    selected = document.getElementsByClassName('xh-select__option--is-selected')[0];
                    return !!selected;
                })
            )
            .then(() => selected?.scrollIntoView({block: 'end'}))
            .catch(noop);
    };

    //-------------------------
    // Text input handling
    //-------------------------
    @action
    onInputChange = (value, {action}) => {
        if (this.manageInputValue) {
            if (action === 'input-change') {
                this.inputValue = value;
                this.inputValueChangedSinceSelect = true;
            } else if (action === 'input-blur') {
                this.inputValue = null;
                this.inputValueChangedSinceSelect = false;
            }
        }
    };

    @action
    override noteFocused() {
        if (this.fullscreenMode) this.fullscreen = true;
        if (this.manageInputValue) {
            const {renderValue} = this;
            this.inputValue = renderValue ? renderValue.label : null;
        }
        if (this.selectOnFocus) {
            wait().then(() => {
                // Delay to allow re-render. For safety, only select if still focused!
                this.selectText();
            });
        }
        super.noteFocused();
    }

    /**
     * Enter text into the search input and open the menu, as if typed by the user.
     * Ignored if the select is not searchable.
     */
    enterSearchText(text: string) {
        // Delay to run after the text selection scheduled by `noteFocused()`.
        wait().then(() => {
            const selectComp = this.innerSelect;
            if (!this.hasFocus || !selectComp?.props.isSearchable) return;

            selectComp.props.onInputChange(text, {
                action: 'input-change',
                prevInputValue: selectComp.props.inputValue ?? ''
            });
            selectComp.openMenu('first');
        });
    }

    // Unwrap the HOCs added by AsyncSelect / Creatable (each exposes the inner Select via
    // `.select`) to reach the underlying Select that owns the inputRef.
    private get innerSelect() {
        let selectComp = this.reactSelect;
        while (selectComp && !selectComp.inputRef) {
            selectComp = selectComp.select;
        }
        return selectComp;
    }

    private selectText() {
        const inputElem = this.innerSelect?.inputRef;
        if (this.hasFocus && inputElem && document.activeElement === inputElem) {
            inputElem.select();
        }
    }

    @action
    override setInternalValue(val) {
        const changed = !isEqual(val, this.internalValue);
        super.setInternalValue(val);
        if (changed && this.manageInputValue && this.hasFocus) {
            const {renderValue} = this;
            this.inputValue = renderValue ? renderValue.label : null;
        }
    }

    //-------------------------
    // Options / value handling
    //-------------------------
    // Default filter's word-start regex, kept with the input text it was built from. react-select
    // calls `filterOption` once per option, so escape and build it once per change of that text.
    private filterRegex: RegExp = null;
    private filterRegexInput: string = null;

    filterOption = (opt, inputVal) => {
        const {componentProps, asyncMode, inputValue, inputValueChangedSinceSelect} = this;

        // 1) show all options if input has not changed since last select (i.e. user has not typed)
        //    or if in async mode (i.e. queryFn specified).
        if (
            (this.manageInputValue && (!inputValue || !inputValueChangedSinceSelect)) ||
            asyncMode
        ) {
            return true;
        }

        // 2) Use function provided by app
        const {filterFn} = componentProps;
        if (filterFn) {
            return filterFn(opt, inputVal);
        }

        // 3) ...or use default word start search
        if (!inputVal) return true;
        if (!opt.label) return false;
        if (inputVal !== this.filterRegexInput) {
            this.filterRegex = new RegExp(`(^|\\W)${escapeRegExp(inputVal)}`, 'i');
            this.filterRegexInput = inputVal;
        }
        return this.filterRegex.test(opt.label);
    };

    // Convert external value (which may be a primitive string or number) into option object(s).
    override toInternal(external) {
        if (this.multiMode) {
            if (external == null || isEqual(external, this.emptyValue)) external = []; // avoid [null]
            return castArray(external).map(it => this.findOption(it, !isNil(it)));
        }
        return this.findOption(external, !isNil(external) && !isEqual(external, this.emptyValue));
    }

    private findOption(value, createIfNotFound, options = this.internalOptions) {
        // Do a depth-first search of options
        for (const option of options) {
            if (option.options) {
                const ret = this.findOption(value, false, option.options);
                if (ret) return ret;
            } else {
                if (isEqual(option.value, value)) return option;
            }
        }

        if (!createIfNotFound) return null;

        return (
            this.selectedOptions.find(it => isEqual(it.value, value)) ??
            this.componentProps.generateOptionFn?.(value) ??
            this.valueToOption(value)
        );
    }

    // Enforce `enforceValueInOptions` - drop any current value not present in internalOptions.
    // Null options signal that they have yet to load, and are not yet enforced against.
    private pruneValueToOptions() {
        const {externalValue, multiMode, emptyValue} = this;
        if (isNil(this.componentProps.options)) return;
        if (isNil(externalValue) || isEqual(externalValue, emptyValue)) return;

        if (multiMode) {
            const curr = castArray(externalValue),
                keptOpts = curr.map(v => this.findOption(v, false)).filter(Boolean);
            if (keptOpts.length !== curr.length) this.noteValueChange(keptOpts);
        } else if (!this.findOption(externalValue, false)) {
            this.noteValueChange(null);
        }
    }

    override toExternal(internal) {
        if (isNil(internal)) return this.emptyValue;

        if (this.multiMode) {
            if (isEmpty(internal)) return this.emptyValue;
            return castArray(internal).map(it => it.value);
        }

        return internal.value;
    }

    private normalizeOptions(options, depth = 0) {
        throwIf(depth > 1, 'Grouped select options support only one-deep nesting.');

        options = options || [];
        return options.map(it => this.toOption(it, depth));
    }

    // Normalize / clone a single source value into a normalized option object. Supports Strings
    // and Objects. Objects are validated/defaulted to ensure a label+value or label+options sublist,
    // with other fields brought along to support Selects emitting value objects with ad hoc properties.
    private toOption(src, depth): SelectOption {
        return isPlainObject(src) ? this.objectToOption(src, depth) : this.valueToOption(src);
    }

    private objectToOption(src, depth): SelectOption {
        const {componentProps} = this,
            labelField = withDefault(componentProps.labelField, 'label'),
            valueField = withDefault(componentProps.valueField, 'value');

        throwIf(
            !src.hasOwnProperty(valueField) && !src.hasOwnProperty('options'),
            `Select options provided as Objects must define a '${valueField}' property or a sublist of options.`
        );

        return src.hasOwnProperty('options')
            ? {
                  ...src,
                  label: src[labelField],
                  options: this.normalizeOptions(src.options, depth + 1)
              }
            : {
                  ...src,
                  label: withDefault(src[labelField], src[valueField]),
                  value: src[valueField]
              };
    }

    private valueToOption(src): SelectOption {
        return {label: src != null ? src.toString() : '-null-', value: src};
    }

    //------------------------
    // Async
    //------------------------
    doQueryAsync = async query => {
        try {
            const rawOpts = await this.componentProps.queryFn(query);
            return this.normalizeOptions(rawOpts);
        } catch (e) {
            // react-select swallows a failed query and shows no options, so log it here.
            this.logError(e);
            throw e;
        }
    };

    // Option(s) backing the current selection, as produced by toInternal() above.
    private get selectedOptions(): SelectOption[] {
        const {internalValue} = this;
        return isNil(internalValue) ? [] : castArray(internalValue).filter(it => !isNil(it));
    }

    loadingMessageFn = params => {
        const {loadingMessageFn} = this.componentProps,
            q = params.inputValue;

        return loadingMessageFn ? loadingMessageFn(q) : 'Loading...';
    };

    //----------------------
    // Option Rendering
    //----------------------
    formatOptionLabel = (opt, params) => {
        // Display the standard label string in the value container (context == 'value').
        if (params.context !== 'menu') {
            const {valueRenderer} = this.componentProps;
            return valueRenderer ? valueRenderer(opt) : opt.label;
        }

        // For rendering dropdown menu items, use an optionRenderer if provided - or use the
        // implementation here to render a checkmark next to the active selection.
        const optionRenderer = this.componentProps.optionRenderer || this.optionRenderer;
        return optionRenderer(opt);
    };

    private optionRenderer = opt => {
        if (this.hideSelectedOptionCheck) {
            return div(opt.label);
        }

        return castArray(this.externalValue).some(v => isEqual(v, opt.value))
            ? hbox({
                  children: [
                      div({
                          style: {minWidth: 25, textAlign: 'center'},
                          children: Icon.check({size: 'sm'})
                      }),
                      span(opt.label)
                  ],
                  paddingLeft: 0
              })
            : div({children: opt.label, style: {paddingLeft: 25}});
    };

    //------------------------
    // Other Implementation
    //------------------------
    // Cache to avoid re-renders and focus issues. Reads leftIcon from react-select's
    // `selectProps` at render time, so the icon can change without replacing the component.
    _valueContainerCmp = null;
    getValueContainerCmp() {
        if (!this._valueContainerCmp) {
            this._valueContainerCmp = props => {
                const {leftIcon} = props.selectProps,
                    valueContainer = createElement(components.ValueContainer, props);
                return leftIcon
                    ? fragment(
                          span({className: 'xh-select__control__left-icon', children: leftIcon}),
                          valueContainer
                      )
                    : valueContainer;
            };
        }

        return this._valueContainerCmp;
    }

    // Let Home/End move the caret when there's text to navigate. See #3930.
    _inputCmp = null;
    getInputCmp() {
        if (!this._inputCmp) {
            this._inputCmp = props =>
                createElement(components.Input, {
                    ...props,
                    onKeyDown: e => {
                        if (
                            (e.key === 'Home' || e.key === 'End') &&
                            (e.currentTarget as HTMLInputElement).value
                        ) {
                            e.stopPropagation();
                        }
                    }
                });
        }
        return this._inputCmp;
    }

    _menuCmp = null;
    getMenuCmp() {
        if (!this._menuCmp) {
            const testId = getTestId(this.componentProps, 'menu');
            this._menuCmp = testId
                ? props =>
                      createElement(components.Menu, {
                          ...props,
                          innerProps: {[TEST_ID]: testId, ...props.innerProps}
                      })
                : components.Menu;
        }
        return this._menuCmp;
    }

    getDropdownIndicatorCmp() {
        return this.hideDropdownIndicator
            ? () => null
            : () => Icon.selectDropdown({className: 'xh-select__indicator'});
    }

    // As per example @ https://react-select.com/components#replaceable-components
    getClearIndicatorCmp() {
        return props => {
            const {ref, ...restInnerProps} = props.innerProps;
            return div({
                ...restInnerProps,
                ref,
                [TEST_ID]: getTestId(this.componentProps, 'clear-btn'),
                children: Icon.x({className: 'xh-select__indicator'})
            });
        };
    }

    getThemeConfig() {
        return base => {
            return {
                ...base,
                spacing: {...base.spacing, menuGutter: 3},
                borderRadius: 3
            };
        };
    }

    getMultiValueLabelCmp() {
        return this.tooltipsMode
            ? props => {
                  props = this.withTooltip(props, 'xh-select__tooltip__target');
                  return createElement(components.MultiValueLabel, props);
              }
            : components.MultiValueLabel;
    }

    // Windowed mode virtualizes the menu only once the list is long enough to need it.
    getMenuListCmp() {
        const windowed =
            this.windowedMode && countOptions(this.internalOptions) >= WINDOWED_OPTION_THRESHOLD;
        return windowed ? WindowedMenuList : components.MenuList;
    }

    getSingleValueCmp() {
        return this.tooltipsMode
            ? props => {
                  props = this.withTooltip(props, 'xh-select__tooltip__target');
                  return createElement(components.SingleValue, props);
              }
            : components.SingleValue;
    }

    noOptionsMessageFn = params => {
        const {noOptionsMessageFn} = this.componentProps,
            q = params.inputValue;

        if (noOptionsMessageFn) return noOptionsMessageFn(q);
        if (q) return 'No matches found.';
        return this.asyncMode ? 'Type to search...' : '';
    };

    createMessageFn = q => {
        const {createMessageFn} = this.componentProps;
        return createMessageFn ? createMessageFn(q) : `Create "${q}"`;
    };

    getOrCreatePortalDiv() {
        const id = MENU_PORTAL_ID;
        let portal = document.getElementById(id);
        if (!portal) {
            portal = document.createElement('div');
            portal.id = id;
            document.body.appendChild(portal);
        }
        return portal;
    }

    getOrCreateFullscreenPortalDiv() {
        const id = FULLSCREEN_PORTAL_ID;
        let portal = document.getElementById(id);
        if (!portal) {
            portal = document.createElement('div');
            portal.id = id;
            document.body.appendChild(portal);
        }
        portal.style.zIndex = withDefault(this.componentProps.fullscreenZIndex, null);
        return portal;
    }

    private withTooltip(props: PlainObject, className: string): PlainObject {
        return {
            ...props,
            children: tooltip({
                className,
                content: props.children,
                children: props.children
            })
        };
    }
}

const cmp = hoistCmp.factory<SelectInputModel>(({model, className, ...props}, ref) => {
    useCloseOnBack(model.fullscreen, () => (model.fullscreen = false));

    const {height} = getLayoutProps(props),
        // `leftIcon` is a Hoist prop, read back by the value container through `selectProps`.
        rsProps: ReactSelectProps<SelectOption> & {leftIcon?: ReactElement} = {
            value: model.renderValue,

            autoFocus: props.autoFocus,
            formatOptionLabel: model.formatOptionLabel,
            isDisabled: props.disabled,
            isMulti: props.enableMulti,
            closeMenuOnSelect: props.closeMenuOnSelect,
            hideSelectedOptions: model.hideSelectedOptions,
            maxMenuHeight: props.maxMenuHeight,

            // Explicit false ensures consistent default for single and multi-value instances.
            isClearable: withDefault(props.enableClear, false),
            menuPlacement: withDefault(props.menuPlacement, 'auto'),
            // On touch devices, keep the page from scrolling under an open menu.
            menuShouldBlockScroll: XH.isMobileApp,
            noOptionsMessage: model.noOptionsMessageFn,
            openMenuOnFocus: props.openMenuOnFocus || model.fullscreen,
            placeholder: withDefault(props.placeholder, 'Select...'),
            tabIndex: props.tabIndex,

            // Not a react-select prop - read by our custom ValueContainer via `selectProps`.
            leftIcon: props.leftIcon,

            // Minimize (or hide) bulky dropdown
            components: {
                DropdownIndicator: model.getDropdownIndicatorCmp(),
                ClearIndicator: model.getClearIndicatorCmp(),
                Input: model.getInputCmp(),
                Menu: model.getMenuCmp(),
                IndicatorSeparator: () => null,
                ValueContainer: model.getValueContainerCmp(),
                MultiValueLabel: model.getMultiValueLabelCmp(),
                SingleValue: model.getSingleValueCmp(),
                MenuList: model.getMenuListCmp()
            },

            // A shared div is created lazily here as needed, appended to the body, and assigned
            // a high z-index to ensure options menus render over dialogs or other modals. The
            // full-screen view renders its menu inline, so the menu stays above the view at any
            // `fullscreenZIndex`.
            menuPortalTarget: model.fullscreen ? null : model.getOrCreatePortalDiv(),

            inputId: props.id,
            classNamePrefix: 'xh-select',
            theme: model.getThemeConfig(),

            onBlur: model.onBlur,
            onChange: model.onSelectChange,
            onFocus: model.onFocus,
            filterOption: model.filterOption,

            ref: model.reactSelectRef
        };

    if (model.manageInputValue) {
        rsProps.inputValue = model.inputValue || '';
        rsProps.onInputChange = model.onInputChange;
        rsProps.controlShouldRenderValue = !model.hasFocus;
    }

    if (!model.multiMode && model.renderValue) {
        rsProps.onMenuOpen = model.onMenuOpen;
    }

    if (model.asyncMode) {
        rsProps.loadOptions = model.doQueryAsync;
        rsProps.loadingMessage = model.loadingMessageFn;
        if (model.renderValue) rsProps.defaultOptions = [model.renderValue];
    } else {
        rsProps.options = model.internalOptions;
        rsProps.isSearchable = model.filterMode;
    }

    if (model.creatableMode) {
        rsProps.formatCreateLabel = model.createMessageFn;
    }

    const menuWidth = props.menuWidth ?? (model.windowedMode ? model.windowedMenuWidth : null);
    if (menuWidth != null) {
        rsProps.styles = {
            menu: provided => ({...provided, width: menuWidth, minWidth: '100%'}),
            ...props.rsOptions?.styles
        };
    }

    const factory = model.getSelectFactory();
    mergeDeep(rsProps, props.rsOptions);

    const root = box({
        children: factory(rsProps),
        className: classNames(className, height ? 'xh-select--has-height' : null),
        onKeyDown: e => {
            // Esc. and Enter can be listened for by parents -- stop the keydown event
            // propagation only if react-select already likely to have used for menu management.
            if (model.reactSelect?.props?.menuIsOpen && (e.key === 'Escape' || e.key === 'Enter')) {
                e.stopPropagation();
            }
        },
        onMouseDown: e => {
            // Some internal elements, like the dropdown indicator and the rendered single value,
            // fire 'mousedown' events. These can bubble and inadvertently close Popovers that
            // contain Selects.
            const target = e?.target as HTMLElement;
            if (target && elemWithin(target, 'xh-popover__content-wrapper')) {
                e.stopPropagation();
            }
        },
        testId: props.testId,
        domAttrs: props.domAttrs,
        // The full-screen view sizes the control itself, so it drops the layout props.
        style: model.fullscreen ? null : getLayoutStyle(props),
        ref
    });

    return model.fullscreen
        ? createPortal(
              fullscreenView({model, title: props.fullscreenTitle, children: root}),
              model.getOrCreateFullscreenPortalDiv()
          )
        : root;
});

const fullscreenView = hoistCmp.factory<SelectInputModel>(({model, title, children}) =>
    div({
        className: 'xh-select__fullscreen-wrapper',
        children: [
            hbox({
                className: 'xh-select__fullscreen-header',
                children: [
                    button({
                        icon: Icon.chevronLeft(),
                        minimal: true,
                        onClick: () => (model.fullscreen = false)
                    }),
                    span(title)
                ]
            }),
            children
        ]
    })
);
