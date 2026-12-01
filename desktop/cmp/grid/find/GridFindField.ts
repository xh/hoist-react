/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {TextInputProps} from '@xh/hoist/cmp/input';
import {textInput} from '@xh/hoist/cmp/input';
import {useInputSize} from '@xh/hoist/cmp/input/impl/InputSize';
import {componentSizeProvider} from '@xh/hoist/core/impl/ComponentSizeContext';
import type {GridLikeModel} from '@xh/hoist/cmp/grid';
import {hbox, span, vbox} from '@xh/hoist/cmp/layout';
import type {LayoutProps} from '@xh/hoist/core';
import {hoistCmp, useLocalModel} from '@xh/hoist/core';
import type {FilterMatchMode} from '@xh/hoist/data';
import {button} from '@xh/hoist/cmp/button';
import '@xh/hoist/desktop/register';
import {Icon} from '@xh/hoist/icon';
import {consumeEvent} from '@xh/hoist/utils/js';
import classNames from 'classnames';
import {useComposedRefs, splitLayoutProps} from '@xh/hoist/utils/react';
import './GridFindField.scss';
import {GridFindFieldImplModel} from './impl/GridFindFieldImplModel';

export interface GridFindFieldProps extends TextInputProps, LayoutProps {
    /**
     * Model whose data this control should search. When given a GridModel or CubeGridModel, this
     * component will, by default, use the fields for all *visible* columns when
     * matching, as well as any groupBy field. When given a ZoneGridModel, it
     * uses the fields currently mapped to any of its zones.
     */
    gridModel?: GridLikeModel;

    /** Mode to use when searching (default 'startWord'). */
    matchMode?: FilterMatchMode;

    /**
     * Delay (in ms) to buffer searching the grid after the value changes from user input.
     * Default 200ms. Set to 0 to filter immediately on each keystroke.
     */
    queryBuffer?: number;

    /**
     * Names of field(s) to include in search. Cannot be used with `excludeFields`.
     */
    includeFields?: string[];

    /** Names of field(s) to exclude from search. Cannot be used with `includeFields`. */
    excludeFields?: string[];
}

/**
 * A text input Component that enables users to search through a Grid and select rows that match
 * the entered search term based on simple word-boundary matching of its value to the value of
 * configured fields on a record. If any field values match, the record itself is considered a match.
 *
 * This component is designed to be bound to a GridModel, ZoneGridModel or CubeGridModel via its
 * `gridModel` prop. If not configured, it binds by default to the nearest such model found in
 * context. Binding in this way allows the component to
 * auto-generate the fields in the store to be searched by the field and to automatically select
 * the results in the Grid.
 *
 * Fields to be searched can be automatically determined from the bound Grid's Store, and/or
 * customized via the include/excludeFields props. See prop comments for details.
 *
 * This component supports all props available to TextInput and will pass them along to its
 * underlying TextInput.
 */
export const [GridFindField, gridFindField] = hoistCmp.withFactory<GridFindFieldProps>({
    displayName: 'GridFindField',
    className: 'xh-grid-find-field',
    render({className, model, size, ...props}, ref) {
        let [layoutProps, restProps] = splitLayoutProps(props);
        const impl = useLocalModel(GridFindFieldImplModel),
            inputSize = useInputSize(size);

        // The root takes the size class, so the controls size with the text input.
        return hbox({
            width: 240,
            className: classNames(className, inputSize.className),
            ...layoutProps,
            children: [
                textInput({
                    model: impl,
                    bind: 'query',
                    ref: useComposedRefs(impl.inputRef, ref),
                    commitOnChange: true,
                    leftIcon: Icon.search(),
                    enableClear: true,
                    placeholder: 'Find',
                    selectOnFocus: true,
                    flex: 1,
                    onKeyDown: e => {
                        switch (e.key) {
                            case 'Enter':
                                e.shiftKey ? impl.selectPrev() : impl.selectNext();
                                consumeEvent(e);
                                break;
                            case 'ArrowUp':
                                if (e.shiftKey) return;
                                impl.selectPrev();
                                consumeEvent(e);
                                break;
                            case 'ArrowDown':
                                if (e.shiftKey) return;
                                impl.selectNext();
                                consumeEvent(e);
                                break;
                        }
                    },
                    ...restProps,
                    size: inputSize.size
                }),
                // The step buttons take the field's size, not the row's.
                componentSizeProvider({value: inputSize.size, children: controls({impl})})
            ]
        });
    }
});

const controls = hoistCmp.factory(({impl}) => {
    const {hasFocus, hasQuery, hasResults, countLabel} = impl;
    if (!hasFocus && !hasQuery) return null;
    return hbox({
        className: 'xh-grid-find-field__controls',
        children: [
            span({
                omit: !countLabel,
                className: 'xh-grid-find-field__count-label',
                children: countLabel
            }),
            vbox(
                button({
                    disabled: !hasResults,
                    icon: Icon.chevronUp(),
                    onClick: () => impl.selectPrev()
                }),
                button({
                    disabled: !hasResults,
                    icon: Icon.chevronDown(),
                    onClick: () => impl.selectNext()
                })
            )
        ]
    });
});
