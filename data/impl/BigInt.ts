/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

/**
 * Convert a `bigint` to a number within the safe integer range, or to a string outside it, where a
 * number would lose digits. Returns any other value as is.
 * @internal
 */
export function bigIntToNumberOrString<T>(val: T | bigint): T | number | string {
    if (typeof val !== 'bigint') return val as T;
    const ret = Number(val);
    return Number.isSafeInteger(ret) ? ret : val.toString();
}
