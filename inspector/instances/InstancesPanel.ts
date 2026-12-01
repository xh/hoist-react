/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {grid, gridCountLabel} from '@xh/hoist/cmp/grid';
import {a, div, filler, hframe, hspacer, p, span} from '@xh/hoist/cmp/layout';
import {storeFilterField} from '@xh/hoist/cmp/store';
import {tabContainer} from '@xh/hoist/cmp/tab';
import {popover} from '@xh/hoist/cmp/popover';
import {creates, hoistCmp, useContextModel} from '@xh/hoist/core';
import {button} from '@xh/hoist/cmp/button';
import {buttonGroupInput} from '@xh/hoist/desktop/cmp/input';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import {toolbar} from '@xh/hoist/desktop/cmp/toolbar';
import {Icon} from '@xh/hoist/icon';
import {InspectorModel} from '@xh/hoist/inspector/InspectorModel';
import {diagnosticsPanel} from '@xh/hoist/inspector/instances/DiagnosticsPanel';
import {InstancesModel} from '@xh/hoist/inspector/instances/InstancesModel';

export const instancesPanel = hoistCmp.factory({
    model: creates(InstancesModel),

    render({model}) {
        const {instancesPanelModel, selectedSyncRun} = model,
            // Re-parent grid popups (context/column menus) when Inspector is detached.
            popupParent = useContextModel(InspectorModel)?.windowContainer ?? undefined,
            headerItems = [];

        if (selectedSyncRun) {
            headerItems.push(
                popover({
                    interactionKind: 'hover',
                    children: span(Icon.filter(), ` registered @ sync run ${selectedSyncRun}`),
                    content: div({
                        className: 'xh-pad',
                        style: {width: '300px'},
                        children: [
                            p('Triggered by your selection in the Stats grid.'),
                            p(
                                'Focuses this grid on instances created around the same time, in-between batched updates to stats.'
                            ),
                            p(
                                'Useful for isolating clusters of models created together as part of an interaction or handler.'
                            ),
                            p(
                                a({
                                    children: '(click to clear)',
                                    onClick: () => model.statsModel.gridModel.clearSelection()
                                })
                            )
                        ]
                    })
                }),
                hspacer()
            );
        }

        return panel({
            children: hframe(
                panel({
                    title: `Models · Services · Data`,
                    headerItems,
                    icon: Icon.cube(),
                    compactHeader: true,
                    children: grid({
                        model: model.instancesGridModel,
                        agOptions: {
                            suppressGroupChangesColumnVisibility: true,
                            popupParent
                        }
                    }),
                    bbar: instanceGridBar(),
                    model: instancesPanelModel
                }),
                tabContainer({
                    modelConfig: {
                        persistWith: {...model.persistWith, path: 'detailTabs'},
                        xhImpl: true,
                        tabs: [
                            {
                                id: 'properties',
                                icon: Icon.fileText(),
                                content: propertiesView
                            },
                            {
                                id: 'diagnostics',
                                icon: Icon.gauge(),
                                content: diagnosticsView
                            }
                        ]
                    }
                })
            )
        });
    }
});

const propertiesView = hoistCmp.factory<InstancesModel>({
    render({model}) {
        // Re-parent grid popups (context/column menus) when Inspector is detached.
        const popupParent = useContextModel(InspectorModel)?.windowContainer ?? undefined;
        return panel({
            children: grid({model: model.propertiesGridModel, agOptions: {popupParent}}),
            bbar: propertiesGridBar()
        });
    }
});

const diagnosticsView = hoistCmp.factory<InstancesModel>({
    render({model}) {
        return diagnosticsPanel({model: model.diagnosticsModel});
    }
});

const instanceGridBar = hoistCmp.factory<InstancesModel>(({model}) => {
    const {instancesGridModel} = model;
    return toolbar({
        compact: true,
        children: [
            buttonGroupInput({
                bind: 'instQuickFilters',
                enableMulti: true,
                outlined: true,
                children: [
                    button({
                        text: 'Grouped',
                        value: 'showInGroups'
                    }),
                    button({
                        text: 'xhImpl',
                        value: 'showXhImpl',
                        tooltip:
                            'Show instances created as part of internal Hoist model/component implementations'
                    }),
                    button({
                        text: 'Favorites',
                        value: 'favoritesOnly',
                        tooltip:
                            'Show only favorited instances, including any not currently alive. Star any instance with an xhName to favorite it - favorites persist across reloads.'
                    })
                ]
            }),
            filler(),
            gridCountLabel({unit: 'instance', gridModel: instancesGridModel}),
            '-',
            storeFilterField({
                gridModel: instancesGridModel,
                bind: 'instancesStoreFilter',
                matchMode: 'any'
            })
        ]
    });
});

const propertiesGridBar = hoistCmp.factory<InstancesModel>(({model}) => {
    const {propertiesGridModel} = model;
    return toolbar({
        compact: true,
        children: [
            buttonGroupInput({
                bind: 'propQuickFilters',
                enableMulti: true,
                outlined: true,
                children: [
                    button({
                        text: 'Own only',
                        value: 'ownPropsOnly',
                        tooltip:
                            'Show only properties held directly by the instance, not its prototype / superclass'
                    }),
                    button({
                        icon: Icon.eye(),
                        text: 'only',
                        value: 'observablePropsOnly',
                        tooltip: 'Show only Observable properties (including getters)'
                    }),
                    button({
                        text: '_ props',
                        value: 'showUnderscoreProps',
                        tooltip: 'Include properties that begin with an underscore'
                    })
                ]
            }),
            '-',
            button({
                text: 'Load getters',
                icon: Icon.ellipsisHorizontal(),
                outlined: true,
                onClick: () => model.loadAllCurrentGetters()
            }),
            filler(),
            gridCountLabel({unit: 'props', gridModel: propertiesGridModel}),
            '-',
            storeFilterField({gridModel: propertiesGridModel, matchMode: 'any'})
        ]
    });
});
