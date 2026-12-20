/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {
    castArray,
    compact,
    has,
    isArray,
    isEmpty,
    isEqual,
    isNil,
    isPlainObject,
    isString,
    keys,
    mapValues,
    omit,
    pick,
    union,
    uniqBy
} from 'lodash';

import type {PlainObject} from '@xh/hoist/core';
import {throwIf} from '@xh/hoist/utils/js';

import type {
    DifferCell,
    DifferChange,
    DifferConfig,
    DifferInstance,
    DifferOperation,
    DifferRow,
    DifferSnapshot,
    DifferStatus
} from './Types';

/** The parts of a {@link DifferConfig} that determine how records are matched and compared. */
export type DifferFieldSpec = Required<
    Pick<
        DifferConfig,
        'matchFields' | 'valueField' | 'valueTypeField' | 'jsonFields' | 'ignoreFields'
    >
>;

/** Records loaded from one environment. */
export interface DifferEnvData {
    envId: string;
    records: PlainObject[];
}

/**
 * Match the records of each environment by their match fields, and classify how each one compares
 * across those environments.
 *
 * @param envData - records by environment, in display order.
 * @param spec - fields to match and compare on.
 * @param envSpecificIds - ids of the rows marked as specific to each environment.
 */
export function buildDifferRows(
    envData: DifferEnvData[],
    spec: DifferFieldSpec,
    envSpecificIds: string[] = []
): DifferRow[] {
    const envIds = envData.map(it => it.envId),
        cellsByRowId = new Map<string, Record<string, DifferCell>>();

    envData.forEach(({envId, records}) => {
        records.forEach(record => {
            const rowId = getDifferRowId(record, spec);
            if (!cellsByRowId.has(rowId)) cellsByRowId.set(rowId, {});
            cellsByRowId.get(rowId)[envId] = createCell(record, spec);
        });
    });

    return Array.from(cellsByRowId, ([id, found]) => {
        // Hold an explicit null for each environment that lacks the record.
        const cells = Object.fromEntries(envIds.map(envId => [envId, found[envId] ?? null])),
            present = compact(Object.values(cells)),
            isEnvSpecific = envSpecificIds.includes(id);

        return {
            ...present[0].raw,
            id,
            isEnvSpecific,
            status: getStatus(present, envIds.length, isEnvSpecific, spec),
            cells,
            variants: getVariants(cells)
        };
    });
}

/**
 * Id of the row a record belongs to, from the values of its match fields. Several values are
 * encoded as JSON, so two records never share an id by how their values happen to join.
 */
export function getDifferRowId(record: PlainObject, spec: DifferFieldSpec): string {
    const values = spec.matchFields.map(field => record[field] ?? null);
    return values.length === 1 ? String(values[0]) : JSON.stringify(values);
}

/** Text that names a row to the user - the values of its match fields. */
export function getDifferRowLabel(row: PlainObject, spec: DifferFieldSpec): string {
    return compact(spec.matchFields.map(field => row[field])).join(' | ');
}

/**
 * True if a record can be compared but never written - a password, which the server sends only as
 * a digest, or a config overridden by an instance config, where the stored value is not in use.
 */
export function isProtectedCell(cell: DifferCell, spec: DifferFieldSpec): boolean {
    if (!cell) return false;
    return cell.raw[spec.valueTypeField] === 'pwd' || !isNil(cell.raw.overrideValue);
}

/**
 * Resolve a staged change against a row into the write that would apply it. Returns null if the
 * change would not alter the target, or if a record it touches is protected.
 *
 * For a row marked as specific to each environment, an update keeps the value of the target and
 * copies only its other fields.
 */
export function resolveDifferOperation(
    change: DifferChange,
    row: DifferRow,
    spec: DifferFieldSpec
): DifferOperation {
    // A row holds a cell, or an explicit null, for each environment that loaded. An environment
    // with no entry did not load, so nothing is known about its record - never read that as a
    // record that does not exist.
    if (!row || !has(row.cells, change.sourceId) || !has(row.cells, change.targetId)) return null;

    const source = row.cells[change.sourceId],
        target = row.cells[change.targetId],
        match = pick(row, spec.matchFields),
        valueFields = getValueFields(spec);

    if (isProtectedCell(source, spec) || isProtectedCell(target, spec)) return null;
    if (!source && !target) return null;
    if (!source) return {...change, type: 'delete', fields: [], record: null, match};

    const record = omit(source.raw, NEVER_APPLIED_FIELDS);
    if (!target) return {...change, type: 'create', fields: [], record, match};

    const keptFields = row.isEnvSpecific ? valueFields : [],
        fields = union(keys(source.data), keys(target.data)).filter(
            field => !keptFields.includes(field) && !isEqual(source.data[field], target.data[field])
        );

    return isEmpty(fields)
        ? null
        : {
              ...change,
              type: 'update',
              fields,
              record: {...record, ...pick(target.raw, keptFields)},
              match
          };
}

/**
 * True if the target of an operation no longer holds the record it held when the row was loaded -
 * another admin has changed, created or deleted it since.
 *
 * @param currentRecords - records read from the target environment just now.
 */
export function hasDifferTargetChanged(
    operation: DifferOperation,
    row: DifferRow,
    currentRecords: PlainObject[],
    spec: DifferFieldSpec
): boolean {
    const loaded = row.cells[operation.targetId],
        current = currentRecords.find(it => getDifferRowId(it, spec) === row.id);

    if (!loaded || !current) return !!loaded !== !!current;
    return !isEqual(createCell(current, spec).raw, loaded.raw);
}

/**
 * Normalize the `xhAppInstances` config, which lists each instance as a URL or a named URL. Drops
 * entries without a valid URL, and repeats of a URL.
 */
export function parseDifferInstances(conf: unknown): DifferInstance[] {
    const instances = castArray(conf ?? [])
        .map((it: any): DifferInstance => (isString(it) ? {url: it} : it))
        .filter(it => isPlainObject(it) && isDifferUrl(it.url));
    return uniqBy(instances, 'url');
}

/** True for the absolute http(s) URL that names an environment. */
export function isDifferUrl(url: unknown): boolean {
    if (!isString(url)) return false;
    try {
        return ['http:', 'https:'].includes(new URL(url).protocol);
    } catch (ignored) {
        return false;
    }
}

/**
 * Parse text exported from an environment into a snapshot of its records. Accepts the format the
 * differ exports, and the bare `{data: []}` format that earlier versions copied to the clipboard.
 */
export function parseDifferSnapshot(
    text: string,
    entityName: string,
    appCode: string
): DifferSnapshot {
    let content: PlainObject;
    try {
        content = JSON.parse(text);
    } catch (ignored) {
        content = null;
    }

    throwIf(
        !isArray(content?.data),
        'The content is not a snapshot exported from the Admin Console.'
    );
    throwIf(
        content.entityName && content.entityName !== entityName,
        `The snapshot holds ${content.entityName} records, not ${entityName} records.`
    );
    throwIf(
        content.appCode && content.appCode !== appCode,
        `The snapshot is from a different application (${content.appCode}).`
    );

    return {
        appCode: content.appCode ?? null,
        entityName,
        environment: content.environment ?? null,
        url: content.url ?? null,
        timestamp: content.timestamp ?? null,
        data: content.data
    };
}

//------------------------
// Implementation
//------------------------
// Assigned by the server on each write, so never compared.
const AUDIT_FIELDS = ['lastUpdated', 'lastUpdatedBy'];

// An instance config override is a property of the environment, not of the stored record.
const NEVER_APPLIED_FIELDS = [...AUDIT_FIELDS, 'overrideValue'];

function createCell(record: PlainObject, spec: DifferFieldSpec): DifferCell {
    const {jsonFields, valueField, valueTypeField, ignoreFields} = spec,
        raw = omit(record, ['id', 'dateCreated', ...ignoreFields]),
        isJsonField = (field: string) =>
            jsonFields.includes(field) &&
            (field !== valueField || !valueTypeField || raw[valueTypeField] === 'json');

    return {
        raw,
        data: mapValues(omit(raw, NEVER_APPLIED_FIELDS), (value, field) =>
            isJsonField(field) ? parseJson(value) : value
        )
    };
}

function getStatus(
    present: DifferCell[],
    envCount: number,
    isEnvSpecific: boolean,
    spec: DifferFieldSpec
): DifferStatus {
    if (present.length < envCount) return 'missing';

    const valueFields = getValueFields(spec),
        [first, ...others] = present.map(it => it.data),
        valuesMatch = others.every(it => isEqual(pick(it, valueFields), pick(first, valueFields))),
        detailsMatch = others.every(it => isEqual(omit(it, valueFields), omit(first, valueFields)));

    if (!valuesMatch && !isEnvSpecific) return 'value';
    if (!detailsMatch) return 'details';
    return valuesMatch ? 'identical' : 'expected';
}

function getVariants(cells: Record<string, DifferCell>): Record<string, number> {
    const distinct: PlainObject[] = [];
    return mapValues(cells, cell => {
        if (!cell) return null;
        let idx = distinct.findIndex(it => isEqual(it, cell.data));
        if (idx < 0) idx = distinct.push(cell.data) - 1;
        return idx;
    });
}

function getValueFields(spec: DifferFieldSpec): string[] {
    return compact([spec.valueField, spec.valueTypeField]);
}

function parseJson(value: any): any {
    if (!isString(value)) return value;
    try {
        return JSON.parse(value);
    } catch (ignored) {
        return value;
    }
}
