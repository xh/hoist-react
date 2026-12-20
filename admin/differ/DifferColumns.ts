/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {isNil, isObject, truncate} from 'lodash';
import type {ReactNode} from 'react';

import {chip} from '@xh/hoist/cmp/chip';
import type {ColumnSpec} from '@xh/hoist/cmp/grid';
import {hbox, span} from '@xh/hoist/cmp/layout';
import {text} from '@xh/hoist/cmp/text';
import {fmtDateTime} from '@xh/hoist/format';
import {Icon} from '@xh/hoist/icon';

import type {DifferEnvModel} from './DifferEnvModel';
import type {DifferModel} from './DifferModel';
import type {DifferFieldSpec} from './DifferUtils';
import type {DifferCell, DifferOperation, DifferStatus} from './Types';

/** Statuses in the order their groups appear - those that need action first. */
export const STATUS_ORDER: DifferStatus[] = [
    'missing',
    'value',
    'details',
    'expected',
    'identical'
];

export const STATUS_LABELS: Record<DifferStatus, string> = {
    missing: 'Missing from an environment',
    value: 'Values differ',
    details: 'Details differ',
    expected: 'Environment-specific',
    identical: 'In sync'
};

/** Most groups of matching content given their own color. Further groups share the last. */
export const MAX_VARIANT_COLORS = 5;

/**
 * Column showing the value of each record in one environment. Cells holding the same content
 * across environments share a color, and a cell with a staged change previews its new value.
 */
export function createEnvColumn(env: DifferEnvModel, model: DifferModel): ColumnSpec {
    const {spec} = model,
        getStaged = (data): DifferOperation => data?.staged[env.id],
        getVariant = (data): number => data?.variants[env.id];

    return {
        colId: env.id,
        // Mark the source and the targets where the user stages changes.
        headerName: () => {
            const role =
                env === model.sourceEnv
                    ? 'Source'
                    : model.targetEnvs.includes(env)
                      ? 'Target'
                      : null;
            return role
                ? hbox({
                      className: 'xh-differ__header',
                      alignItems: 'center',
                      children: [env.name, chip({children: role, size: 'compact', minimal: true})]
                  })
                : env.name;
        },
        chooserName: env.name,
        exportName: env.name,
        headerTooltip: env.url,
        flex: 1,
        minWidth: 160,
        sortable: false,
        rendererIsComplex: true,
        exportValue: (cell: DifferCell) => formatCellValue(cell, spec),
        getValueFn: ({record}) => record.data.cells[env.id],
        renderer: (cell: DifferCell, {record}) => {
            const staged = getStaged(record.data);
            return staged
                ? renderStaged(staged, record.data.cells[staged.sourceId], spec)
                : renderCell(cell, spec);
        },
        tooltip: (cell: DifferCell, {record}) => {
            const staged = getStaged(record.data);
            if (staged) {
                return `Staged: ${staged.type} from ${model.getEnv(staged.sourceId).name}`;
            }
            if (!cell) return `Not found in ${env.name}`;
            const {lastUpdated, lastUpdatedBy} = cell.raw;
            return `Updated ${fmtDateTime(lastUpdated)} by ${lastUpdatedBy ?? 'unknown'}`;
        },
        cellFlag: (cell, {record}) => (getStaged(record.data) ? 'primary' : null),
        cellClass: 'xh-differ__cell',
        cellClassRules: {
            'xh-differ__cell--missing': ({value, data: record}) =>
                !value && !getStaged(record?.data),
            'xh-differ__cell--staged': ({data: record}) => !!getStaged(record?.data),
            // Color the groups of matching content, on rows where content differs at all.
            ...Object.fromEntries(
                Array.from({length: MAX_VARIANT_COLORS}, (_, idx) => [
                    `xh-differ__cell--variant-${idx}`,
                    ({data: record}) => {
                        const variant = getVariant(record?.data);
                        return (
                            variant != null &&
                            record.data.status !== 'identical' &&
                            Math.min(variant, MAX_VARIANT_COLORS - 1) === idx
                        );
                    }
                ])
            )
        }
    };
}

/** Compact, single-line text for the primary value of a record. */
export function formatCellValue(cell: DifferCell, spec: DifferFieldSpec): string {
    if (!cell) return '';
    const value = cell.data[spec.valueField];
    if (cell.raw[spec.valueTypeField] === 'pwd') return '*****';
    if (isNil(value)) return '';
    return isObject(value) ? JSON.stringify(value) : value.toString();
}

//------------------------
// Implementation
//------------------------
function renderCell(cell: DifferCell, spec: DifferFieldSpec): ReactNode {
    if (!cell) return text({muted: true, children: 'Missing'});

    const value = renderValue(formatCellValue(cell, spec));
    if (cell.raw[spec.valueTypeField] === 'pwd') return withIcon(Icon.lock(), value);

    // An instance config overrides the stored value, so that value is not the one in use.
    return isNil(cell.raw.overrideValue)
        ? value
        : withIcon(
              Icon.warning({intent: 'warning', title: 'Overridden by an instance config'}),
              span({className: 'xh-differ__cell-value--overridden', children: value})
          );
}

/** What a staged change will write, in place of the current value. */
function renderStaged(op: DifferOperation, source: DifferCell, spec: DifferFieldSpec): ReactNode {
    const {type, fields} = op;
    if (type === 'delete') return withIcon(Icon.delete(), 'Delete');

    // An update that leaves the value alone names the fields it changes, such as a note.
    return withIcon(
        Icon.arrowRight(),
        type === 'update' && !fields.includes(spec.valueField)
            ? `Update ${fields.join(', ')}`
            : renderValue(formatCellValue(source, spec))
    );
}

function renderValue(value: string): ReactNode {
    return truncate(value, {length: 300});
}

function withIcon(icon: ReactNode, content: ReactNode): ReactNode {
    return hbox({
        className: 'xh-differ__cell-content',
        alignItems: 'center',
        children: [icon, span({className: 'xh-differ__cell-value', children: content})]
    });
}
