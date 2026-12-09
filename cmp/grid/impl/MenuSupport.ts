/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {compact, isEmpty, isFunction, isNil, isString, sortBy, uniq} from 'lodash';
import {copyToClipboard, getTestId, TEST_ID} from '@xh/hoist/utils/js';
import {hoistCmp, type HoistProps, type HSide, isMenuHeading, type Some, XH} from '@xh/hoist/core';
import type {Column, GridModel} from '@xh/hoist/cmp/grid';
import type {StoreRecord} from '@xh/hoist/data';
import {
    type ActionFnData,
    RecordAction,
    type RecordActionHeading,
    type RecordActionSpec,
    Store
} from '@xh/hoist/data';
import {Icon} from '@xh/hoist/icon';
import {filterConsecutiveMenuSeparators} from '@xh/hoist/utils/impl';
import {filterMenuHeadings, resolveMenuHeading} from '@xh/hoist/cmp/menu/impl/Menus';
import {wait} from '@xh/hoist/promise';
import {div, span} from '@xh/hoist/cmp/layout';
import {
    useGridMenuItem,
    type GetContextMenuItemsParams,
    type GetMainMenuItemsParams,
    type MenuItemDef,
    type CustomMenuItemProps,
    type PostProcessPopupParams
} from '@xh/hoist/kit/ag-grid';
import type {
    GridContextMenuItemLike,
    GridContextMenuSpec,
    GridHeaderContextMenuSpec
} from '../GridContextMenu';

/** ag-Grid params for a cell context menu, or for a column header one, which carries no row. */
type GridMenuAgParams = GetContextMenuItemsParams | (GetMainMenuItemsParams & {node?: never});

/**
 * @internal
 */
export function getAgGridMenuItems(
    params: GridMenuAgParams,
    model: GridModel,
    spec: GridContextMenuSpec | GridHeaderContextMenuSpec
): Array<string | MenuItemDef> {
    let menuItems: GridContextMenuItemLike[] = isFunction(spec) ? spec(params as any, model) : spec;

    if (isEmpty(menuItems)) return null;

    const record = params.node?.data ?? null,
        colId = params.column?.getColId(),
        column = !isNil(colId) ? model.getColumn(colId) : null;

    return buildMenuItems(menuItems, record, model, column, params);
}

/** Suffixes for the testIds of the ag-Grid menus that Hoist fills, by ag-Grid popup type. */
const MENU_TEST_ID_SUFFIXES: Record<string, string> = {
    contextMenu: 'context-menu',
    columnMenu: 'header-context-menu'
};

/**
 * Mark an open ag-Grid menu with a testId derived from its grid's. ag-Grid renders the menu outside
 * the grid, so tests cannot find it within the grid's element.
 * @internal
 */
export function setMenuTestId({type, ePopup}: PostProcessPopupParams, gridTestId: string) {
    const suffix = MENU_TEST_ID_SUFFIXES[type];
    if (suffix && gridTestId) ePopup.setAttribute(TEST_ID, getTestId(gridTestId, suffix));
}

function buildMenuItems(
    menuItems: GridContextMenuItemLike[],
    record: StoreRecord,
    gridModel: GridModel,
    column: Column,
    agParams: GridMenuAgParams
) {
    // Transform to actions, headings, or ag-Grid ready strings.
    const actions: Array<RecordAction | RecordActionHeading | string> = menuItems.flatMap(it => {
        if (isString(it)) return replaceHoistToken(it, gridModel, column);
        if (it instanceof RecordAction) return it;
        if (isMenuHeading(it)) return it;
        return new RecordAction(it);
    });

    const actionParams: ActionFnData = {
        record,
        selectedRecords: gridModel.selectedRecords,
        gridModel,
        column,
        agParams
    };

    const ret = [];
    actions.forEach(action => {
        if (isNil(action)) return;

        if (isString(action)) {
            ret.push(action);
            return;
        }

        if (isMenuHeading(action)) {
            const heading = resolveMenuHeading(action, actionParams);
            if (heading) {
                ret.push({
                    menuItem: MenuHeadingItem,
                    menuItemParams: {heading},
                    cssClasses: ['xh-grid-menu-heading', heading.className].filter(Boolean),
                    // ag-Grid has no concept of a non-item entry - it registers every MenuItemDef
                    // as navigable and auto-activates the first one on open. Flagging the heading
                    // disabled is what keeps it out of that, and out of mouse activation. Its
                    // `disabled` and `active` styling is suppressed in Grid.scss.
                    disabled: true
                });
            }
            return;
        }

        const displaySpec = action.getDisplaySpec(actionParams);
        if (displaySpec.hidden) return;

        let subMenu;
        if (!isEmpty(displaySpec.items)) {
            subMenu = buildMenuItems(displaySpec.items, record, gridModel, column, agParams);
        }

        const cssClasses = ['xh-grid-menu-option'];
        if (displaySpec.intent)
            cssClasses.push(`xh-grid-menu-option--intent-${displaySpec.intent}`);
        if (displaySpec.className) cssClasses.push(displaySpec.className);

        ret.push({
            menuItem: RecordActionMenuItem,
            menuItemParams: {
                displaySpec
            },
            // Standard MenuActionProps
            cssClasses,
            subMenu,
            tooltip: displaySpec.tooltip,
            disabled: displaySpec.disabled,
            // Don't specify action if no handler, allows submenus to remain open if clicked
            action: action.actionFn ? () => action.call(actionParams) : undefined
        });
    });

    return ret
        .filter(filterMenuHeadings(it => it?.menuItem === MenuHeadingItem))
        .filter(filterConsecutiveMenuSeparators());
}

/** Pre-process hoist tokens to RecordActions, leaving ag-Grid token in place. */
function replaceHoistToken(
    token: string,
    gridModel: GridModel,
    column: Column
): Some<RecordAction | string> {
    switch (token) {
        case '-':
            return 'separator';
        case 'autosizeColumn':
            return new RecordAction({
                text: 'Autosize Column',
                icon: Icon.magic(),
                displayFn: ({column}) => ({
                    hidden: !gridModel.autosizeEnabled || !column?.autosizable || !!column.flex
                }),
                actionFn: ({column}) =>
                    gridModel.autosizeAsync({columns: column.colId, showMask: true})
            });
        case 'autosizeColumns':
            return new RecordAction({
                text: 'Autosize Columns',
                icon: Icon.magic(),
                hidden: !gridModel?.autosizeEnabled,
                actionFn: () => gridModel.autosizeAsync({showMask: true})
            });
        case 'copyCell':
            return new RecordAction({
                text: 'Copy Cell',
                icon: Icon.copy(),
                hidden: !gridModel,
                recordsRequired: true,
                actionFn: ({record, column}) => {
                    if (record && column) {
                        const node = gridModel.agApi?.getRowNode(record.agId),
                            value = XH.gridExportService.getExportableValueForCell({
                                gridModel,
                                record,
                                column,
                                node
                            });
                        copyToClipboard(value);
                    }
                }
            });
        case 'colChooser':
            return new RecordAction({
                hidden: !gridModel.colChooserModel,
                displayFn: () => {
                    const chooser = gridModel.colChooserModel;
                    if (chooser?.mode !== 'docked') {
                        return {icon: Icon.gridPanel(), text: 'Columns...'};
                    }
                    // The dock is toggled in place, so reflect its current state.
                    const {isOpen} = chooser;
                    return {
                        icon: isOpen ? Icon.cross() : Icon.gridPanel(),
                        text: `${isOpen ? 'Close' : 'Open'} Columns Panel`
                    };
                },
                actionFn: () => {
                    const chooser = gridModel.colChooserModel;
                    chooser.mode === 'docked' ? chooser.toggle() : chooser.open();
                }
            });
        case 'expandCollapseAll': // For backward compatibility
        case 'expandCollapse':
            return createExpandCollapseItem(gridModel);
        case 'export':
        case 'exportExcel':
            return new RecordAction({
                text: 'Export to Excel',
                icon: Icon.fileExcel(),
                hidden: !gridModel?.enableExport,
                disabled: !gridModel?.store.count,
                actionFn: () => gridModel.exportAsync({type: 'excelTable'})
            });
        case 'exportCsv':
            return new RecordAction({
                text: 'Export to CSV',
                icon: Icon.file(),
                hidden: !gridModel?.enableExport,
                disabled: !gridModel?.store.count,
                actionFn: () => gridModel.exportAsync({type: 'csv'})
            });
        case 'exportLocal':
            return 'export';
        case 'filter': {
            const filterModel = gridModel?.filterModel;

            const getValues = (records, field) => {
                return uniq(records.map(rec => rec.get(field)));
            };

            const filterDisplayFn =
                op =>
                ({selectedRecords, record, column}) => {
                    if (isEmpty(selectedRecords) || !column?.filterable) return {hidden: true};

                    const {field} = column,
                        fieldSpec = filterModel.getFieldSpec(field);

                    if (!fieldSpec?.supportsOperator(op)) return {hidden: true};

                    const values = getValues(selectedRecords, field);
                    if (values.length > 1) return {text: `${values.length} values`};

                    const renderer = fieldSpec.renderer ?? column.resolvedRenderer,
                        elem = renderer
                            ? renderer(values[0], {
                                  record,
                                  column,
                                  gridModel
                              })
                            : (values[0] ?? '[blank]');

                    return {text: elem};
                };

            return new RecordAction({
                text: 'Filter',
                icon: Icon.filter(),
                displayFn: ({column}) => {
                    return {
                        hidden:
                            !filterModel?.bind ||
                            !(filterModel.bind instanceof Store) ||
                            !filterModel.getFieldSpec(column?.field) ||
                            !column?.filterable
                    };
                },
                items: [
                    {
                        icon: Icon.equals(),
                        recordsRequired: true,
                        displayFn: filterDisplayFn('='),
                        actionFn: ({selectedRecords, column}) => {
                            const {field} = column,
                                value = getValues(selectedRecords, field);
                            filterModel.setColumnFilters(field, {field, op: '=', value});
                        }
                    },
                    {
                        icon: Icon.notEquals(),
                        recordsRequired: true,
                        displayFn: filterDisplayFn('!='),
                        actionFn: ({selectedRecords, column}) => {
                            const {field} = column,
                                value = getValues(selectedRecords, field);
                            filterModel.mergeColumnFilters(field, {field, op: '!=', value});
                        }
                    },
                    '-',
                    {
                        icon: Icon.delete(),
                        displayFn: ({column}) => {
                            const filters = filterModel.getColumnFilters(column.field),
                                text = `Clear ${column.displayName} Filters`;
                            return {text, disabled: isEmpty(filters)};
                        },
                        actionFn: ({column}) => {
                            filterModel.setColumnFilters(column.field, null);
                        }
                    },
                    {
                        text: 'View Grid Filters',
                        icon: Icon.code(),
                        actionFn: () => filterModel.openDialog()
                    }
                ]
            });
        }
        case 'hideColumn':
            return new RecordAction({
                text: 'Hide Column',
                icon: Icon.eyeSlash(),
                displayFn: ({column}) => ({hidden: !column?.hideable}),
                actionFn: ({column}) => gridModel.hideColumn(column.colId)
            });
        case 'pinColumn':
            return createPinColumnItem(gridModel);
        case 'restoreDefaults':
            return new RecordAction({
                text: 'Restore Grid Defaults',
                icon: Icon.reset(),
                actionFn: () => gridModel.restoreDefaultsAsync()
            });
        case 'sort':
            return createSortItems(gridModel, column);
        default:
            return token;
    }
}

function createPinColumnItem(gridModel: GridModel): RecordAction {
    const pinItem = (text: string, side: HSide): RecordActionSpec => ({
        text,
        displayFn: ({column}) => {
            const pinned = gridModel.getColumnPinned(column.colId) ?? null;
            return side ? {icon: pinned === side ? Icon.check() : null} : {hidden: !pinned};
        },
        actionFn: ({column}) => gridModel.updateColumnState([{colId: column.colId, pinned: side}])
    });

    return new RecordAction({
        text: 'Pin Column',
        icon: Icon.pin(),
        // Pinning relocates the column, so a column that cannot move cannot pin either.
        displayFn: ({column}) => ({hidden: !column?.movable || !gridModel.enableColumnPinning}),
        items: [pinItem('Left', 'left'), pinItem('Right', 'right'), pinItem('Unpin', null)]
    });
}

function createSortItems(gridModel: GridModel, column: Column): RecordAction[] {
    // One item per sort the column offers: ascending then descending, each abs variant after
    // its standard sort.
    const sorts = sortBy(column?.availableSorts ?? [], [it => it.sort !== 'asc', it => it.abs]);
    return sorts.map(sorter => {
        const asc = sorter.sort === 'asc',
            icon = asc
                ? sorter.abs
                    ? Icon.sortAbsAsc()
                    : Icon.sortAsc()
                : sorter.abs
                  ? Icon.sortAbsDesc()
                  : Icon.sortDesc();
        return new RecordAction({
            text: `Sort ${asc ? 'Ascending' : 'Descending'}${sorter.abs ? ' (Abs)' : ''}`,
            icon,
            actionFn: () => gridModel.setSortBy(sorter)
        });
    });
}

/** Levels that expand and collapse together - the rows of a GridModel, or a pivot's columns. */
export interface ExpandLevelTarget {
    maxDepth: number;
    /** Label per level, by index. A null label leaves its level out of "Expand to...". */
    resolvedLevelLabels: string[];
    isCurrentExpandLevel(idx: number): boolean;
    expandToLevel(level: number): void;
    expandAll(): void;
    collapseAll(): void;
}

/** @internal - Expand All, Collapse All and Expand to... items for the target's levels. */
export function createExpandCollapseItem(target: ExpandLevelTarget): RecordAction[] {
    if (!target || target.maxDepth === 0) return null;

    return [
        new RecordAction({
            text: 'Expand All',
            icon: Icon.groupRowExpanded(),
            actionFn: () => target.expandAll()
        }),
        new RecordAction({
            text: 'Collapse All',
            icon: Icon.groupRowCollapsed(),
            actionFn: () => target.collapseAll()
        }),
        levelExpandAction(target)
    ];
}

function levelExpandAction(target: ExpandLevelTarget): RecordAction {
    return new RecordAction({
        text: 'Expand to...',
        displayFn: () => {
            const {maxDepth, resolvedLevelLabels} = target;
            if (!maxDepth || !resolvedLevelLabels) return {hidden: true};

            const items = compact(
                resolvedLevelLabels.map((label, idx) => {
                    if (label == null) return null;
                    const isCurrLevel = target.isCurrentExpandLevel(idx);

                    return {
                        icon: isCurrLevel ? Icon.check() : null,
                        text: label,
                        actionFn: () => wait().then(() => target.expandToLevel(idx))
                    };
                })
            );

            // A lone level adds nothing to Expand All.
            return items.length < 2 ? {hidden: true} : {items};
        }
    });
}

/**
 * A MenuItem for a Hoist RecordAction.
 *
 * A variant of the standard ag-Grid Context menu.  Unlike built-in ag-Grid menu item,
 * provides support for specifying 'text' and 'shortcut' display as react elements.
 *
 * @internal
 */

interface RecordActionMenuItemProps extends HoistProps, CustomMenuItemProps {
    displaySpec: RecordActionSpec;
}

interface MenuHeadingItemProps extends HoistProps, CustomMenuItemProps {
    heading: RecordActionHeading;
}

/**
 * A non-interactive heading within an ag-Grid context menu.
 *
 * This mirrors the four-part cell structure of {@link RecordActionMenuItem} for two reasons. The
 * rule that each cell draws then spans the full menu width, the same approach ag-Grid takes for
 * its own separators. The row also keeps the menu's column widths intact. The label sits in the
 * text cell, but CSS shifts it left of the item text, so it reads as a heading and not an item.
 *
 * @internal
 */
const MenuHeadingItem = hoistCmp<MenuHeadingItemProps>({
    model: false,
    render({heading}: MenuHeadingItemProps) {
        useGridMenuItem({
            configureDefaults: () => ({
                suppressClick: true,
                suppressMouseDown: true,
                suppressMouseOver: true,
                suppressKeyboardSelect: true,
                suppressTabIndex: true,
                suppressFocus: true,
                suppressTooltip: true
            })
        });

        return div({
            [TEST_ID]: heading.testId,
            children: [
                span({className: 'ag-menu-option-part ag-menu-option-icon'}),
                span({
                    className: 'ag-menu-option-part ag-menu-option-text',
                    children: span({
                        className: 'xh-grid-menu-heading__label',
                        children: heading.heading
                    })
                }),
                span({className: 'ag-menu-option-part ag-menu-option-shortcut'}),
                span({className: 'ag-menu-option-part ag-menu-option-popup-pointer'})
            ]
        });
    }
});

const RecordActionMenuItem = hoistCmp<RecordActionMenuItemProps>({
    model: false,
    render({displaySpec, subMenu}: RecordActionMenuItemProps) {
        useGridMenuItem({
            configureDefaults: () => true
        });

        return div({
            [TEST_ID]: displaySpec.testId,
            children: [
                span({
                    className: 'ag-menu-option-part ag-menu-option-icon',
                    children: displaySpec.icon
                }),
                span({
                    className: 'ag-menu-option-part ag-menu-option-text',
                    children: displaySpec.text
                }),
                span({
                    className: 'ag-menu-option-part ag-menu-option-shortcut',
                    children: displaySpec.secondaryText
                }),
                span({
                    className: 'ag-menu-option-part ag-menu-option-popup-pointer',
                    children: subMenu
                        ? span({
                              className: 'ag-icon ag-icon-small-right',
                              unselectable: 'on',
                              role: 'presentation'
                          })
                        : ''
                })
            ]
        });
    }
});
