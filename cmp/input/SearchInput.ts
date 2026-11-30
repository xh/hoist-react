/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {hoistCmp} from '@xh/hoist/core';
import {Icon} from '@xh/hoist/icon';
import type {TextInputProps} from './TextInput';
import {textInput} from './TextInput';

export type SearchInputProps = Omit<TextInputProps, 'type'>;

/**
 * A TextInput preset for search: a native search input with a search icon and a clear button.
 * Set `leftIcon` or `enableClear` to change either.
 */
export const [SearchInput, searchInput] = hoistCmp.withFactory<SearchInputProps>({
    displayName: 'SearchInput',
    className: 'xh-search-input',
    model: false,
    observer: false,

    render(props, ref) {
        return textInput({
            leftIcon: Icon.search(),
            enableClear: true,
            ...props,
            type: 'search',
            ref
        });
    }
});
(SearchInput as any).hasLayoutSupport = true;
