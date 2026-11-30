/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {hoistCmp, XH} from '@xh/hoist/core';
import {Icon} from '@xh/hoist/icon';
import {useInputSize} from './impl/InputSize';
import type {TextInputProps} from './TextInput';
import {textInput} from './TextInput';

export type SearchInputProps = Omit<TextInputProps, 'type'>;

/**
 * A TextInput preset for search, with a search icon and a clear button. On mobile it is a native
 * search input, for the keyboard's search key.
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
            // Resolved here and passed on, so the TextInput takes this input's size.
            size: useInputSize(props.size).size,
            // The native search type gives mobile keyboards a search key. Desktop keeps a text
            // input, as a native search input clears itself on Escape.
            type: XH.isMobileApp ? 'search' : 'text',
            ref
        });
    }
});
(SearchInput as any).hasLayoutSupport = true;
