/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {chart} from '@xh/hoist/cmp/chart';
import {grid} from '@xh/hoist/cmp/grid';
import {code, div, filler, span} from '@xh/hoist/cmp/layout';
import {popover} from '@xh/hoist/cmp/popover';
import {creates, hoistCmp, useContextModel, XH} from '@xh/hoist/core';
import {button} from '@xh/hoist/cmp/button';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import {toolbar} from '@xh/hoist/desktop/cmp/toolbar';
import {Icon} from '@xh/hoist/icon';
import {InspectorModel} from '@xh/hoist/inspector/InspectorModel';
import {StatsModel} from '@xh/hoist/inspector/stats/StatsModel';

export const statsPanel = hoistCmp.factory({
    model: creates(StatsModel),

    render({model}) {
        // Re-parent grid popups (context/column menus) when Inspector is detached.
        const popupParent = useContextModel(InspectorModel)?.windowContainer ?? undefined;

        return panel({
            title: 'Stats',
            icon: Icon.chartArea(),
            compactHeader: true,
            model: model.panelModel,
            children: [
                grid({agOptions: {popupParent}}),
                panel({
                    children: chart(),
                    modelConfig: {
                        side: 'bottom',
                        defaultSize: 200,
                        xhImpl: true
                    }
                })
            ],
            bbar: toolbar({
                compact: true,
                children: [
                    popover({
                        children: span('JS Heap ', Icon.info()),
                        interactionKind: 'hover',
                        content: div({
                            className: 'xh-pad',
                            children: span(
                                'Note that JS heap space is as reported by the ',
                                code('window.performance.memory'),
                                ' API.'
                            )
                        })
                    }),
                    filler(),
                    button({
                        tooltip: 'Reset stats',
                        icon: Icon.reset(),
                        onClick: () => XH.inspectorService.clearStats()
                    }),
                    button({
                        tooltip: 'Take stat snapshot now',
                        icon: Icon.camera(),
                        onClick: () => XH.inspectorService.updateStats()
                    })
                ]
            })
        });
    }
});
