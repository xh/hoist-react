/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {switchInput} from '@xh/hoist/cmp/input';
import {chart} from '@xh/hoist/cmp/chart';
import {errorBoundary} from '@xh/hoist/cmp/error';
import {div, filler, placeholder, span} from '@xh/hoist/cmp/layout';
import {creates, hoistCmp} from '@xh/hoist/core';
import {segmentedControl, slider} from '@xh/hoist/desktop/cmp/input';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import {toolbar} from '@xh/hoist/desktop/cmp/toolbar';
import {Icon} from '@xh/hoist/icon';
import {Highcharts} from '@xh/hoist/kit/highcharts';
import {logError, pluralize} from '@xh/hoist/utils/js';
import {isEmpty} from 'lodash';
import {RoleModel} from '../RoleModel';
import {RoleGraphModel} from './RoleGraphModel';
import './RoleGraph.scss';

export const roleGraph = hoistCmp.factory({
    displayName: 'RoleGraph',
    model: creates(RoleGraphModel),

    render({model}) {
        const {role} = model;
        return panel({
            compactHeader: true,
            icon: Icon.treeGraph(),
            title: role ? `${role.name} Relationships` : 'Relationships',
            children: div({
                children: div({
                    style: {margin: 'auto'},
                    children: errorBoundary(content())
                }),
                style: {
                    display: 'flex',
                    flex: '1 0',
                    overflow: 'auto'
                }
            }),
            bbar: toolbar({
                children: [
                    segmentedControl({
                        bind: 'relationship',
                        options: [
                            {
                                value: 'effective',
                                label: `Granted to ${pluralize('role', role?.effectiveRoles.length, true)}`
                            },
                            {
                                value: 'inherited',
                                label: `Inheriting from ${pluralize('role', role?.inheritedRoles.length, true)}`
                            }
                        ]
                    }),
                    filler(),
                    span('Limit to one level'),
                    switchInput({
                        bind: 'limitToOneLevel'
                    }),
                    '-',
                    span('Zoom'),
                    slider({
                        paddingLeft: 2,
                        overflow: 'visible',
                        bind: 'widthScale',
                        min: 0,
                        max: 2,
                        stepSize: 0.005,
                        labelRenderer: false
                    }),
                    '-',
                    segmentedControl({
                        bind: 'inverted',
                        fill: false,
                        options: [
                            {value: true, icon: Icon.treeGraph(), tooltip: 'Top to bottom'},
                            {
                                value: false,
                                icon: Icon.treeGraph({rotation: 270}),
                                tooltip: 'Left to right'
                            }
                        ]
                    })
                ],
                omit: !role
            }),
            modelConfig: {
                defaultSize: '25%',
                minSize: 150,
                modalSupport: true,
                persistWith: {...RoleModel.PERSIST_WITH, path: 'graphPanel'},
                side: 'bottom'
            }
        });
    }
});

const content = hoistCmp.factory<RoleGraphModel>(({model}) => {
    const {relationship, relatedRoles, role, size} = model;
    if (!Highcharts?.seriesTypes.treegraph) {
        logError(
            [
                'Highcharts TreeGraph module not imported by this app. ',
                'Import and register module in Bootstrap.ts. See the XH Toolbox app for an example.'
            ],
            'RoleGraph'
        );
        return placeholder('Missing Highcharts TreeGraph module.');
    }
    if (isEmpty(relatedRoles))
        return placeholder(
            Icon.treeGraph(),
            !role
                ? 'Select a role to view relationships...'
                : relationship === 'inherited'
                  ? `${role.name} does not inherit from any other roles.`
                  : `${role.name} has not been granted to any other roles.`
        );

    return chart({
        className: 'xh-role-graph',
        ...size,
        flex: '1 0'
    });
});
