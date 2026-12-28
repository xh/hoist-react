/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {StoreRecordId, StoreRecordIdLike} from '../StoreRecord';

/**
 * Convert a `bigint` id to the form a Store holds: a number within the safe integer range, or a
 * string outside it, where a number would lose digits. Returns any other id as is.
 *
 * Stores key records by id in native Maps, where `5n` and `5` are different keys.
 * @internal
 */
export function normalizeRecordId(id: StoreRecordIdLike): StoreRecordId {
    if (typeof id !== 'bigint') return id;
    const ret = Number(id);
    return Number.isSafeInteger(ret) ? ret : id.toString();
}
