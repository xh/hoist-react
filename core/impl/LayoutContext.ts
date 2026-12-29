/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {ReactNode} from 'react';
import {createContext, createElement, useContext, useMemo} from 'react';
import {elementFactory} from '../elem';
import type {ComponentSize} from '../types/Types';

/**
 * A kind of container that components respond to.
 * - `row`: lays its items out in one line, such as a horizontal Toolbar, an AppBar or a panel header.
 *
 * Unset means ordinary content, such as a form or a panel body. Add a kind only when a container
 * needs components to respond to it differently.
 * @internal
 */
export type LayoutKind = 'row';

/**
 * Describes the container a component sits in. Each value is a fact about the container, never an
 * instruction to one kind of component. Components read it and decide how to respond.
 * @internal
 */
export interface LayoutContextValue {
    /** The kind of container. Unset for ordinary content. */
    kind?: LayoutKind;

    /** The size the container gives its sized items, such as buttons and inputs. */
    size?: ComponentSize;
}

const EMPTY: LayoutContextValue = Object.freeze({});

/** @internal */
export const LayoutContext = createContext<LayoutContextValue>(EMPTY);

/** The container a component sits in. Never null. @internal */
export function useLayoutContext(): LayoutContextValue {
    return useContext(LayoutContext);
}

/** @internal */
export interface LayoutProviderProps {
    /** Kind of this container. Omit to keep the parent's, or pass null to clear it. */
    kind?: LayoutKind;

    /** Size this container gives its items. Omit to keep the parent's, or pass null to clear it. */
    size?: ComponentSize;

    /** True to provide an empty value, as popover and dialog content do. */
    reset?: boolean;

    children?: ReactNode;
}

/**
 * Provides a container's layout to its descendants. It sets the values passed and keeps the
 * parent's value for each one omitted.
 * @internal
 */
export function LayoutProvider({kind, size, reset, children}: LayoutProviderProps) {
    const parent = useLayoutContext(),
        value = useMemo(() => {
            if (reset) return EMPTY;
            const ret = {...parent};
            if (kind !== undefined) ret.kind = kind;
            if (size !== undefined) ret.size = size;
            return ret;
        }, [parent, kind, size, reset]);

    return createElement(LayoutContext.Provider, {value}, children);
}

/** @internal */
export const layoutProvider = elementFactory<LayoutProviderProps>(LayoutProvider);
