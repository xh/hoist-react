/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {div, filler, placeholder as placeholderCmp} from '@xh/hoist/cmp/layout';
import type {HoistProps} from '@xh/hoist/core';
import {hoistCmp, HoistModel, lookup, useLocalModel, uses} from '@xh/hoist/core';
import {Icon} from '@xh/hoist/icon';
import {action, observableRef} from '@xh/hoist/mobx';
import type {DragEndEvent, DragOverEvent} from '@xh/hoist/kit/dnd-kit';
import {
    DND_TRANSITION,
    dragDropProvider,
    isSortable,
    moveIndexForOrder,
    moveItem,
    stopDragKeys,
    useDroppable,
    useSortable
} from '@xh/hoist/kit/dnd-kit';
import {button} from '@xh/hoist/cmp/button';
import {checkboxButton} from '@xh/hoist/mobile/cmp/input';
import {dialogPanel, panel} from '@xh/hoist/mobile/cmp/panel';
import '@xh/hoist/mobile/register';
import classNames from 'classnames';
import './ColChooser.scss';
import {isEmpty, isString, keyBy, without} from 'lodash';
import {ColChooserModel} from './ColChooserModel';

export interface ColChooserProps extends HoistProps<ColChooserModel> {}

/**
 * Hoist UI for user selection and discovery of available Grid columns, enabled via the
 * GridModel.colChooserModel config option.
 *
 * This component displays available columns in a list, with currently visible columns
 * identified by a checkmark icon to the right of the column name. Users can toggle column
 * visibility within its associated grid by tapping this icon.
 *
 * User can drag and drop the columns in the list to reorder them in the grid.
 *
 * It derives its configuration primary from the Grid's Column definitions.
 *
 * It is not necessary to manually create instances of this component within an application.
 */
export const [ColChooser, colChooser] = hoistCmp.withFactory<ColChooserProps>({
    displayName: 'ColChooser',
    model: uses(ColChooserModel),
    className: 'xh-col-chooser',

    render({model, className}) {
        const {isOpen, gridModel, pinnedColumn, showRestoreDefaults} = model,
            impl = useLocalModel(ColChooserLocalModel),
            {visibleColumns, hiddenColumns} = impl;

        return dialogPanel({
            isOpen,
            onClose: () => model.close(),
            title: 'Choose Columns',
            icon: Icon.gridPanel(),
            className,
            children: div({
                className: 'xh-col-chooser__internal',
                children: dragDropProvider({
                    onDragOver: impl.onDragOver,
                    onDragEnd: impl.onDragEnd,
                    children: [
                        panel({
                            className: 'xh-col-chooser__section',
                            scrollable: true,
                            children: [
                                row({col: pinnedColumn, model: impl}),
                                columnList({
                                    model: impl,
                                    cols: visibleColumns,
                                    group: 'visible',
                                    className: 'visible-columns'
                                })
                            ]
                        }),
                        checkboxButton({
                            model,
                            bind: 'pinFirst',
                            omit: !gridModel.enableColumnPinning,
                            text: 'Pin first column so it is always visible'
                        }),
                        panel({
                            title: 'Available Columns',
                            className: 'xh-col-chooser__section',
                            scrollable: true,
                            children: columnList({
                                model: impl,
                                cols: hiddenColumns,
                                group: 'hidden',
                                className: 'hidden-columns'
                            })
                        })
                    ]
                })
            }),
            bbar: [
                button({
                    text: 'Reset',
                    icon: Icon.reset(),
                    minimal: true,
                    omit: !showRestoreDefaults,
                    onClick: () => model.restoreDefaultsAsync()
                }),
                filler(),
                button({
                    text: 'Cancel',
                    minimal: true,
                    onClick: () => model.close()
                }),
                button({
                    text: 'Apply',
                    icon: Icon.check(),
                    intent: 'primary',
                    outlined: true,
                    onClick: () => {
                        model.commit();
                        model.close();
                    }
                })
            ]
        });
    }
});

//------------------------
// Implementation
//------------------------
// The visible list is also a drop target itself, so a column can drop into it while it's empty.
const VISIBLE_LIST = 'xh-col-chooser-visible-list';

const columnList = hoistCmp.factory<ColChooserLocalModel>({
    model: uses(() => ColChooserLocalModel),
    render({model, cols, group, className}) {
        const droppable = useDroppable({
            id: VISIBLE_LIST,
            accept: 'column',
            disabled: group !== 'visible'
        });
        return div({
            ref: group === 'visible' ? droppable.ref : null,
            className: classNames('xh-col-chooser__list', className),
            children: isEmpty(cols)
                ? placeholderCmp('All columns have been added to the grid.')
                : cols.map((col, idx) =>
                      sortableRow({key: col.colId, model, col, idx, group, count: cols.length})
                  )
        });
    }
});

// Visible columns reorder among themselves. Hidden columns can be dragged into the visible list,
// but nothing drops into the hidden list.
const sortableRow = hoistCmp.factory<ColChooserLocalModel>({
    model: uses(() => ColChooserLocalModel),
    render({model, col, idx, group, count}) {
        const {colId, pinned, text} = col,
            hiddenGroup = group === 'hidden',
            sortable = useSortable({
                id: colId,
                index: idx,
                group,
                type: 'column',
                accept: 'column',
                data: {label: isString(text) ? text : colId, count},
                disabled: hiddenGroup ? {droppable: true} : {draggable: !!pinned},
                transition: DND_TRANSITION
            });

        return row({
            model,
            col,
            isDragging: sortable.isDragging,
            ref: sortable.ref,
            onKeyDown: e => stopDragKeys(e, sortable.isDragging)
        });
    }
});

const row = hoistCmp.factory<ColChooserLocalModel>({
    model: uses(() => ColChooserLocalModel),
    render({model, col, isDragging, ...props}, ref) {
        if (!col) return null;

        let {colId, text, pinned, hidden, locked, exclude} = col;
        if (exclude) return null;

        const getDragIcon = pinned => {
            return pinned ? Icon.pin({prefix: 'fas'}) : Icon.grip({prefix: 'fas'});
        };

        const getButtonIcon = (locked, hidden) => {
            if (locked) return Icon.lock();
            if (hidden) return Icon.add({className: 'xh-green'});
            return Icon.cross();
        };

        return div({
            className: classNames(
                'xh-col-chooser__row',
                pinned ? 'xh-col-chooser__row--pinned' : null,
                isDragging ? 'xh-col-chooser__row--dragging' : null
            ),
            ...props,
            children: [
                div({
                    className: 'xh-col-chooser__row__grabber',
                    children: getDragIcon(pinned)
                }),
                div({
                    className: 'xh-col-chooser__row__text',
                    children: text
                }),
                button({
                    icon: getButtonIcon(locked, hidden),
                    disabled: locked,
                    minimal: true,
                    onClick: () => model.onHiddenToggleClick(colId, !hidden)
                })
            ],
            ref
        });
    }
});

class ColChooserLocalModel extends HoistModel {
    override xhImpl = true;
    @lookup(ColChooserModel) model: ColChooserModel;

    /** Live order of both lists during a drag - React renders it, so dnd-kit never moves the DOM. */
    @observableRef accessor pending: {visible: string[]; hidden: string[]} = null;

    get visibleColumns() {
        return this.columnsFor('visible', this.model.visibleColumns);
    }

    get hiddenColumns() {
        return this.columnsFor('hidden', this.model.hiddenColumns);
    }

    @action
    onDragOver = (e: DragOverEvent) => {
        e.preventDefault();
        const {source, target} = e.operation;
        if (!source || !target) return;

        const lists = this.pending ?? {
            visible: this.model.visibleColumns.filter(it => !it.exclude).map(it => it.colId),
            hidden: this.model.hiddenColumns.filter(it => !it.exclude).map(it => it.colId)
        };
        let next = lists;
        if (target.id === VISIBLE_LIST) {
            const id = String(source.id);
            if (!lists.visible.includes(id)) {
                next = {visible: [...lists.visible, id], hidden: without(lists.hidden, id)};
            }
        } else if (isSortable(target) && target.group === 'visible') {
            // The hidden list accepts no drops.
            next = moveItem(lists, source.id, 'visible', target.id);
        }
        if (next !== lists) this.pending = next;
    };

    @action
    onDragEnd = (e: DragEndEvent) => {
        const {pending, model} = this,
            colId = String(e.operation.source?.id);
        this.pending = null;
        if (e.canceled || !pending?.visible.includes(colId)) return;

        model.setHidden(colId, false);
        const toIdx = moveIndexForOrder(
            model.columns.map(it => it.colId),
            colId,
            // Ahead of the pinned column, which renders outside the list.
            model.pinnedColumn ? [model.pinnedColumn.colId, ...pending.visible] : pending.visible
        );
        if (toIdx >= 0) model.moveToIndex(colId, toIdx);
    };

    onHiddenToggleClick = (colId, hide) => {
        const {model} = this,
            {pinFirst, visibleColumns, hiddenColumns} = model;

        // When moving between lists, set idx to appear at the end of the destination sublist
        let toIdx = visibleColumns.length;
        if (pinFirst) toIdx++;
        if (hide) toIdx += hiddenColumns.length;

        model.moveToIndex(colId, toIdx);
        model.setHidden(colId, hide);
    };

    private columnsFor(group: 'visible' | 'hidden', cols) {
        const ids = this.pending?.[group];
        if (!ids) return cols.filter(it => !it.exclude);
        const byId = keyBy(this.model.columns, 'colId');
        return ids.map(id => byId[id]);
    }
}
