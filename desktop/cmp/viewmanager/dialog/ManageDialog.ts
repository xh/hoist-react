/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */

import {card} from '@xh/hoist/cmp/card';
import type {GridModel} from '@xh/hoist/cmp/grid';
import {grid} from '@xh/hoist/cmp/grid';
import {agIcon} from '@xh/hoist/cmp/grid/impl/Utils';
import {filler, fragment, hframe, placeholder, vframe} from '@xh/hoist/cmp/layout';
import {storeFilterField} from '@xh/hoist/cmp/store';
import {tabContainer} from '@xh/hoist/cmp/tab';
import {hoistCmp, useContextModel, uses} from '@xh/hoist/core';
import {button, refreshButton} from '@xh/hoist/cmp/button';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import {toolbar, toolbarSep} from '@xh/hoist/desktop/cmp/toolbar';
import {Icon} from '@xh/hoist/icon';
import {dialog} from '@xh/hoist/cmp/dialog';
import {getTestId, pluralize} from '@xh/hoist/utils/js';
import classNames from 'classnames';
import {capitalize} from 'lodash';
import {ManageDialogModel} from './ManageDialogModel';
import {topLevelDropStrip} from './TopLevelDropStrip';
import {renameGroupDialog} from './editpanels/RenameGroupDialog';
import {viewMultiPanel} from './editpanels/ViewMultiPanel';
import {viewPanel} from './editpanels/ViewPanel';

/**
 * Default management dialog for ViewManager.
 */
export const manageDialog = hoistCmp.factory({
    displayName: 'ManageDialog',
    className: 'xh-view-manager__manage-dialog',
    model: uses(() => ManageDialogModel),

    render({model, className, defaultViewIcon, testId}) {
        if (!model.isOpen) return null;

        const {updateTask, loadTask, selectedViews, viewManagerModel} = model,
            count = selectedViews.length;

        return fragment(
            dialog({
                title: `Manage ${capitalize(pluralize(viewManagerModel.typeDisplayName))}`,
                icon: defaultViewIcon,
                className,
                isOpen: true,
                width: 1000,
                maxWidth: '90vw',
                minHeight: 600,
                canOutsideClickClose: false,
                onClose: () => model.close(),
                children: panel({
                    children: hframe(
                        selectorPanel(),
                        panel({
                            // A sole-selected group row bulk-edits its views via the multi panel -
                            // the group itself is renamed via its context menu.
                            children: model.selectedGroupRecord
                                ? viewMultiPanel({defaultViewIcon})
                                : count == 0 || model.hasGroupRowsSelected
                                  ? placeholderPanel()
                                  : count > 1
                                    ? viewMultiPanel({defaultViewIcon})
                                    : viewPanel(),
                            bbar: bbar({testId})
                        })
                    ),
                    // Anchors this dialog's toasts within it - see ManageDialogModel.toastOpts.
                    ref: model.dialogRef,
                    // The panel takes the testId, so tests can target the dialog's content.
                    testId,
                    mask: [updateTask, loadTask]
                })
            }),
            renameGroupDialog()
        );
    }
});

const selectorPanel = hoistCmp.factory<ManageDialogModel>({
    render({model}) {
        return panel({
            modelConfig: {defaultSize: 500, side: 'left', collapsible: false},
            children: tabContainer(),
            bbar: [
                storeFilterField({
                    autoApply: false,
                    includeFields: ['name', 'group'],
                    onFilterChange: f => (model.filter = f)
                }),
                filler(),
                refreshButton({target: model})
            ]
        });
    }
});

export const viewsGrid = hoistCmp.factory<GridModel>({
    render({model, helpText, helpIcon}) {
        const dialogModel = useContextModel(ManageDialogModel);
        return vframe({
            className: classNames({
                'xh-view-manager__manage-dialog__grid--drag-disabled':
                    dialogModel?.isDragDisabled(model)
            }),
            children: [
                vframe({
                    className: 'xh-view-manager__manage-dialog__grid-wrapper',
                    children: [
                        topLevelDropStrip({model}),
                        grid({
                            model,
                            agOptions: {
                                // Icon size is set via --xh-grid-tree-icon-size in ViewManager.scss.
                                icons: {
                                    groupExpanded: agIcon(
                                        Icon.folderOpen({
                                            asHtml: true,
                                            className: 'ag-group-expanded'
                                        })
                                    ),
                                    groupContracted: agIcon(
                                        Icon.folder({
                                            asHtml: true,
                                            className: 'ag-group-contracted'
                                        })
                                    ),
                                    // Replaces ag-Grid's own grip glyph, matching the ColChooser.
                                    // Must be set here - the row-drag comp reads only grid-level
                                    // icons, never the column's own.
                                    rowDrag: agIcon(
                                        Icon.grip({
                                            asHtml: true,
                                            prefix: 'fas',
                                            className:
                                                'xh-view-manager__manage-dialog__drag-handle__grip'
                                        })
                                    )
                                },
                                ...dialogModel?.getRowDragAgOptions(model)
                            }
                        })
                    ]
                }),
                card({
                    title: 'Help',
                    icon: helpIcon,
                    children: helpText,
                    modelConfig: {collapsible: true, defaultCollapsed: true},
                    omit: !helpText,
                    intent: 'primary',
                    className: 'xh-view-manager__manage-dialog__help-text'
                })
            ]
        });
    }
});

const placeholderPanel = hoistCmp.factory<ManageDialogModel>({
    render({model}) {
        return placeholder(
            Icon.gears(),
            `Select ${pluralize(model.viewManagerModel.typeDisplayName)}, or a single group, to edit`
        );
    }
});

const bbar = hoistCmp.factory<ManageDialogModel>({
    render({model, testId}) {
        const {selectedView} = model;
        return toolbar(
            filler(),
            button({
                text: selectedView?.isCurrentView ? 'Currently Active' : 'Activate + Close',
                testId: getTestId(testId, 'activate-btn'),
                onClick: () => model.activateSelectedViewAndClose(),
                disabled: selectedView?.isCurrentView,
                omit: !selectedView
            }),
            toolbarSep({omit: !selectedView}),
            button({
                text: 'Close',
                testId: getTestId(testId, 'close-btn'),
                onClick: () => model.close()
            })
        );
    }
});
