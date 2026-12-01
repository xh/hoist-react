/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {elementFactory} from '@xh/hoist/core';
import type {ComponentType, Ref} from 'react';
import type {GroupBase} from 'react-select';
import type {AsyncCreatableProps} from 'react-select/async-creatable';
import Select from 'react-select';
import AsyncSelect from 'react-select/async';
import AsyncCreatable from 'react-select/async-creatable';
import Creatable from 'react-select/creatable';

export {Select, AsyncSelect, AsyncCreatable, Creatable};

// v5 of react-select is generic over Option/IsMulti/Group. Cast to ComponentType to keep our
// element factories ergonomic and produce portable type declarations.
export const reactSelect = elementFactory(Select as ComponentType),
    reactCreatableSelect = elementFactory(Creatable as ComponentType),
    reactAsyncSelect = elementFactory(AsyncSelect as ComponentType),
    reactAsyncCreatableSelect = elementFactory(AsyncCreatable as ComponentType);

/**
 * Props for any of the react-select components above. The async and creatable props are a superset
 * of the plain Select's, so one type covers all four.
 */
export type ReactSelectProps<Option = unknown> = AsyncCreatableProps<
    Option,
    boolean,
    GroupBase<Option>
> & {ref?: Ref<unknown>};
