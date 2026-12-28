/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {isArray, isEqual, isPlainObject, isString, size} from 'lodash';

import {chip} from '@xh/hoist/cmp/chip';
import type {ColumnSpec} from '@xh/hoist/cmp/grid';
import {GridModel} from '@xh/hoist/cmp/grid';
import type {Intent, PlainObject} from '@xh/hoist/core';
import {HoistModel, managed} from '@xh/hoist/core';
import {bindable, bindableRef, computed} from '@xh/hoist/mobx';
import {pluralize} from '@xh/hoist/utils/js';

import type {JsonDiffNode} from './JsonDiffUtils';
import {DEFAULT_JSON_DIFF_ARRAY_KEYS, diffJson, listJsonDiffChanges} from './JsonDiffUtils';

/**
 * Display mode of a `JsonDiff`:
 *  - `tree` - a tree grid with a row per property and a column per source. Compares any number of
 *    sources, and matches properties and array elements structurally.
 *  - `text` - the sources side by side as formatted JSON text. Two sources show with their
 *    changed lines aligned. With more, each source after the first shows its changes from the
 *    first inline.
 */
export type JsonDiffMode = 'tree' | 'text';

/** A labelled JSON value to compare within a {@link JsonDiffModel}. */
export interface JsonDiffSource {
    /** Name shown for this value, e.g. `Saved`, `Current` or `Production`. */
    label: string;
    /** Parsed JSON value. Leave undefined for a value that does not exist. */
    value?: any;
}

export interface JsonDiffConfig {
    /** Values to compare. The first is the base that the others are compared against. */
    sources?: JsonDiffSource[];
    /** Initial display mode. Default `tree`. */
    mode?: JsonDiffMode;
    /** True (default) to show only the properties that differ. */
    changesOnly?: boolean;
    /**
     * Property names that can identify the elements of an array of objects, so they are matched
     * by that property and not by position. See {@link JsonDiffOptions.arrayKeys}.
     */
    arrayKeys?: string[];
}

/**
 * Model for a `JsonDiff`, which compares two or more JSON values and shows where they differ.
 *
 * Set `sources` to the values to compare. The model exposes the comparison as `diff` and
 * `changes`, so an app can also report on differences without rendering the component.
 */
export class JsonDiffModel extends HoistModel {
    declare config: JsonDiffConfig;

    readonly arrayKeys: string[];

    @managed
    readonly gridModel: GridModel;

    /** Values to compare. The first is the base that the others are compared against. */
    @bindableRef accessor sources: JsonDiffSource[] = [];

    @bindable accessor mode: JsonDiffMode;

    /** True to show only the properties that differ. */
    @bindable accessor changesOnly: boolean;

    /** Structural comparison of the current sources. */
    @computed
    get diff(): JsonDiffNode {
        return diffJson(
            this.sources.map(it => it.value),
            {arrayKeys: this.arrayKeys}
        );
    }

    /** The most specific differing nodes within `diff`. See {@link listJsonDiffChanges}. */
    @computed
    get changes(): JsonDiffNode[] {
        return listJsonDiffChanges(this.diff);
    }

    get hasChanges(): boolean {
        return this.diff.status !== 'same';
    }

    /** True when comparing exactly two sources, shown as a change from the first to the second. */
    get isTwoWay(): boolean {
        return this.sources.length === 2;
    }

    constructor(config: JsonDiffConfig = {}) {
        super();
        const {
            sources = [],
            mode = 'tree',
            changesOnly = true,
            arrayKeys = DEFAULT_JSON_DIFF_ARRAY_KEYS
        } = config;

        this.arrayKeys = arrayKeys;
        this.sources = sources;
        this.mode = mode;
        this.changesOnly = changesOnly;
        this.gridModel = this.createGridModel();

        this.addReaction(
            {
                track: () => this.sources.map(it => it.label),
                run: () => this.gridModel.setColumns(this.createColumns()),
                equals: 'structural'
            },
            {
                track: () => this.diff,
                run: () => this.loadGrid(),
                fireImmediately: true
            },
            {
                track: () => this.changesOnly,
                run: changesOnly =>
                    this.gridModel.store.setFilter(
                        changesOnly ? {field: 'status', op: '!=', value: 'same'} : null
                    ),
                fireImmediately: true
            }
        );
    }

    //------------------------
    // Implementation
    //------------------------
    private createGridModel(): GridModel {
        return new GridModel({
            treeMode: true,
            expandLevel: -1,
            selModel: 'single',
            showHover: true,
            rowBorders: true,
            cellBorders: true,
            // Keep document order when a later load adds rows among the rows already shown.
            sortBy: 'index',
            emptyText: 'No differences.',
            // Fit the property column to its content, which indents with each level.
            autosizeOptions: {mode: 'managed', showMask: false},
            columns: this.createColumns(),
            store: {
                idSpec: 'path',
                fields: [
                    {name: 'key', type: 'string'},
                    {name: 'path', type: 'string'},
                    {name: 'index', type: 'int'},
                    {name: 'status', type: 'string'},
                    {name: 'change', type: 'string'},
                    {name: 'values', type: 'auto'}
                ]
            }
        });
    }

    private createColumns(): ColumnSpec[] {
        return [
            {
                field: 'key',
                headerName: 'Property',
                isTreeColumn: true,
                sortable: false,
                width: 220,
                autosizeMinWidth: 150,
                autosizeMaxWidth: 450
            },
            ...this.sources.map((source, idx) => this.createSourceColumn(source, idx)),
            {field: 'index', hidden: true, excludeFromChooser: true},
            {
                field: 'change',
                headerName: null,
                sortable: false,
                width: 110,
                renderer: change =>
                    change ? chip({children: change, minimal: true, ...CHANGE_CHIPS[change]}) : null
            }
        ];
    }

    private createSourceColumn(source: JsonDiffSource, idx: number): ColumnSpec {
        const isBase = idx === 0,
            // True for a present value on a row that is itself a difference.
            isChange = ({value, data: record}) => value !== undefined && !!record?.data.change;

        return {
            colId: `source-${idx}`,
            headerName: source.label,
            sortable: false,
            flex: 1,
            minWidth: 140,
            getValueFn: ({record}) => record.data.values[idx],
            textRenderer: v => formatValue(v),
            tooltip: v => (isContainer(v) ? null : formatValue(v)),
            cellClass: 'xh-json-diff__cell',
            cellClassRules: {
                'xh-json-diff__cell--absent': ({value}) => value === undefined,
                'xh-json-diff__cell--container': ({value}) => isContainer(value),
                'xh-json-diff__cell--string': ({value}) => isString(value),
                'xh-json-diff__cell--base': params => isBase && isChange(params),
                'xh-json-diff__cell--differs': params =>
                    !isBase &&
                    isChange(params) &&
                    !isEqual(params.value, params.data.data.values[0])
            }
        };
    }

    private loadGrid() {
        const {diff, gridModel} = this,
            // Show the properties of a root object or array directly, without a row for the root -
            // unless a source lacks the whole value, which is then the one difference to report.
            nodes = diff.children.length && diff.status !== 'partial' ? diff.children : [diff];
        gridModel.loadData(nodes.map((it, idx) => this.createRow(it, idx, false)));
        gridModel.expandAll();
    }

    private createRow(node: JsonDiffNode, index: number, isCovered: boolean): PlainObject {
        const {path, key, status, typeChanged, values, children} = node,
            coversChildren = isCovered || status === 'partial' || typeChanged;
        return {
            path: path || ROOT_PATH,
            key: key || '(value)',
            index,
            status,
            values,
            // A node within an added, removed or type-changed parent is covered by the label on
            // that parent.
            change: isCovered ? null : this.getChangeLabel(node),
            children: children.map((it, idx) => this.createRow(it, idx, coversChildren))
        };
    }

    /** Label for a node that is itself a difference, or null if it is not one. */
    private getChangeLabel(node: JsonDiffNode): string {
        const {status, reordered, typeChanged, values, children} = node,
            {isTwoWay} = this,
            changedLabel = isTwoWay ? 'Changed' : 'Differs';

        if (status === 'partial') {
            if (!isTwoWay) return 'Missing';
            return values[0] === undefined ? 'Added' : 'Removed';
        }
        if (typeChanged) return changedLabel;
        if (reordered) return 'Re-ordered';
        if (status === 'changed' && !children.some(it => it.status !== 'same')) return changedLabel;
        return null;
    }
}

//------------------------
// Implementation
//------------------------
const ROOT_PATH = '$root';

const CHANGE_CHIPS: Record<string, {intent: Intent}> = {
    Added: {intent: 'success'},
    Removed: {intent: 'danger'},
    Changed: {intent: 'warning'},
    Differs: {intent: 'warning'},
    Missing: {intent: 'danger'},
    'Re-ordered': {intent: 'primary'}
};

function isContainer(value: any): boolean {
    return isPlainObject(value) || isArray(value);
}

/** Compact text for a value in a grid cell. Objects and arrays show a count of their contents. */
function formatValue(value: any): string {
    if (value === undefined) return '';
    if (isArray(value)) return `[ ${pluralize('item', value.length, true)} ]`;
    if (isPlainObject(value)) return `{ ${pluralize('property', size(value), true)} }`;
    return JSON.stringify(value);
}
