/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {BaseFormFieldProps, FormContextType} from '@xh/hoist/cmp/form';
import {FieldModel, FormContext, FormFieldSetContext} from '@xh/hoist/cmp/form';
import {resolveRightItems} from '@xh/hoist/cmp/form/impl/RightItems';
import {box, div, label as labelEl, li, span, ul} from '@xh/hoist/cmp/layout';
import type {PopoverBoundary, PopoverPosition} from '@xh/hoist/cmp/popover';
import {tooltip} from '@xh/hoist/cmp/tooltip';
import type {
    ComponentSize,
    DefaultHoistProps,
    HoistProps,
    HSide,
    TestSupportProps
} from '@xh/hoist/core';
import {hoistCmp, uses, XH} from '@xh/hoist/core';
import '@xh/hoist/desktop/register';
import {instanceManager} from '@xh/hoist/core/impl/InstanceManager';
import {layoutProvider, useLayoutContext} from '@xh/hoist/core/impl/LayoutContext';
import type {ValidationResult} from '@xh/hoist/data';
import {maxSeverity} from '@xh/hoist/data';
import {fmtDate, fmtDateTime, fmtJson, fmtNumber} from '@xh/hoist/format';
import {Icon} from '@xh/hoist/icon';
import {isLocalDate} from '@xh/hoist/utils/datetime';
import {
    apiDeprecated,
    errorIf,
    getTestId,
    logWarn,
    TEST_ID,
    throwIf,
    withDefault
} from '@xh/hoist/utils/js';
import {getLayoutProps, getReactElementName, useComposedRefs} from '@xh/hoist/utils/react';
import classNames from 'classnames';
import {
    first,
    isArray,
    isDate,
    isEmpty,
    isFinite,
    isNil,
    isObjectLike,
    isString,
    isUndefined,
    kebabCase
} from 'lodash';
import type {ReactElement, ReactNode} from 'react';
import {Children, cloneElement, useContext, useEffect, useState} from 'react';
import './FormField.scss';

export interface FormFieldProps extends BaseFormFieldProps {
    /**
     * Focus or toggle input when label is clicked.
     * Defaulted from containing Form, or true.
     */
    clickableLabel?: boolean;

    /**
     * @deprecated Use `labelSide: 'left'` in place of `inline: true`, and `labelSide: 'top'` in
     *      place of `inline: false`.
     */
    inline?: boolean;

    /**
     * Where the label sits against its input. Defaulted from containing Form, else `left` in a row,
     * such as a toolbar or panel header, else `top`.
     */
    labelSide?: 'left' | 'top';

    /** Alignment of label text, default 'left'. */
    labelTextAlign?: HSide;

    /**
     * Width of the label in pixels, when `labelSide` is `left`. By default, a label in a form is at
     * least 80px, so a column of labels lines up, and a label in a row fits its text.
     */
    labelWidth?: number;

    /**
     * Width in pixels reserved for `rightItems` on every field it applies to with its label on the
     * left, with or without items, so a form's inputs end at one edge. Ignored for a label on top.
     * Defaulted from containing Form.
     */
    rightItemsWidth?: number;

    /**
     * Signal a validation error by inserting a warning glyph in the far left side of the
     * Input, if supported. (Currently TextField and NumberInput only.)
     * Defaulted from containing Form, or false.
     */
    leftErrorIcon?: boolean;

    /**
     * Display validation messages in a tooltip, as opposed to inline within the component.
     * Defaulted from containing Form, else true in a row, such as a toolbar or panel header, so a
     * message never shifts the items beside the field, else false.
     */
    minimal?: boolean;

    /**
     * Size of the field: its label, spacing and messages, and its input. An explicit `size` on the
     * input wins. Defaulted from containing Form, else the size of a compact toolbar or panel
     * header the field sits in, else 'standard'.
     */
    size?: ComponentSize;

    /** Area the minimal validation tooltip stays within. */
    tooltipBoundary?: PopoverBoundary;
    /** Position of the minimal validation tooltip, relative to the field. Default 'right'. */
    tooltipPosition?: PopoverPosition;
}

/**
 * Standardised wrapper around a HoistInput component for use in a form. FormField provides
 * consistent layout, labelling, and optional display of validation messages for the field.
 * FormField also supports an alternative read-only display of the bound data.
 *
 * This component is intended to be used within a `Form` component and bound to a 'FieldModel'
 * within that Form's backing `FormModel`. FormField will set up the binding between its input and the
 * FieldModel instance and can display validation messages, switch between read-only and disabled
 * variants of its child, and source default props via the parent Form's `fieldDefaults` prop.
 *
 * This component is designed to work with an instance of `HoistInput` as its input, and makes use
 * of many of HoistInput's props. For best results with a customized input, consider wrapping a
 * HoistInput and passing all props along to it.   At the very least, all custom inputs
 * must accept 'model' and 'bind' props in order to show and edit data.
 *
 * FormFields take the standard layout props. Text inputs, selects, pickers and other inputs that
 * fill their parent fill the field. Size the field with its own layout props, and set `width` on
 * the input only to make it narrower than the field. A field's width includes a label on the
 * left, so in a row set `width` on the input to size the input alone.
 *
 * A FormField in a row, such as a toolbar or panel header, puts its label on the left and shows
 * validation in a tooltip by default. Set `labelSide: 'top'` on the fields in a toolbar to lay it
 * out as a ribbon, with labels above the inputs.
 */
export const [FormField, formField] = hoistCmp.withFactory<FormFieldProps>({
    displayName: 'FormField',
    className: 'xh-form-field',
    model: uses(FieldModel, {
        fromContext: false,
        publishMode: 'none',
        optional: true
    }),

    render({model, className, field, children, info, ...props}, ref) {
        // Resolve FieldModel
        const formContext = useContext(FormContext);
        errorIf(
            isEmpty(formContext),
            `Form field could not find valid FormContext. ` +
                `Make sure you are using a Hoist form ('@xh/hoist/cmp/form/form') ` +
                `and not an HTML Form ('@xh/hoist/cmp/layout/form').`
        );
        const formModel = formContext.model;
        model = model ?? (formModel && field ? formModel.fields[field] : null);

        if (!model) {
            logWarn(`Unable to bind FormField to field "${field}" on backing FormModel`, FormField);
        }

        // If within a FormFieldSet, register with its model for validation grouping
        const fieldSetModel = useContext(FormFieldSetContext);
        useEffect(() => {
            if (fieldSetModel && model) {
                fieldSetModel.registerChildFieldModel(model);
                return () => fieldSetModel.unregisterChildFieldModel(model);
            }
        }, [fieldSetModel, model]);

        // Model related props
        const isRequired = model?.isRequired || false,
            readonly = model?.readonly || fieldSetModel?.readonly || false,
            disabled = props.disabled || model?.disabled || fieldSetModel?.disabled,
            severityToDisplay = model?.validationDisplayed
                ? maxSeverity(model.validationResults)
                : null,
            displayInvalid = severityToDisplay === 'error',
            validationResultsToDisplay = severityToDisplay
                ? model.validationResults.filter(v => v.severity === severityToDisplay)
                : [],
            requiredStr = defaultProp('requiredIndicator', props, formContext, '*'),
            requiredIndicator =
                isRequired && !readonly && requiredStr
                    ? span({
                          children: ' ' + requiredStr,
                          className: 'xh-form-field__required-indicator'
                      })
                    : null;

        // Get spec'ed child -- may be null for fields that are always read-only
        const child = getValidChild(children),
            [stableId] = useState(XH.genId()),
            childId = child?.props.id ?? stableId,
            childWidth = child?.props.width,
            childIsSizeable = child?.type?.hasLayoutSupport ?? false,
            childElementName = child ? getReactElementName(child) : null;

        // Display related props. A row, such as a toolbar, sets the defaults for label side and
        // minimal, and the size of the field unless it or its Form sets one.
        const layout = useLayoutContext(),
            inRow = layout.kind === 'row',
            size = defaultProp('size', props, formContext, layout.size ?? 'standard'),
            labelSide = resolveLabelSide(props, formContext, inRow),
            minimal = defaultProp('minimal', props, formContext, inRow),
            leftErrorIcon = defaultProp('leftErrorIcon', props, formContext, false),
            clickableLabel = defaultProp('clickableLabel', props, formContext, true),
            labelTextAlign = defaultProp('labelTextAlign', props, formContext, 'left'),
            labelWidth = defaultProp('labelWidth', props, formContext, null),
            label = defaultProp('label', props, formContext, model?.displayName),
            commitOnChange = defaultProp('commitOnChange', props, formContext, undefined),
            tooltipPosition = defaultProp('tooltipPosition', props, formContext, 'right'),
            tooltipBoundary = defaultProp('tooltipBoundary', props, formContext, 'clippingParents'),
            readonlyRenderer = defaultProp(
                'readonlyRenderer',
                props,
                formContext,
                defaultReadonlyRenderer
            ),
            inputRenderer = defaultProp('inputRenderer', props, formContext, null),
            rightItems = readonly
                ? null
                : resolveRightItems(defaultProp('rightItems', props, formContext, null), model),
            labelLeft = labelSide === 'left',
            rightItemsWidth = labelLeft
                ? defaultProp('rightItemsWidth', props, formContext, null)
                : null,
            inputRow = labelLeft && (!!rightItems || !isNil(rightItemsWidth)),
            labelRowItems = !labelLeft && !!rightItems;

        // Styles
        const classes = [];
        if (childElementName) classes.push(`xh-form-field--${kebabCase(childElementName)}`);
        classes.push(`xh-form-field--label-${labelSide}`);
        if (size !== 'standard') classes.push(`xh-form-field--${size}`);
        if (inRow) classes.push('xh-form-field--in-row');
        if (isRequired) classes.push('xh-form-field--required');
        if (minimal) classes.push('xh-form-field--minimal');
        if (readonly) classes.push('xh-form-field--readonly');
        if (disabled) classes.push('xh-form-field--disabled');
        if (labelRowItems) classes.push('xh-form-field--right-items');

        if (severityToDisplay) {
            classes.push(`xh-form-field--${severityToDisplay}`);
            if (displayInvalid) classes.push('xh-form-field--invalid');
        }

        // Test ID handling
        const testId = getFormFieldTestId(props, formContext, model?.name);
        instanceManager.useTestIdRegistration(testId, model);

        // Generate actual element child to render
        let childEl: ReactNode =
            !child || readonly
                ? readonlyChild({
                      model,
                      readonlyRenderer,
                      testId: getTestId(testId, 'readonly-display')
                  })
                : editableChild({
                      model,
                      child,
                      childId,
                      disabled,
                      displayNotValid: severityToDisplay === 'error',
                      leftErrorIcon,
                      commitOnChange,
                      inputRenderer,
                      testId: getTestId(testId, 'input')
                  });

        if (minimal) {
            childEl = tooltip({
                children: childEl,
                className: classNames(
                    'xh-input',
                    severityToDisplay && `xh-input--${severityToDisplay}`,
                    displayInvalid && 'xh-input--invalid'
                ),
                // A sizeable input needs a block target to fill the field. Other inputs, and an input
                // with its own width, keep their size, and the tooltip stays beside them.
                targetTagName: childIsSizeable && childWidth == null ? 'div' : 'span',
                position: tooltipPosition,
                boundary: tooltipBoundary,
                disabled: !severityToDisplay,
                content: getValidationTooltipContent(validationResultsToDisplay, testId)
            });
        }

        // Generate inlined validation messages, if any to show and not rendering in minimal mode.
        let validationMsgEl: ReactElement = null;
        if (severityToDisplay && !minimal) {
            const validationMsgCls = `xh-form-field__inner__validation-msg xh-form-field__inner__validation-msg--${severityToDisplay}`,
                firstMsg = first(validationResultsToDisplay)?.message;

            validationMsgEl =
                validationResultsToDisplay.length > 1
                    ? tooltip({
                          openOnTargetFocus: false,
                          className: validationMsgCls,
                          testId: getTestId(testId, 'validation-msg'),
                          children: firstMsg + ' (...)',
                          content: getValidationTooltipContent(
                              validationResultsToDisplay,
                              testId
                          ) as ReactElement
                      })
                    : div({
                          className: validationMsgCls,
                          [TEST_ID]: getTestId(testId, 'validation-msg'),
                          children: firstMsg
                      });
        }

        // The input takes the field's size, unless it sets its own.
        const sizedChildEl = layoutProvider({size, children: childEl}),
            rightItemsEl =
                rightItems || inputRow
                    ? div({
                          className: 'xh-form-field__right-items',
                          style: {width: rightItemsWidth},
                          [TEST_ID]: getTestId(testId, 'right-items'),
                          children: rightItems
                      })
                    : null;

        return box({
            ref,
            key: model?.xhId,
            className: classNames(className, classes),
            ...getLayoutProps(props),
            // Puts the items on the label's row, though they follow the input for Tab.
            ...(labelRowItems ? {display: 'grid'} : null),
            testId,
            domAttrs: props.domAttrs,
            children: [
                labelEl({
                    omit: !label,
                    className: 'xh-form-field__label',
                    children: span({
                        className: 'xh-form-field__label__text',
                        children: [label, requiredIndicator]
                    }),
                    // Id lets inputs that are not labelable elements (e.g. RadioCardInput) name
                    // themselves via `aria-labelledby`.
                    id: `${childId}-label`,
                    htmlFor: clickableLabel ? childId : null,
                    style: {
                        textAlign: labelTextAlign,
                        width: labelWidth,
                        minWidth: isNil(labelWidth) ? null : 0
                    }
                }),
                div({
                    className: classNames(
                        'xh-form-field__inner',
                        childIsSizeable
                            ? 'xh-form-field__inner--flex'
                            : 'xh-form-field__inner--block'
                    ),
                    children: [
                        inputRow
                            ? div({
                                  className: classNames(
                                      'xh-form-field__input-row',
                                      !childIsSizeable && 'xh-form-field__input-row--block'
                                  ),
                                  children: [sizedChildEl, rightItemsEl]
                              })
                            : sizedChildEl,
                        div({
                            className: 'xh-form-field__inner__info-msg',
                            [TEST_ID]: getTestId(testId, 'info-msg'),
                            omit: !info,
                            children: info
                        }),
                        validationMsgEl
                    ]
                }),
                labelRowItems ? rightItemsEl : null
            ]
        });
    }
});

interface ReadonlyChildProps extends HoistProps<FieldModel>, TestSupportProps {
    readonlyRenderer: (v: any, model: FieldModel) => ReactNode;
}

const readonlyChild = hoistCmp.factory<ReadonlyChildProps>({
    model: false,

    render({model, readonlyRenderer, testId}) {
        const value = model ? model['value'] : null;
        return div({
            className: 'xh-form-field__readonly-display',
            [TEST_ID]: testId,
            children: readonlyRenderer(value, model)
        });
    }
});

const editableChild = hoistCmp.factory<FieldModel>({
    model: false,

    render({
        model,
        child,
        childId,
        disabled,
        displayNotValid,
        leftErrorIcon,
        commitOnChange,
        inputRenderer,
        testId
    }) {
        const {props} = child;

        // Overrides -- be sure not to clobber selected properties on child
        const overrides: DefaultHoistProps = {
            model,
            bind: 'value',
            id: childId,
            disabled: props.disabled || disabled,
            ref: useComposedRefs(model?.boundInputRef, child.ref),
            testId: props.testId ?? testId
        };

        if (displayNotValid && leftErrorIcon) {
            overrides.leftIcon = Icon.warningCircle();
        }

        if (!isUndefined(commitOnChange)) {
            overrides.commitOnChange = commitOnChange;
        }
        const input = cloneElement(child, overrides);
        return inputRenderer ? inputRenderer(input, model) : input;
    }
});

//--------------------------------
// Helper Functions
//---------------------------------
export function defaultReadonlyRenderer(value: any): ReactNode {
    // First try type-specific formatting
    if (isLocalDate(value)) return fmtDate(value);
    if (isDate(value)) return fmtDateTime(value);
    if (isFinite(value)) return fmtNumber(value);
    // A list of plain values, as from a multi-value Select, reads as a comma-separated list.
    if (isArray(value) && !value.some(isObjectLike)) return value.join(', ');
    if (isObjectLike(value)) return fmtJson(value);

    // ... pretty printing json strings as well.
    if (isString(value)) {
        const trimmed = value.trim();
        if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
            try {
                value = fmtJson(trimmed);
            } catch {}
        }
    }

    // Otherwise just fall back to string rendering
    return span(value?.toString());
}

function getValidChild(children) {
    const count = Children.count(children);
    if (count === 0) return null;
    if (count > 1) {
        throw XH.exception(
            'Add a single HoistInput child to FormField, or zero children if always readonly.'
        );
    }

    const child = Children.only(children);
    throwIf(
        child.props.bind || child.props.model,
        'Child of FormField should not specify "bind" or "model" props. These props will ' +
            'will be set by the FormField to bind it appropriately.'
    );

    return child;
}

function getValidationTooltipContent(
    validationResults: ValidationResult[],
    fieldTestId: string
): ReactElement {
    const testId = getTestId(fieldTestId, 'validation-tooltip');
    if (isEmpty(validationResults)) {
        return null;
    } else if (validationResults.length === 1) {
        return span({[TEST_ID]: testId, children: first(validationResults).message});
    } else {
        const severity = first(validationResults).severity;
        return ul({
            className: `xh-form-field__validation-tooltip xh-form-field__validation-tooltip--${severity}`,
            [TEST_ID]: testId,
            children: validationResults.map((it, idx) => li({key: idx, children: it.message}))
        });
    }
}

function resolveLabelSide(
    props: Partial<FormFieldProps>,
    formContext: FormContextType,
    inRow: boolean
): FormFieldProps['labelSide'] {
    const inline = defaultProp('inline', props, formContext, null);
    if (inline != null) {
        apiDeprecated('FormField.inline', {
            v: 'v94',
            msg: "Use labelSide: 'left' in place of inline: true, and labelSide: 'top' in place of inline: false.",
            source: FormField
        });
    }
    return defaultProp('labelSide', props, formContext, inline ? 'left' : inRow ? 'left' : 'top');
}

function defaultProp<N extends keyof Partial<FormFieldProps>>(
    name: N,
    props: Partial<FormFieldProps>,
    formContext: FormContextType,
    defaultVal: FormFieldProps[N]
): Partial<FormFieldProps>[N] {
    const fieldDefault = formContext.fieldDefaults ? formContext.fieldDefaults[name] : null;
    return withDefault(props[name], fieldDefault, defaultVal);
}
function getFormFieldTestId(
    props: Partial<FormFieldProps>,
    formContext: FormContextType,
    fieldName: string
): string {
    return (
        props.testId ??
        (formContext.testId && fieldName ? `${formContext.testId}-${fieldName}` : undefined)
    );
}
