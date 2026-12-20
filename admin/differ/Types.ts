/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import type {ColumnSpec} from '@xh/hoist/cmp/grid';
import type {HoistModel, PlainObject} from '@xh/hoist/core';
import type {RestGridModel} from '@xh/hoist/desktop/cmp/rest';

/** @internal */
export interface DifferConfig {
    /** Model of the admin tab that opened the differ. Reloaded after any change is applied. */
    parentModel: HoistModel & {gridModel: RestGridModel; closeDiffer: () => void};
    /** Singular name of the server-side entity, as used in its endpoints, e.g. `config`. */
    entityName: string;
    /** Singular user-facing name of the entity. Defaults to `entityName`. */
    displayName?: string;
    /** Fields that together identify the same record in every environment. */
    matchFields?: string[];
    /** Fields shown as grid columns ahead of the per-environment values. */
    columnFields?: Array<string | Partial<ColumnSpec>>;
    /** Field holding the primary value of a record, shown in each environment's column. */
    valueField?: string;
    /** Field holding the type of the `valueField`, if the entity has one. */
    valueTypeField?: string;
    /**
     * Fields that hold JSON as a string, to compare by content and not by formatting. The
     * `valueField` is treated as JSON only for a record whose `valueTypeField` is `json`.
     */
    jsonFields?: string[];
    /** Fields the server computes from code and does not store - never compared or applied. */
    ignoreFields?: string[];
}

/**
 * How a record compares across the environments that loaded:
 *  - `missing` - absent from at least one environment.
 *  - `value` - present in all, with values that differ.
 *  - `details` - present in all with equal values, but other fields differ, such as a note.
 *  - `expected` - values differ, but the record is marked as specific to each environment.
 *  - `identical` - the same in every environment.
 */
export type DifferStatus = 'missing' | 'value' | 'details' | 'expected' | 'identical';

/** One record as loaded from one environment. */
export interface DifferCell {
    /** The record as the server sent it, less its ignored fields. Sent as-is when applied. */
    raw: PlainObject;
    /** The compared fields of the record, with JSON strings parsed. */
    data: PlainObject;
}

/** A record matched across environments. */
export interface DifferRow {
    /** Values of the entity's match fields, joined. */
    id: string;
    status: DifferStatus;
    /** True if the record is marked as specific to each environment. */
    isEnvSpecific: boolean;
    /** Cell for each environment, by environment id. Null where the record is absent. */
    cells: Record<string, DifferCell>;
    /**
     * Number of the group of matching content that each environment's record falls in, by
     * environment id. Environments with the same number hold the same content.
     */
    variants: Record<string, number>;
    /** Values of the entity's match and column fields, taken from any environment. */
    [field: string]: any;
}

/** One record, copied from one environment to another. */
export interface DifferCopy {
    rowId: string;
    /** Id of the environment to write to. */
    targetId: string;
    /** Id of the environment to copy from. */
    sourceId: string;
}

/** A change staged for one record in one target environment. */
export interface DifferChange extends DifferCopy {
    /**
     * The kind of write the user staged. A change applies only while it still resolves to this
     * kind, so newer data never turns a staged update into a delete.
     */
    type: 'create' | 'update' | 'delete';
}

/** A staged change, resolved against current data into the write that would apply it. */
export interface DifferOperation extends DifferChange {
    /** Fields the write would change on the target record. Empty for a create or delete. */
    fields: string[];
    /** Record to write to the target, or null to delete it. */
    record: PlainObject;
    /** Values of the entity's match fields, identifying the record to the server. */
    match: PlainObject;
}

/** Reference to an environment within the `xhAppInstances` config. */
export interface DifferInstance {
    /** Display name. Defaults to the name the environment reports, else to its host. */
    name?: string;
    /** Root URL of the app in that environment. */
    url: string;
}

/** Records of one entity as exported from an environment, for comparison without a connection. */
export interface DifferSnapshot {
    appCode: string;
    entityName: string;
    /** Name of the environment the records came from. */
    environment: string;
    url: string;
    /** Epoch millis at which the records were read. */
    timestamp: number;
    data: PlainObject[];
}

/** Soft config `xhDifferConfig`. */
export interface DifferSoftConfig {
    /** Ids of the records marked as specific to each environment, by entity name. */
    envSpecific?: Record<string, string[]>;
}
