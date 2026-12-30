/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {StoreRecordId, StoreRecordIdLike} from '../StoreRecord';

/**
 * Convert a `bigint` id to a string, the form a Store holds. Returns any other id as is.
 *
 * Every `bigint` converts to a string, including one that fits in a number, so that the type of an
 * id does not depend on its size.
 * @internal
 */
export function normalizeRecordId(id: StoreRecordIdLike): StoreRecordId {
    return typeof id === 'bigint' ? id.toString() : id;
}
