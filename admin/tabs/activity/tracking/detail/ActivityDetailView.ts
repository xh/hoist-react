/*
 * This file belongs to Hoist, an application development toolkit
 * developed by Extremely Heavy Industries (www.xh.io | info@xh.io)
 *
 * Copyright © 2026 Extremely Heavy Industries Inc.
 */
import {textInput} from '@xh/hoist/cmp/input';
import {naSpan} from '@xh/hoist/admin/AdminUtils';
import {idRenderer, elapsedRenderer} from '@xh/hoist/admin/columns';
import {grid, gridCountLabel} from '@xh/hoist/cmp/grid';
import {a, br, div, filler, fragment, hframe, placeholder, span} from '@xh/hoist/cmp/layout';
import type {PropertyTableEntry} from '@xh/hoist/cmp/propertytable';
import {propertyTable} from '@xh/hoist/cmp/propertytable';
import {heading} from '@xh/hoist/cmp/text';
import {tooltip} from '@xh/hoist/cmp/tooltip';
import {creates, hoistCmp} from '@xh/hoist/core';
import {colChooserButton, exportButton} from '@xh/hoist/desktop/cmp/button';
import {gridFindField} from '@xh/hoist/desktop/cmp/grid';
import {jsonInput} from '@xh/hoist/desktop/cmp/input';
import {panel} from '@xh/hoist/desktop/cmp/panel';
import {toolbar} from '@xh/hoist/desktop/cmp/toolbar';
import {fmtDateTimeSec} from '@xh/hoist/format';
import {Icon} from '@xh/hoist/icon/Icon';
import {isNil} from 'lodash';
import type {ReactElement} from 'react';
import {ActivityDetailModel} from './ActivityDetailModel';

export const activityDetailView = hoistCmp.factory({
    displayName: 'ActivityDetailView',
    model: creates(ActivityDetailModel),

    render({model, ...props}) {
        return panel({
            className: 'xh-admin-activity-detail',
            tbar: tbar(),
            ...props,
            children: [grid({flex: 1}), detailRecPanel()]
        });
    }
});

const tbar = hoistCmp.factory<ActivityDetailModel>(({model}) => {
    return toolbar({
        compact: true,
        children: [
            filler(),
            gridCountLabel({unit: 'entry'}),
            '-',
            gridFindField({width: 250}),
            colChooserButton(),
            exportButton()
        ]
    });
});

// Discrete outer panel to retain sizing across master/detail selection changes.
const detailRecPanel = hoistCmp.factory<ActivityDetailModel>(({model}) => {
    const {persistWith} = model;

    return panel({
        collapsedTitle: 'Activity Details',
        collapsedIcon: Icon.info(),
        compactHeader: true,
        modelConfig: {
            side: 'bottom',
            defaultSize: 400,
            persistWith: persistWith
                ? {...persistWith, path: `${persistWith.path}.singleActivityDetailPanel`}
                : null
        },
        children: detailRecForm()
    });
});

const detailRecForm = hoistCmp.factory<ActivityDetailModel>(({model}) => {
    const {selectedData: data} = model;
    if (!data)
        return placeholder(Icon.detail(), 'Select an activity tracking record to view details.');

    const {impersonating, appVersion, appEnvironment} = data;
    return hframe(
        div({
            className: 'xh-admin-activity-detail__props',
            children: [
                section(Icon.info(), 'Activity', [
                    {label: 'Severity', value: data.severity},
                    {
                        label: 'User',
                        value: data.username
                            ? span(
                                  data.username,
                                  impersonating
                                      ? span({
                                            className: 'xh-text-color-accent',
                                            children: ` (impersonating ${impersonating})`
                                        })
                                      : null
                              )
                            : null
                    },
                    {label: 'Client App', value: data.clientAppCode},
                    {label: 'Category', value: data.category},
                    {label: 'Message', value: data.msg},
                    {
                        label: 'Elapsed',
                        value: elapsedRenderer(data.elapsed),
                        omit: isNil(data.elapsed)
                    },
                    {label: 'Timestamp', value: fmtDateTimeSec(data.dateCreated)},
                    {
                        label: 'Correlation ID',
                        value: idRenderer(data.correlationId),
                        omit: !data.correlationId
                    }
                ]),
                section(Icon.idBadge(), 'Session IDs', [
                    {label: 'Load ID', value: idRenderer(data.loadId), omit: !data.loadId},
                    {label: 'Tab ID', value: idRenderer(data.tabId), omit: !data.tabId},
                    {label: 'Server', value: idRenderer(data.instance), omit: !data.instance}
                ]),
                section(Icon.desktop(), 'Client App / Browser', [
                    {
                        label: 'Version',
                        value: appVersion ? `${appVersion} (${appEnvironment})` : null
                    },
                    {label: 'Device', value: data.device},
                    {label: 'Browser', value: data.browser},
                    {label: 'User Agent', value: data.userAgent},
                    {
                        label: 'URL',
                        value: data.url
                            ? a({href: data.url, children: data.url, target: '_blank'})
                            : null
                    }
                ])
            ]
        }),
        additionalDataPanel()
    );
});

function section(icon: ReactElement, title: string, entries: PropertyTableEntry[]) {
    return fragment(
        heading({
            level: 4,
            className: 'xh-admin-activity-detail__heading',
            children: [icon, title]
        }),
        propertyTable({
            className: 'xh-admin-activity-detail__table',
            columns: 1,
            dividers: true,
            nullDisplay: naSpan(),
            entries
        })
    );
}

const additionalDataPanel = hoistCmp.factory<ActivityDetailModel>(({model}) => {
    const item = model.formattedData
        ? jsonInput({
              readonly: true,
              width: '100%',
              height: '100%',
              showCopyButton: true,
              value: model.formattedData
          })
        : placeholder({
              children: [
                  model.hasExtraTrackData ? Icon.filter() : null,
                  model.hasExtraTrackData
                      ? 'Additional data available, but hidden by path filter below.'
                      : 'No additional data available.'
              ]
          });

    return panel({
        modelConfig: {side: 'right', defaultSize: '50%', minSize: 250, collapsible: false},
        children: [
            heading({
                level: 4,
                className: 'xh-admin-activity-detail__heading',
                children: [Icon.json(), 'Additional Data']
            }),
            item,
            toolbar(
                textInput({
                    placeholder: 'Path filter(s)...',
                    leftIcon: Icon.filter({
                        intent: model.formattedDataFilterPath ? 'warning' : null
                    }),
                    commitOnChange: true,
                    enableClear: true,
                    flex: 1,
                    bind: 'formattedDataFilterPath'
                }),
                tooltip({
                    children: Icon.questionCircle({className: 'xh-margin-right'}),
                    content: span(
                        'Specify one or more dot-delimited paths to filter the JSON data displayed above.',
                        br(),
                        'Separate multiple paths that you wish to include with a | character.'
                    )
                })
            )
        ]
    });
});
